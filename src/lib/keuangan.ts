// Logika keuangan murni (tanpa I/O) — mudah diuji.
import { KEG_OPERASIONAL_BPD, AKUN_KAS, AKUN_PAJAK, AKUN_PANJAR, AKUN_SURPLUS, AKUN_SWADAYA, KD_SILPA, REK_ADD, REK_DANA_DESA, REK_SILTAP, SD_DANA_DESA, TA_PMK_82 } from './referensi';
import type {
  JenisKas, JenisPajak, JurnalBaris, KelompokAnggaran, Ledger, Neraca, Penerimaan, Pengembalian, PenutupanKas, Posting,
  PaguIndikatif, RincianAnggaran, RkpKegiatan, SaldoAwal, SnapshotRincian, Spp, JalurAdd, PaguAddDesa, Perangkat,
} from './types';
import { bulanDari, sum } from './format';

export const keyRinci = (kdKeg: string | undefined, kdRek: string, sumberDana: string) =>
  `${kdKeg ?? '-'}|${kdRek}|${sumberDana}`;

export function kelompokDariRek(kdRek: string): KelompokAnggaran {
  if (kdRek.startsWith('4')) return 'PENDAPATAN';
  if (kdRek.startsWith('5')) return 'BELANJA';
  if (kdRek.startsWith('6.1')) return 'PEMBIAYAAN1';
  return 'PEMBIAYAAN2';
}

export function nilaiRab(r: Pick<RincianAnggaran, 'rab'>): number {
  return sum(r.rab ?? [], (x) => Math.round((Number(x.volume) || 0) * (Number(x.harga) || 0)));
}

/** Posting terakhir = anggaran yang berlaku. */
export function postingTerakhir(postings: Posting[]): Posting | null {
  if (!postings.length) return null;
  return [...postings].sort((a, b) => b.no - a.no)[0];
}

export function petaAnggaran(rows: SnapshotRincian[]): Map<string, SnapshotRincian> {
  const m = new Map<string, SnapshotRincian>();
  for (const r of rows) m.set(keyRinci(r.kdKeg, r.kdRek, r.sumberDana), r);
  return m;
}

export function totalAnggaran(rows: Pick<SnapshotRincian, 'kelompok' | 'nilai'>[]) {
  const t = { pendapatan: 0, belanja: 0, pembiayaan1: 0, pembiayaan2: 0 };
  for (const r of rows) {
    if (r.kelompok === 'PENDAPATAN') t.pendapatan += r.nilai;
    else if (r.kelompok === 'BELANJA') t.belanja += r.nilai;
    else if (r.kelompok === 'PEMBIAYAAN1') t.pembiayaan1 += r.nilai;
    else t.pembiayaan2 += r.nilai;
  }
  return t;
}

export interface MasalahPosting {
  level: 'error' | 'warning';
  pesan: string;
}

/** Validasi sebelum posting APBDes. */
export function validasiPosting(
  rincian: RincianAnggaran[],
  kegiatanWajib: string[],
  jenis: Posting['jenis'],
  adaPosting: boolean,
): MasalahPosting[] {
  const out: MasalahPosting[] = [];
  if (jenis === 'AWAL' && adaPosting) out.push({ level: 'error', pesan: 'Posting Awal Tahun sudah dilakukan. Gunakan Pergeseran atau Perubahan.' });
  if (jenis !== 'AWAL' && !adaPosting) out.push({ level: 'error', pesan: 'Lakukan Posting Awal Tahun terlebih dahulu.' });
  if (!rincian.length) out.push({ level: 'error', pesan: 'Belum ada rincian anggaran.' });
  // RAB dan RAK wajib klop sebelum posting (setara penguncian Realisasi Kunci Anggaran Kas di Siskeudes 2.0.9.1).
  const cek = cekRabRak(rincian);
  const beda = cek.baris.filter((b) => b.selisih);
  for (const r of beda.slice(0, 3)) {
    out.push({
      level: 'error',
      pesan: `RAK ${r.kdKeg ? r.kdKeg + ' / ' : ''}${r.kdRek} (${r.sumberDana}) = ${r.rak.toLocaleString('id-ID')}, tidak sama dengan anggaran ${r.rab.toLocaleString('id-ID')}.`,
    });
  }
  if (beda.length > 3) {
    out.push({ level: 'error', pesan: `Masih ada ${beda.length - 3} rincian lain dengan RAK tidak sama dengan RAB (total ${beda.length} rincian, selisih Rp ${cek.total.selisih.toLocaleString('id-ID')}). Periksa di Cek RAB vs RAK.` });
  }
  if (jenis === 'AWAL') {
    for (const kw of kegiatanWajib) {
      const ada = rincian.some((r) => r.kelompok === 'BELANJA' && r.kdKeg === kw && r.nilai > 0);
      if (!ada) out.push({ level: 'error', pesan: `Kegiatan wajib ${kw} belum dianggarkan.` });
    }
  }
  const t = totalAnggaran(rincian);
  const surplus = t.pendapatan - t.belanja;
  const pembNeto = t.pembiayaan1 - t.pembiayaan2;
  if (surplus + pembNeto !== 0) {
    out.push({
      level: 'warning',
      pesan: `APBDes tidak seimbang: surplus/defisit ${surplus.toLocaleString('id-ID')} + pembiayaan neto ${pembNeto.toLocaleString('id-ID')} = SiLPA berjalan ${(surplus + pembNeto).toLocaleString('id-ID')}.`,
    });
  }
  return out;
}

/** Status kegiatan wajib: hijau (sudah) / merah (belum). */
export function statusKegiatanWajib(rincian: RincianAnggaran[], wajib: string[]) {
  return wajib.map((kd) => ({
    kdKeg: kd,
    sudah: rincian.some((r) => r.kelompok === 'BELANJA' && r.kdKeg === kd && r.nilai > 0),
  }));
}

/** Nilai yang sudah terikat SPP per (kegiatan, rekening, sumber dana). */
export function komitmenSpp(spps: Spp[], pengembalian: Pengembalian[], kecualiSppId?: string): Map<string, number> {
  const m = new Map<string, number>();
  const add = (k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);
  for (const s of spps) {
    if (s.status === 'DITOLAK' || s.id === kecualiSppId) continue;
    const keg = s.jenis === 'PEMBIAYAAN' ? undefined : s.kdKeg;
    if (s.jenis === 'PANJAR' && s.spj) {
      for (const b of s.spj.bukti) add(keyRinci(keg, b.kdRek, b.sumberDana), b.nilai);
    } else {
      for (const r of s.rincian) add(keyRinci(keg, r.kdRek, r.sumberDana), r.nilai);
    }
  }
  for (const p of pengembalian) add(keyRinci(p.kdKeg, p.kdRek, p.sumberDana), -p.nilai);
  return m;
}

/** Sisa pagu yang tersedia untuk SPP pada tanggal tertentu. */
export function sisaPagu(opts: {
  anggaran: SnapshotRincian | undefined;
  komitmen: number;
  tglSpp: string;
  kontrolRAK: boolean;
}): { pagu: number; tersedia: number } {
  const a = opts.anggaran;
  if (!a) return { pagu: 0, tersedia: 0 };
  const bulan = bulanDari(opts.tglSpp);
  const pagu = opts.kontrolRAK ? sum((a.rak ?? []).slice(0, bulan), (x) => x) : a.nilai;
  return { pagu, tersedia: pagu - opts.komitmen };
}

/** Saldo kas per jenis sampai tanggal (inklusif). */
export function saldoKas(ledger: Ledger[], awal: SaldoAwal | null, sampaiTgl?: string): Record<JenisKas, number> {
  const s: Record<JenisKas, number> = { BANK: awal?.kasBank ?? 0, TUNAI: awal?.kasTunai ?? 0 };
  for (const l of ledger) {
    if (!l.kas) continue;
    if (sampaiTgl && l.tgl > sampaiTgl) continue;
    s[l.kas] += l.masuk - l.keluar;
  }
  return s;
}

/** Saldo utang pajak per jenis (dipungut − disetor). */
export function saldoPajak(ledger: Ledger[]): Record<JenisPajak, number> {
  const s = { PPN: 0, PPH21: 0, PPH22: 0, PPH23: 0, PPH4_2: 0, PAJAK_DAERAH: 0 } as Record<JenisPajak, number>;
  for (const l of ledger) {
    if (!l.pajak) continue;
    if (l.jenis === 'PUNGUT_PAJAK') s[l.pajak] += l.masuk;
    if (l.jenis === 'SETOR_PAJAK') s[l.pajak] -= l.keluar;
  }
  return s;
}

/** Baris swadaya non-kas: pendapatan atau belanja yang tidak melewati kas. */
export const adalahNonKas = (l: Pick<Ledger, 'jenis' | 'kas'>) => !l.kas && (l.jenis === 'PENDAPATAN' || l.jenis === 'BELANJA');

/** Swadaya non-kas yang sudah diterima tetapi belum dibelanjakan, per sumber dana. */
export function saldoSwadaya(ledger: Ledger[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const l of ledger) {
    if (!adalahNonKas(l)) continue;
    const sd = l.sumberDana ?? '';
    out[sd] = (out[sd] ?? 0) + (l.jenis === 'PENDAPATAN' ? l.masuk : -l.keluar);
  }
  return out;
}

/** Saldo panjar yang belum dipertanggungjawabkan. */
export function saldoPanjar(ledger: Ledger[], awal = 0): number {
  let s = awal;
  for (const l of ledger) {
    if (l.jenis === 'PANJAR') s += l.keluar;
    if (l.jenis === 'SPJ_PANJAR') s -= l.keluar;
    if (l.jenis === 'KEMBALI_PANJAR') s -= l.masuk;
  }
  return s;
}

/** Realisasi per (kegiatan, rekening, sumber dana) sampai bulan tertentu. */
export function realisasiPerKey(ledger: Ledger[], sampaiBulan = 12): Map<string, number> {
  const m = new Map<string, number>();
  for (const l of ledger) {
    if (!l.realisasi || !l.kdRek || l.bulan > sampaiBulan) continue;
    const k = keyRinci(l.kdKeg, l.kdRek, l.sumberDana ?? '');
    m.set(k, (m.get(k) ?? 0) + l.realisasi);
  }
  return m;
}

export function realisasiPerRek(ledger: Ledger[], sampaiBulan = 12): Map<string, number> {
  const m = new Map<string, number>();
  for (const l of ledger) {
    if (!l.realisasi || !l.kdRek || l.bulan > sampaiBulan) continue;
    m.set(l.kdRek, (m.get(l.kdRek) ?? 0) + l.realisasi);
  }
  return m;
}

export function bulanDitutup(penutupan: PenutupanKas[]): Set<number> {
  return new Set(penutupan.map((p) => p.bulan));
}

/** Lempar error bila tanggal transaksi berada di bulan yang sudah ditutup. */
export function cekPeriodeTerbuka(tgl: string, penutupan: PenutupanKas[], ta: number) {
  if (!tgl || Number(tgl.slice(0, 4)) !== ta) throw new Error(`Tanggal harus di tahun anggaran ${ta}.`);
  const b = bulanDari(tgl);
  if (bulanDitutup(penutupan).has(b)) throw new Error(`Kas bulan ${b} sudah ditutup. Transaksi tidak dapat ditambah/diubah/dihapus.`);
}

/** Jurnal otomatis basis kas dari satu baris ledger. */
export function jurnalDariLedger(l: Ledger): JurnalBaris[] {
  const kas = l.kas ? AKUN_KAS[l.kas] : '';
  const rek = l.kdRek ?? '';
  const v = l.masuk || l.keluar;
  const dk = (d: string, k: string): JurnalBaris[] => [
    { akun: d, debet: v, kredit: 0 },
    { akun: k, debet: 0, kredit: v },
  ];
  if (adalahNonKas(l)) return l.jenis === 'PENDAPATAN' ? dk(AKUN_SWADAYA, rek) : dk(rek, AKUN_SWADAYA);
  switch (l.jenis) {
    case 'PENDAPATAN':
    case 'PEMBIAYAAN_TERIMA':
      return dk(kas, rek);
    case 'BELANJA':
    case 'PEMBIAYAAN_KELUAR':
      return dk(rek, kas);
    case 'PANJAR':
      return dk(AKUN_PANJAR, kas);
    case 'SPJ_PANJAR':
      return dk(rek, AKUN_PANJAR);
    case 'KEMBALI_PANJAR':
      return dk(kas, AKUN_PANJAR);
    case 'PUNGUT_PAJAK':
      return dk(kas, AKUN_PAJAK[l.pajak!]);
    case 'SETOR_PAJAK':
      return dk(AKUN_PAJAK[l.pajak!], kas);
    case 'PENGEMBALIAN':
      return dk(kas, rek);
    case 'MUTASI_MASUK':
      return dk(kas, AKUN_KAS[l.kasLawan!]);
    case 'MUTASI_KELUAR':
    case 'SILPA':
    default:
      return [];
  }
}

export interface BarisLRA {
  kode: string;
  anggaran: number;
  realisasi: number;
}

/** Anggaran & realisasi per rekening objek (untuk LRA). */
export function lraPerRek(snapshot: SnapshotRincian[], ledger: Ledger[], sampaiBulan = 12): BarisLRA[] {
  const ang = new Map<string, number>();
  for (const r of snapshot) ang.set(r.kdRek, (ang.get(r.kdRek) ?? 0) + r.nilai);
  const real = realisasiPerRek(ledger, sampaiBulan);
  const kode = new Set([...ang.keys(), ...real.keys()]);
  return [...kode].sort(cmpKode).map((k) => ({ kode: k, anggaran: ang.get(k) ?? 0, realisasi: real.get(k) ?? 0 }));
}

/** Bandingkan kode bertitik secara numerik: 1.2.10 > 1.2.9 */
export function cmpKode(a: string, b: string): number {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? -1) - (y[i] ?? -1);
    if (d) return d;
  }
  return 0;
}

/** Bagi rata nilai ke 12 bulan (sisa pembulatan di bulan terakhir). */
export function bagiRata(nilai: number, mulai = 1, akhir = 12): number[] {
  const n = akhir - mulai + 1;
  const per = Math.floor(nilai / n);
  const out = Array(12).fill(0);
  for (let b = mulai; b <= akhir; b++) out[b - 1] = per;
  out[akhir - 1] += nilai - per * n;
  return out;
}

// ===================== NERACA & TUTUP BUKU =====================

/** Realisasi kumulatif rekening yang diawali prefix (mis. '5.3' belanja modal). */
function realPrefix(real: Map<string, number>, ...prefix: string[]) {
  let t = 0;
  for (const [k, v] of real) if (prefix.some((p) => k === p || k.startsWith(`${p}.`))) t += v;
  return t;
}

/** Neraca awal dari isian saldo awal. */
export function neracaAwal(awal: SaldoAwal | null): Neraca {
  return susunNeraca({
    kasBank: awal?.kasBank ?? 0, kasTunai: awal?.kasTunai ?? 0, panjar: awal?.panjar ?? 0,
    piutang: awal?.piutang ?? 0, persediaan: awal?.persediaan ?? 0, investasi: awal?.investasi ?? 0,
    asetTetap: awal?.asetTetap ?? 0, danaCadangan: awal?.danaCadangan ?? 0, asetLain: awal?.asetLain ?? 0,
    utangPajak: awal?.utangPajak ?? 0, utangLain: awal?.utangLain ?? 0,
  });
}

function susunNeraca(n: Omit<Neraca, 'totalAset' | 'totalKewajiban' | 'kekayaanBersih'>): Neraca {
  const totalAset = n.kasBank + n.kasTunai + n.panjar + n.piutang + n.persediaan + n.investasi + n.asetTetap + n.danaCadangan + n.asetLain;
  const totalKewajiban = n.utangPajak + n.utangLain;
  return { ...n, totalAset, totalKewajiban, kekayaanBersih: totalAset - totalKewajiban };
}

/**
 * Laporan Kekayaan Milik Desa (basis kas, Permendagri 20/2018) sampai akhir bulan:
 * kas dari ledger; panjar & utang pajak dari saldonya; belanja modal (5.3) menambah aset tetap;
 * penyertaan modal (6.2.2) dan dana cadangan (6.2.1) menambah investasi/dana cadangan,
 * pencairannya (6.1.3, 6.1.2) mengurangi.
 */
export function hitungNeraca(ledger: Ledger[], awal: SaldoAwal | null, sampaiBulan = 12): Neraca {
  const L = ledger.filter((l) => l.bulan <= sampaiBulan);
  const a = neracaAwal(awal);
  const kas = saldoKas(L, awal);
  const real = realisasiPerRek(L, sampaiBulan);
  return susunNeraca({
    kasBank: kas.BANK,
    kasTunai: kas.TUNAI,
    panjar: saldoPanjar(L, a.panjar),
    piutang: a.piutang,
    persediaan: a.persediaan + sum(Object.values(saldoSwadaya(L)), (x) => x),
    investasi: a.investasi + realPrefix(real, '6.2.2') - realPrefix(real, '6.1.3'),
    asetTetap: a.asetTetap + realPrefix(real, '5.3'),
    danaCadangan: a.danaCadangan + realPrefix(real, '6.2.1') - realPrefix(real, '6.1.2'),
    asetLain: a.asetLain,
    utangPajak: a.utangPajak + sum(Object.values(saldoPajak(L)), (x) => x),
    utangLain: a.utangLain,
  });
}

/**
 * Perubahan kekayaan bersih dari realisasi APBDes: pendapatan − belanja non-modal
 * + pembiayaan lain-lain netto. Harus sama dengan selisih kekayaan bersih akhir − awal.
 */
export function surplusKekayaan(ledger: Ledger[], sampaiBulan = 12) {
  const real = realisasiPerRek(ledger, sampaiBulan);
  const pendapatan = realPrefix(real, '4');
  const belanja = realPrefix(real, '5');
  const belanjaModal = realPrefix(real, '5.3');
  const pembiayaanLain = realPrefix(real, '6.1.9') - realPrefix(real, '6.2.9');
  return { pendapatan, belanja, belanjaModal, pembiayaanLain, perubahan: pendapatan - (belanja - belanjaModal) + pembiayaanLain };
}

/**
 * SiLPA tahun berjalan per sumber dana = (pendapatan + penerimaan pembiayaan) − (belanja + pengeluaran pembiayaan).
 * Swadaya non-kas tidak ikut karena tidak berupa kas yang bisa dibawa ke tahun berikut.
 */
export function silpaPerSumberDana(ledger: Ledger[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const l of ledger) {
    if (!l.realisasi || !l.kdRek || !l.sumberDana || adalahNonKas(l)) continue;
    const kel = kelompokDariRek(l.kdRek);
    const tanda = kel === 'PENDAPATAN' || kel === 'PEMBIAYAAN1' ? 1 : -1;
    out[l.sumberDana] = (out[l.sumberDana] ?? 0) + tanda * l.realisasi;
  }
  return out;
}

/**
 * Jurnal penutup: menutup saldo akun pendapatan (4), belanja (5), dan pembiayaan (6, kecuali SiLPA
 * yang tidak berjurnal kas) ke akun Surplus/Defisit Tahun Berjalan.
 */
export function barisJurnalPenutup(ledger: Ledger[]): JurnalBaris[] {
  const real = realisasiPerRek(ledger);
  const out: JurnalBaris[] = [];
  let surplus = 0;
  for (const k of [...real.keys()].sort(cmpKode)) {
    const v = real.get(k)!;
    if (!v || k === KD_SILPA) continue;
    const kel = kelompokDariRek(k);
    if (kel === 'PENDAPATAN' || kel === 'PEMBIAYAAN1') { out.push({ akun: k, debet: v, kredit: 0 }); surplus += v; }
    else { out.push({ akun: k, debet: 0, kredit: v }); surplus -= v; }
  }
  if (surplus > 0) out.push({ akun: AKUN_SURPLUS, debet: 0, kredit: surplus });
  if (surplus < 0) out.push({ akun: AKUN_SURPLUS, debet: -surplus, kredit: 0 });
  return out;
}

/** Postingan sebelum dan sesudah Perubahan APBDes terakhir (untuk laporan semula/menjadi). */
export function pasanganPerubahan(postings: Posting[]): { semula: Posting; menjadi: Posting } | null {
  const urut = [...postings].sort((a, b) => a.no - b.no);
  const menjadi = [...urut].reverse().find((p) => p.jenis === 'PERUBAHAN');
  if (!menjadi) return null;
  const semula = [...urut].reverse().find((p) => p.no < menjadi.no);
  return semula ? { semula, menjadi } : null;
}

// ===================== DANA DESA PER TAHAP =====================

export interface BarisTahapDd {
  /** 0 = SiLPA Dana Desa tahun lalu, 1..3 = tahap penyaluran. */
  tahap: number;
  tglSalur: string | null;
  salur: number;
  serapan: number;
  salurKumulatif: number;
  serapanKumulatif: number;
}

export const adalahDanaDesa = (kdRek: string) => kdRek === REK_DANA_DESA || kdRek.startsWith(`${REK_DANA_DESA}.`);

/**
 * Penyaluran dan penyerapan Dana Desa per tahap. Belanja/pengeluaran pembiayaan bersumber DDS
 * dihitung ke tahap terakhir yang sudah disalurkan pada tanggal transaksi (sebelum tahap 1 → SiLPA DD).
 */
export function realisasiDdPerTahap(ledger: Ledger[], penerimaan: Penerimaan[]): BarisTahapDd[] {
  const salur = new Map<number, { tgl: string | null; nilai: number }>();
  const tambah = (t: number, tgl: string, v: number) => {
    const x = salur.get(t) ?? { tgl: null, nilai: 0 };
    x.nilai += v;
    if (!x.tgl || tgl < x.tgl) x.tgl = tgl;
    salur.set(t, x);
  };
  for (const p of penerimaan) {
    if (p.sumberDana !== SD_DANA_DESA) continue;
    if (p.kdRek === KD_SILPA) tambah(0, p.tgl, p.nilai);
    else if (adalahDanaDesa(p.kdRek)) tambah(p.tahap ?? 1, p.tgl, p.nilai);
  }
  const tahapList = [...salur.keys()].sort((a, b) => a - b);
  const serap = new Map<number, number>();
  for (const l of ledger) {
    if (!l.realisasi || l.sumberDana !== SD_DANA_DESA || !l.kdRek) continue;
    const kel = kelompokDariRek(l.kdRek);
    if (kel !== 'BELANJA' && kel !== 'PEMBIAYAAN2') continue;
    let t = tahapList[0] ?? 0;
    for (const x of tahapList) if ((salur.get(x)!.tgl ?? '') <= l.tgl) t = x;
    serap.set(t, (serap.get(t) ?? 0) + l.realisasi);
  }
  for (const t of serap.keys()) if (!salur.has(t)) salur.set(t, { tgl: null, nilai: 0 });
  let sk = 0, rk = 0;
  return [...salur.keys()].sort((a, b) => a - b).map((t) => {
    const x = salur.get(t)!;
    sk += x.nilai; rk += serap.get(t) ?? 0;
    return { tahap: t, tglSalur: x.tgl, salur: x.nilai, serapan: serap.get(t) ?? 0, salurKumulatif: sk, serapanKumulatif: rk };
  });
}

// ===================== PEMBIAYAAN =====================

/** Rekening pembiayaan yang mengubah saldo dana cadangan / penyertaan modal. */
export const REK_PEMBIAYAAN = {
  bentukCadangan: '6.2.1', cairCadangan: '6.1.2', penyertaan: '6.2.2', jualKekayaan: '6.1.3',
} as const;

/** Mutasi dan saldo dana cadangan serta penyertaan modal desa. */
export function saldoPembiayaan(ledger: Ledger[], awal: SaldoAwal | null) {
  const real = realisasiPerRek(ledger);
  const R = REK_PEMBIAYAAN;
  const cadangan = { awal: awal?.danaCadangan ?? 0, tambah: realPrefix(real, R.bentukCadangan), kurang: realPrefix(real, R.cairCadangan) };
  const modal = { awal: awal?.investasi ?? 0, tambah: realPrefix(real, R.penyertaan), kurang: realPrefix(real, R.jualKekayaan) };
  return {
    cadangan: { ...cadangan, akhir: cadangan.awal + cadangan.tambah - cadangan.kurang },
    modal: { ...modal, akhir: modal.awal + modal.tambah - modal.kurang },
  };
}

// ===================== PERENCANAAN → ANGGARAN =====================

/**
 * Keselarasan APBDes dengan RKP Desa dan pagu indikatif:
 * - kegiatan belanja harus ada di RKP TA yang sama;
 * - anggaran pendapatan per sumber dana tidak melebihi pagu indikatif sumber dana tersebut.
 * `kontrol` = error (menolak posting), selain itu peringatan.
 */
export function validasiPerencanaan(
  rincian: (Pick<RincianAnggaran, 'kelompok' | 'kdKeg' | 'sumberDana' | 'nilai'> & { kdRek?: string })[],
  rkp: (Pick<RkpKegiatan, 'jenis' | 'kdKeg'> & { kdRek?: string })[],
  pagu: PaguIndikatif[],
  kontrol: boolean,
): MasalahPosting[] {
  const level = kontrol ? 'error' : 'warning';
  const out: MasalahPosting[] = [];
  if (rkp.length || kontrol) {
    const diRkp = new Set(rkp.filter((r) => r.jenis === 'KEGIATAN' && r.kdKeg).map((r) => r.kdKeg));
    const luar = [...new Set(rincian.filter((r) => r.kelompok === 'BELANJA' && r.nilai > 0 && r.kdKeg && !diRkp.has(r.kdKeg)).map((r) => r.kdKeg!))].sort(cmpKode);
    if (luar.length) out.push({ level, pesan: `Kegiatan ${luar.join(', ')} tidak ada di RKP Desa tahun ini.` });
    // Pengeluaran pembiayaan (penyertaan modal, pembentukan dana cadangan) juga direncanakan di RKP.
    // Rekening RKP boleh lebih umum: RKP 6.2.2 mencakup rincian 6.2.2.01.
    const pembRkp = rkp.filter((r) => r.jenis === 'PEMBIAYAAN' && r.kdRek).map((r) => r.kdRek!);
    const tercakup = (kd: string) => pembRkp.some((p) => kd === p || kd.startsWith(`${p}.`));
    const luarP = [...new Set(rincian.filter((r) => r.kelompok === 'PEMBIAYAAN2' && r.nilai > 0 && r.kdRek && !tercakup(r.kdRek)).map((r) => r.kdRek!))].sort(cmpKode);
    if (luarP.length) out.push({ level, pesan: `Pengeluaran pembiayaan ${luarP.join(', ')} tidak ada di RKP Desa tahun ini.` });
  }
  for (const p of pagu) {
    const pend = sum(rincian.filter((r) => r.kelompok === 'PENDAPATAN' && r.sumberDana === p.sumberDana), (r) => r.nilai);
    if (pend > p.nilai) out.push({ level, pesan: `Pendapatan ${p.sumberDana} ${pend.toLocaleString('id-ID')} melebihi pagu indikatif ${p.nilai.toLocaleString('id-ID')}.` });
  }
  return out;
}

/**
 * Rincian anggaran pembiayaan yang ditarik dari baris RKP berjenis PEMBIAYAAN. Baris dengan rekening +
 * sumber dana sama digabung menjadi satu rincian (satu baris RAB per baris RKP). Kombinasi yang sudah ada
 * di rincian dilewati; baris tanpa rekening 6.x atau tanpa sumber dana dikembalikan sebagai `dilewati`.
 */
export function rincianDariRkpPembiayaan(
  rkp: Pick<RkpKegiatan, 'id' | 'jenis' | 'kdRek' | 'sumberDana' | 'uraian' | 'volume' | 'biaya'>[],
  rincian: Pick<RincianAnggaran, 'kdRek' | 'sumberDana'>[],
) {
  const ada = new Set(rincian.map((r) => `${r.kdRek}|${r.sumberDana}`));
  const baru = new Map<string, Omit<RincianAnggaran, 'id'>>();
  const dilewati: { uraian: string; alasan: string }[] = [];
  for (const r of rkp.filter((x) => x.jenis === 'PEMBIAYAAN')) {
    const kelompok = r.kdRek?.startsWith('6.1') ? 'PEMBIAYAAN1' : r.kdRek?.startsWith('6.2') ? 'PEMBIAYAAN2' : null;
    if (!kelompok) { dilewati.push({ uraian: r.uraian, alasan: 'kode rekening pembiayaan (6.1/6.2) belum diisi' }); continue; }
    if (!r.sumberDana) { dilewati.push({ uraian: r.uraian, alasan: 'sumber dana belum diisi' }); continue; }
    const k = `${r.kdRek}|${r.sumberDana}`;
    if (ada.has(k)) continue;
    const harga = Math.max(0, Math.round(r.biaya ?? 0));
    const x = baru.get(k) ?? { kelompok, kdRek: r.kdRek!, sumberDana: r.sumberDana, rab: [], nilai: 0, rak: [] };
    x.rab.push({ uraian: r.uraian, volume: 1, satuan: r.volume || 'Paket', harga });
    x.nilai += harga;
    baru.set(k, x);
  }
  return { baru: [...baru.values()].map((x) => ({ ...x, rak: bagiRata(x.nilai) })), dilewati };
}

/** RKP per sumber dana dibanding pagu indikatif (untuk layar RKP dan laporan pagu). */
export function rkpPerSumberDana(rkp: Pick<RkpKegiatan, 'biaya' | 'sumberDana'>[], pagu: PaguIndikatif[]) {
  const m = new Map<string, { sumberDana: string; pagu: number; rkp: number }>();
  for (const p of pagu) m.set(p.sumberDana, { sumberDana: p.sumberDana, pagu: p.nilai, rkp: 0 });
  for (const r of rkp) {
    const sd = r.sumberDana ?? '-';
    const x = m.get(sd) ?? { sumberDana: sd, pagu: 0, rkp: 0 };
    x.rkp += r.biaya ?? 0;
    m.set(sd, x);
  }
  return [...m.values()].sort((a, b) => a.sumberDana.localeCompare(b.sumberDana));
}

/** Pasangan anggaran (a) dan realisasi (r). */
export interface AR { a: number; r: number }

/**
 * Ringkasan realisasi satu desa untuk monitoring & konsolidasi kabupaten (F-17). Per sumber dana dan
 * per bidang disimpan sebagai array agar tertimpa utuh saat dokumen monitoring ditulis dengan merge.
 */
export interface RingkasanRealisasi {
  sampaiBulan: number;
  kelompok: Record<KelompokAnggaran, AR>;
  /** Pendapatan dan belanja per sumber dana. */
  sumberDana: { kode: string; pendapatan: AR; belanja: AR }[];
  /** Belanja per bidang (segmen pertama kode kegiatan). */
  bidang: ({ kode: string } & AR)[];
  /** Realisasi belanja per bulan (indeks 0 = Januari). */
  belanjaBulanan: number[];
  kas: { bank: number; tunai: number };
  /** Pendapatan ADD diterima per jalur (PMK 82/2026); tidak ada pada ringkasan lama. */
  add?: Record<JalurAdd, number>;
}

const ar0 = (): AR => ({ a: 0, r: 0 });
const kelompok0 = (): Record<KelompokAnggaran, AR> => ({ PENDAPATAN: ar0(), BELANJA: ar0(), PEMBIAYAAN1: ar0(), PEMBIAYAAN2: ar0() });

class Akumulator {
  kelompok = kelompok0();
  sd = new Map<string, { kode: string; pendapatan: AR; belanja: AR }>();
  bidang = new Map<string, { kode: string } & AR>();
  belanjaBulanan = Array(12).fill(0) as number[];
  kas = { bank: 0, tunai: 0 };
  add: Record<JalurAdd, number> = { PUSAT_DAU: 0, KABUPATEN: 0, PUSAT_SANKSI: 0 };
  sdOf(k: string) {
    let x = this.sd.get(k);
    if (!x) this.sd.set(k, (x = { kode: k, pendapatan: ar0(), belanja: ar0() }));
    return x;
  }
  bidangOf(k: string) {
    let x = this.bidang.get(k);
    if (!x) this.bidang.set(k, (x = { kode: k, ...ar0() }));
    return x;
  }
  hasil(sampaiBulan: number): RingkasanRealisasi {
    return {
      sampaiBulan, kelompok: this.kelompok,
      sumberDana: [...this.sd.values()].sort((a, b) => a.kode.localeCompare(b.kode)),
      bidang: [...this.bidang.values()].sort((a, b) => cmpKode(a.kode, b.kode)),
      belanjaBulanan: this.belanjaBulanan, kas: this.kas, add: this.add,
    };
  }
}

export function ringkasanRealisasi(snapshot: SnapshotRincian[], ledger: Ledger[], awal: SaldoAwal | null, ta: number, sampaiBulan = 12): RingkasanRealisasi {
  const g = new Akumulator();
  const tambah = (kel: KelompokAnggaran, kdKeg: string | undefined, sdana: string | undefined, f: 'a' | 'r', v: number) => {
    g.kelompok[kel][f] += v;
    if (kel === 'PENDAPATAN') g.sdOf(sdana || '-').pendapatan[f] += v;
    if (kel === 'BELANJA') {
      g.sdOf(sdana || '-').belanja[f] += v;
      g.bidangOf((kdKeg ?? '').split('.')[0] || '-')[f] += v;
    }
  };
  for (const r of snapshot) tambah(r.kelompok, r.kdKeg, r.sumberDana, 'a', r.nilai);
  for (const l of ledger) {
    if (!l.realisasi || !l.kdRek || l.bulan > sampaiBulan) continue;
    const kel = kelompokDariRek(l.kdRek);
    tambah(kel, l.kdKeg, l.sumberDana, 'r', l.realisasi);
    if (kel === 'BELANJA') g.belanjaBulanan[l.bulan - 1] += l.realisasi;
    if (adalahAdd(l.kdRek)) g.add[jalurDari(l)] += l.realisasi;
  }
  const kas = saldoKas(ledger, awal, sampaiBulan >= 12 ? undefined : `${ta}-${String(sampaiBulan).padStart(2, '0')}-31`);
  g.kas = { bank: kas.BANK, tunai: kas.TUNAI };
  return g.hasil(sampaiBulan);
}

/**
 * Ringkasan per tanggal (2.0.9.1, RptRekapDesa): anggaran dari posting terakhir yang berlaku pada tanggal itu,
 * realisasi dan saldo kas hanya dari transaksi bertanggal sampai tanggal itu.
 */
export function ringkasanPadaTanggal(postings: Posting[], ledger: Ledger[], awal: SaldoAwal | null, ta: number, tgl: string): RingkasanRealisasi {
  const pst = postingPada(postings, tgl);
  const bln = Number(tgl.slice(5, 7)) || 12;
  const r = ringkasanRealisasi(pst?.rincian ?? [], ledger.filter((l) => l.tgl <= tgl), awal, ta, bln);
  const kas = saldoKas(ledger, awal, tgl);
  return { ...r, kas: { bank: kas.BANK, tunai: kas.TUNAI } };
}

/** Gabungkan ringkasan beberapa desa (konsolidasi kabupaten). */
export function gabungRingkasan(daftar: RingkasanRealisasi[]): RingkasanRealisasi {
  const g = new Akumulator();
  const add = (x: AR, y: AR) => { x.a += y.a; x.r += y.r; };
  for (const d of daftar) {
    for (const k of Object.keys(g.kelompok) as KelompokAnggaran[]) add(g.kelompok[k], d.kelompok[k]);
    for (const v of d.sumberDana) { const t = g.sdOf(v.kode); add(t.pendapatan, v.pendapatan); add(t.belanja, v.belanja); }
    for (const v of d.bidang) add(g.bidangOf(v.kode), v);
    d.belanjaBulanan.forEach((v, i) => { g.belanjaBulanan[i] += v; });
    g.kas.bank += d.kas.bank; g.kas.tunai += d.kas.tunai;
    if (d.add) for (const k of JALUR_ADD) g.add[k] += d.add[k] ?? 0;
  }
  return g.hasil(daftar.length ? Math.min(...daftar.map((d) => d.sampaiBulan)) : 12);
}

/** Persentase serapan (0–100, satu desimal); 0 bila anggaran nol. */
export const persen = (x: AR) => (x.a ? Math.round((x.r / x.a) * 1000) / 10 : 0);

// ---------- Cek RAB vs RAK (2.0.9.1, F-19) ----------
export interface BarisCekRak { id: string; kelompok: KelompokAnggaran; kdKeg?: string; kdRek: string; sumberDana: string; rab: number; rak: number; selisih: number }
export interface GrupCekRak { kunci: string; kelompok: KelompokAnggaran; kdKeg?: string; rab: number; rak: number; selisih: number; jmlSelisih: number }
export interface HasilCekRak {
  baris: BarisCekRak[];
  /** Per kegiatan (belanja) atau per kelompok (pendapatan/pembiayaan). */
  grup: GrupCekRak[];
  total: { rab: number; rak: number; selisih: number; jmlSelisih: number; jmlRincian: number };
  klop: boolean;
}

/** Bandingkan RAB (nilai rincian) dengan jumlah RAK 12 bulan; selisih = RAB − RAK. */
export function cekRabRak(rincian: Pick<RincianAnggaran, 'id' | 'kelompok' | 'kdKeg' | 'kdRek' | 'sumberDana' | 'nilai' | 'rak'>[]): HasilCekRak {
  const baris: BarisCekRak[] = rincian.map((r) => {
    const rak = sum(r.rak ?? [], (x) => x);
    return { id: r.id, kelompok: r.kelompok, kdKeg: r.kdKeg, kdRek: r.kdRek, sumberDana: r.sumberDana, rab: r.nilai, rak, selisih: r.nilai - rak };
  }).sort((a, b) => a.kelompok.localeCompare(b.kelompok) || cmpKode(a.kdKeg ?? '0', b.kdKeg ?? '0') || cmpKode(a.kdRek, b.kdRek) || a.sumberDana.localeCompare(b.sumberDana));
  const peta = new Map<string, GrupCekRak>();
  for (const b of baris) {
    const kunci = b.kelompok === 'BELANJA' ? `BELANJA|${b.kdKeg}` : b.kelompok;
    const g = peta.get(kunci) ?? { kunci, kelompok: b.kelompok, kdKeg: b.kelompok === 'BELANJA' ? b.kdKeg : undefined, rab: 0, rak: 0, selisih: 0, jmlSelisih: 0 };
    g.rab += b.rab; g.rak += b.rak; g.selisih += b.selisih; if (b.selisih) g.jmlSelisih++;
    peta.set(kunci, g);
  }
  const jmlSelisih = baris.filter((b) => b.selisih).length;
  return {
    baris, grup: [...peta.values()],
    total: { rab: sum(baris, (b) => b.rab), rak: sum(baris, (b) => b.rak), selisih: sum(baris, (b) => b.selisih), jmlSelisih, jmlRincian: baris.length },
    klop: jmlSelisih === 0,
  };
}

/** Posting APBDes yang berlaku pada suatu tanggal (posting terakhir dengan tgl ≤ tanggal itu). */
export function postingPada(postings: Posting[], tgl: string): Posting | null {
  return [...postings].filter((p) => p.tgl <= tgl).sort((a, b) => a.no - b.no).pop() ?? null;
}

/** Nomor urut dari "0012/SPP/2026" → 12 (untuk mengurutkan SPP bertanggal sama). */
export function nomorUrutSpp(no: string): number {
  const m = no.match(/\d+/);
  return m ? Number(m[0]) : Number.MAX_SAFE_INTEGER;
}

/**
 * SPP yang diajukan sebelum `s` untuk kegiatan yang sama (akumulasi SPP-1/SPP-2): urut tanggal, lalu nomor SPP
 * secara numerik bila tanggalnya sama (Siskeudes 2.0.9.1 memperbaiki akumulasi SPP bertanggal sama). SPP ditolak tidak dihitung.
 */
export function sppSebelum(daftar: Spp[], s: Spp): Spp[] {
  const urut = (x: Spp) => [x.tgl, nomorUrutSpp(x.noSpp), x.noSpp] as const;
  const [t, n, no] = urut(s);
  return daftar.filter((x) => {
    // Kegiatan yang sama; SPP pembiayaan tidak berkegiatan sehingga dikelompokkan bersama.
    if (x.id === s.id || x.status === 'DITOLAK' || (x.kdKeg ?? '') !== (s.kdKeg ?? '')) return false;
    const [tx, nx, nox] = urut(x);
    return tx < t || (tx === t && (nx < n || (nx === n && nox < no)));
  });
}

// ===================== ALOKASI DANA DESA (PMK 82/2026) =====================

export const JALUR_ADD: JalurAdd[] = ['PUSAT_DAU', 'KABUPATEN', 'PUSAT_SANKSI'];
export const JALUR_ADD_LABEL: Record<JalurAdd, string> = {
  PUSAT_DAU: 'Pusat – potongan DAU bulanan',
  KABUPATEN: 'Kabupaten/kota',
  PUSAT_SANKSI: 'Pusat – potongan sanksi DAU/DBH',
};
export const adalahAdd = (kdRek?: string) => !!kdRek && (kdRek === REK_ADD || kdRek.startsWith(`${REK_ADD}.`));
export const adalahSiltap = (kdRek?: string) => !!kdRek && REK_SILTAP.includes(kdRek);
/** Mulai TA 2027 jalur penyaluran ADD wajib dipilih saat mencatat penerimaan. */
export const jalurAddWajib = (ta: number) => ta >= TA_PMK_82;
/** Penerimaan ADD tanpa jalur (data sebelum PMK 82/2026) dianggap dari kabupaten. */
const jalurDari = (l: Pick<Ledger, 'jalurAdd'>): JalurAdd => l.jalurAdd ?? 'KABUPATEN';
const dariPusat = (j: JalurAdd) => j !== 'KABUPATEN';

export interface BarisAddBulan {
  bulan: number;
  terima: Record<JalurAdd, number>;
  /** Realisasi Penghasilan Tetap bulan ini (5.1.1.01 + 5.1.2.01). */
  siltap: number;
  /** ADD dari pusat kumulatif dikurangi Penghasilan Tetap kumulatif: negatif = siltap ikut dibayar dari ADD kabupaten/sumber lain. */
  sisaPusatKumulatif: number;
}

/** Penerimaan ADD per jalur dan pembayaran Penghasilan Tetap per bulan (laporan prioritas siltap, PMK 82/2026 Pasal 6 ayat 2). */
export function realisasiAddPerBulan(ledger: Ledger[]): BarisAddBulan[] {
  const rows: BarisAddBulan[] = Array.from({ length: 12 }, (_, i) => ({ bulan: i + 1, terima: { PUSAT_DAU: 0, KABUPATEN: 0, PUSAT_SANKSI: 0 }, siltap: 0, sisaPusatKumulatif: 0 }));
  for (const l of ledger) {
    if (!l.realisasi || l.bulan < 1 || l.bulan > 12) continue;
    if (adalahAdd(l.kdRek)) rows[l.bulan - 1].terima[jalurDari(l)] += l.realisasi;
    else if (adalahSiltap(l.kdRek)) rows[l.bulan - 1].siltap += l.realisasi;
  }
  let sisa = 0;
  for (const r of rows) { sisa += r.terima.PUSAT_DAU + r.terima.PUSAT_SANKSI - r.siltap; r.sisaPusatKumulatif = sisa; }
  return rows;
}

const rpx = (n: number) => `Rp ${n.toLocaleString('id-ID')}`;

/**
 * Peringatan ADD (tidak memblokir): siltap bukan dari ADD, anggaran ADD ≠ pagu Perbup, anggaran siltap > ADD,
 * dan kelebihan salur (realisasi ADD > anggaran; kiriman pusat > bagian pusat, Pasal 5 ayat 7).
 */
export function peringatanAdd(o: { rincian: SnapshotRincian[]; ledger?: Ledger[]; pagu?: PaguAddDesa | null }): string[] {
  const out: string[] = [];
  const siltap = o.rincian.filter((r) => r.kelompok === 'BELANJA' && adalahSiltap(r.kdRek));
  for (const r of siltap.filter((x) => x.sumberDana !== 'ADD')) {
    out.push(`Penghasilan Tetap ${r.kdRek} (kegiatan ${r.kdKeg ?? '-'}) dianggarkan dari sumber dana ${r.sumberDana}. PMK 82/2026 Pasal 1 angka 20: Penghasilan Tetap dianggarkan dari ADD.`);
  }
  const angAdd = sum(o.rincian.filter((r) => r.kelompok === 'PENDAPATAN' && adalahAdd(r.kdRek)), (r) => r.nilai);
  const angSiltap = sum(siltap, (r) => r.nilai);
  if (o.pagu && o.pagu.pagu !== angAdd) {
    out.push(`Anggaran pendapatan ADD ${rpx(angAdd)} berbeda dengan pagu ADD menurut Perbup ${rpx(o.pagu.pagu)} (selisih ${rpx(angAdd - o.pagu.pagu)}).`);
  }
  if (angSiltap > angAdd && angAdd > 0) {
    out.push(`Anggaran Penghasilan Tetap ${rpx(angSiltap)} melebihi anggaran pendapatan ADD ${rpx(angAdd)}.`);
  }
  if (o.ledger) {
    const t = { PUSAT_DAU: 0, KABUPATEN: 0, PUSAT_SANKSI: 0 } as Record<JalurAdd, number>;
    for (const l of o.ledger) if (l.realisasi && adalahAdd(l.kdRek)) t[jalurDari(l)] += l.realisasi;
    const total = t.PUSAT_DAU + t.KABUPATEN + t.PUSAT_SANKSI;
    if (total > angAdd) {
      out.push(`ADD diterima ${rpx(total)} melebihi anggaran ${rpx(angAdd)} sebesar ${rpx(total - angAdd)} (pusat potongan DAU ${rpx(t.PUSAT_DAU)}, kabupaten ${rpx(t.KABUPATEN)}, pusat sanksi ${rpx(t.PUSAT_SANKSI)}). Tampung di APBDes Perubahan (PMK 82/2026 Pasal 20) atau konfirmasi ke kabupaten bahwa kelebihan diperhitungkan pada penyaluran berikutnya (Pasal 5 ayat 7).`);
    }
    if (o.pagu?.paguPusat && t.PUSAT_DAU > o.pagu.paguPusat) {
      out.push(`ADD dari potongan DAU ${rpx(t.PUSAT_DAU)} melebihi bagian pusat setahun ${rpx(o.pagu.paguPusat)}; kelebihan diperhitungkan kabupaten (PMK 82/2026 Pasal 5 ayat 7).`);
    }
  }
  return out;
}

/**
 * Batas belanja PP 16/2026 Pasal 121: paling banyak 30% belanja desa untuk penghasilan tetap, tunjangan, dan
 * jaminan sosial kepala desa/perangkat/BPD (belanja pegawai 5.1) serta operasional BPD (kegiatan 1.1.06).
 * Tidak memblokir posting: porsi 30% boleh terlampaui untuk program strategis nasional dengan persetujuan
 * Bupati/Wali Kota (ayat 3), dan pengecualian hasil tanah bengkok (ayat 4) tidak dapat dikenali dari rekening.
 */
export function batasBelanja7030(rincian: Pick<SnapshotRincian, 'kelompok' | 'kdKeg' | 'kdRek' | 'nilai'>[]) {
  const bel = rincian.filter((r) => r.kelompok === 'BELANJA');
  const total = sum(bel, (r) => r.nilai);
  const aparatur = sum(bel.filter((r) => r.kdRek.startsWith('5.1.') || r.kdKeg === KEG_OPERASIONAL_BPD), (r) => r.nilai);
  // Dibandingkan dengan bilangan bulat supaya tepat 30% tidak dianggap lewat.
  const lebih = aparatur * 10 > total * 3;
  return { total, aparatur, lainnya: total - aparatur, persen: total ? (aparatur / total) * 100 : 0, maks: Math.floor((total * 3) / 10), lebih };
}

/**
 * Peringatan SPP (F-28): SPP non-siltap yang memakai ADD sementara Penghasilan Tetap s.d. bulan SPP belum dibayar
 * sesuai RAK, padahal ADD dari pusat sudah masuk. ADD dari pusat diprioritaskan untuk Penghasilan Tetap (Pasal 6 ayat 2).
 */
export function peringatanSppAdd(o: { rincian: { kdRek: string; sumberDana: string; nilai: number }[]; tgl: string; anggaran: SnapshotRincian[]; ledger: Ledger[] }): string | null {
  if (!o.rincian.some((r) => r.sumberDana === 'ADD' && !adalahSiltap(r.kdRek) && r.nilai > 0)) return null;
  const bln = bulanDari(o.tgl);
  const rakSiltap = sum(o.anggaran.filter((r) => r.kelompok === 'BELANJA' && adalahSiltap(r.kdRek)), (r) => sum((r.rak ?? []).slice(0, bln), (x) => x));
  const L = o.ledger.filter((l) => l.tgl <= o.tgl && l.realisasi);
  const bayar = sum(L.filter((l) => adalahSiltap(l.kdRek)), (l) => l.realisasi ?? 0);
  const pusat = sum(L.filter((l) => adalahAdd(l.kdRek) && dariPusat(jalurDari(l))), (l) => l.realisasi ?? 0);
  if (pusat <= 0 || bayar >= rakSiltap) return null;
  return `Penghasilan Tetap s.d. bulan ini baru dibayar ${rpx(bayar)} dari rencana ${rpx(rakSiltap)}, sedangkan ADD dari pusat sudah masuk ${rpx(pusat)}. ADD dari pusat diprioritaskan untuk Penghasilan Tetap (PMK 82/2026 Pasal 6 ayat 2).`;
}

export type KategoriSiltap = 'KEPALA_DESA' | 'SEKRETARIS_DESA' | 'PERANGKAT';
export const KATEGORI_SILTAP_LABEL: Record<KategoriSiltap, string> = { KEPALA_DESA: 'Kepala Desa', SEKRETARIS_DESA: 'Sekretaris Desa', PERANGKAT: 'Perangkat Desa lainnya' };
export const kategoriSiltap = (jabatan: string): KategoriSiltap | null => {
  const j = jabatan.trim().toLowerCase();
  if (/^(kepala desa|kades|kepala kampung|kuwu|wali nagari|lurah desa)\b/.test(j) || j === 'kepala desa') return 'KEPALA_DESA';
  if (/^(sekretaris desa|sekdes|carik)\b/.test(j)) return 'SEKRETARIS_DESA';
  if (/\b(bpd|badan permusyawaratan)\b/.test(j)) return null;
  return 'PERANGKAT';
};

/** Rekap kebutuhan Penghasilan Tetap dari data aparatur (bahan data Kemendagri, PMK 82/2026 Pasal 21). */
export function kebutuhanSiltap(perangkat: Perangkat[]) {
  const baris = (Object.keys(KATEGORI_SILTAP_LABEL) as KategoriSiltap[]).map((k) => {
    const ps = perangkat.filter((p) => kategoriSiltap(p.jabatan) === k);
    const bulan = sum(ps, (p) => p.siltap ?? 0);
    return { kategori: k, jumlah: ps.length, bulan, tahun: bulan * 12, tanpaSiltap: ps.filter((p) => !p.siltap).length };
  });
  return { baris, jumlah: sum(baris, (b) => b.jumlah), bulan: sum(baris, (b) => b.bulan), tahun: sum(baris, (b) => b.tahun) };
}
