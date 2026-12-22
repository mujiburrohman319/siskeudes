// Impor database Siskeudes 2.0.8 desktop (F-15). Dua lapis:
//  1) bacaMdb(): membaca file .mde/.mdb (MS Access) menjadi { namaTabel: baris[] } — butuh mdb-reader (lazy).
//  2) petakanDesktop(): memetakan tabel Ta_* ke model web (kegiatan, rincian+RAB, saldo awal, penerimaan, SPP).
//  3) imporKeDesa(): menulis lewat layanan (validasi yang sama dengan entri manual), berurutan menurut tanggal.
// Nama tabel/kolom mengikuti struktur Siskeudes 2.0.x sebagaimana dikenal umum dan BELUM diverifikasi terhadap
// setiap versi; pencarian kolom tidak peka huruf besar-kecil dan menerima nama alternatif. Selalu periksa
// rekonsiliasi total setelah pratinjau.
import { cmpKode, kelompokDariRek, nilaiRab } from './keuangan';
import type { BuktiPengeluaran, JenisKas, JenisPajak, KelompokAnggaran, PajakItem, RabItem } from './types';

export type Baris = Record<string, unknown>;
export type TabelDesktop = Record<string, Baris[]>;

/** Baca file database desktop. Password database Siskeudes dapat diisi bila file terkunci. */
export async function bacaMdb(buf: ArrayBuffer, password?: string): Promise<TabelDesktop> {
  // Polyfill Node yang dipakai mdb-reader versi browser; dipasang sebelum modulnya dimuat.
  const { Buffer } = await import('buffer');
  const g = globalThis as unknown as { Buffer?: typeof Buffer; process?: unknown };
  g.Buffer ??= Buffer;
  g.process ??= (await import('process')).default;
  const { default: MDBReader } = await import('mdb-reader');
  let db: InstanceType<typeof MDBReader>;
  try {
    db = new MDBReader(Buffer.from(buf), password ? { password } : undefined);
  } catch (e) {
    throw new Error(`File tidak dapat dibaca sebagai database Access${password ? '' : ' (bila terkunci, isi password database)'}: ${e instanceof Error ? e.message : e}`);
  }
  const out: TabelDesktop = {};
  for (const nama of db.getTableNames()) {
    if (!/^(ta_|ref_)/i.test(nama)) continue; // hanya tabel transaksi & referensi Siskeudes
    try { out[nama] = db.getTable(nama).getData() as Baris[]; } catch { /* tabel rusak/terkunci dilewati */ }
  }
  return out;
}

// ---------- utilitas baca kolom ----------
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
function tabel(t: TabelDesktop, ...nama: string[]): Baris[] {
  const peta = new Map(Object.keys(t).map((k) => [norm(k), k]));
  for (const n of nama) { const k = peta.get(norm(n)); if (k) return t[k]; }
  return [];
}
function kol(b: Baris, ...nama: string[]): unknown {
  for (const n of nama) {
    if (n in b) return b[n];
    const k = Object.keys(b).find((x) => norm(x) === norm(n));
    if (k) return b[k];
  }
  return undefined;
}
const teks = (b: Baris, ...n: string[]) => { const v = kol(b, ...n); return v == null ? '' : String(v).trim(); };
const angka = (b: Baris, ...n: string[]) => { const v = kol(b, ...n); const x = typeof v === 'number' ? v : Number(String(v ?? '').replace(/,/g, '.')); return Number.isFinite(x) ? Math.round(x) : 0; };
const tanggal = (b: Baris, ...n: string[]): string => {
  const v = kol(b, ...n);
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    // Tanggal Access tanpa zona waktu: ambil komponen lokal agar tidak bergeser sehari.
    return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
  }
  const s = String(v ?? '');
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/) ?? s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (!m) return '';
  return m[1].length === 4 ? `${m[1]}-${m[2]}-${m[3]}` : `${m[3]}-${m[2]}-${m[1]}`;
};

/** "5.1.1.01." → "5.1.1.01" */
export const kodeRek = (s: string) => s.trim().replace(/\.+$/, '');
/** Kode desa desktop "61.01.01.2001." → "61.01.01.2001" */
export const kodeDesa = (s: string) => s.trim().replace(/\.+$/, '');
/**
 * Kode kegiatan desktop "61.01.01.2001-01.02.03." (atau "01.02.03.") → kode web "1.2.03".
 * Pendapatan/pembiayaan memakai kegiatan "00.00.00." → undefined.
 */
export function kodeKegiatan(s: string): string | undefined {
  const bag = (s.includes('-') ? s.split('-').pop()! : s).replace(/\.+$/, '').split('.').filter(Boolean);
  if (bag.length < 3 || bag.every((x) => /^0+$/.test(x))) return undefined;
  const [b, sb, k] = bag.slice(-3);
  return `${Number(b)}.${Number(sb)}.${k.padStart(2, '0')}`;
}

const pajakDariRek = (kd: string): JenisPajak | null => {
  // Rekening potongan pajak di Siskeudes: 7.1.1.xx (kelompok potongan) — dipetakan dari nama/rekening umum.
  const k = kodeRek(kd);
  if (/^7\.1\.1\.01/.test(k)) return 'PPH21';
  if (/^7\.1\.1\.02/.test(k)) return 'PPH22';
  if (/^7\.1\.1\.03/.test(k)) return 'PPH23';
  if (/^7\.1\.1\.04/.test(k)) return 'PPH4_2';
  if (/^7\.1\.1\.05/.test(k)) return 'PPN';
  return null;
};
const pajakDariNama = (nama: string): JenisPajak | null => {
  const n = nama.toUpperCase().replace(/\s+/g, '');
  if (n.includes('PPN')) return 'PPN';
  if (n.includes('PPH21') || n.includes('PASAL21')) return 'PPH21';
  if (n.includes('PPH22') || n.includes('PASAL22')) return 'PPH22';
  if (n.includes('PPH23') || n.includes('PASAL23')) return 'PPH23';
  if (n.includes('4(2)') || n.includes('4AYAT2') || n.includes('FINAL')) return 'PPH4_2';
  if (n.includes('DAERAH')) return 'PAJAK_DAERAH';
  return null;
};

// ---------- hasil pemetaan ----------
export interface DesaDesktop { kode: string; nama: string }
export interface KegiatanImpor { kdKeg: string; nama: string; pelaksana?: string; lokasi?: string; waktu?: string; keluaran?: string }
export interface RincianImpor { kelompok: KelompokAnggaran; kdKeg?: string; kdRek: string; sumberDana: string; rab: RabItem[]; nilai: number }
export interface PenerimaanImpor { noBukti: string; tgl: string; kdRek: string; sumberDana: string; uraian: string; penyetor?: string; nilai: number; kas: JenisKas }
export interface SppImpor {
  noSpp: string; tgl: string; jenisDesktop: string; jenis: 'DEFINITIF' | 'PEMBIAYAAN'; kdKeg?: string; uraian: string;
  rincian: { kdRek: string; sumberDana: string; nilai: number }[]; bukti: BuktiPengeluaran[]; tglCair?: string; kas: JenisKas;
}
export interface HasilPeta {
  desa: DesaDesktop;
  ta: number;
  kegiatan: KegiatanImpor[];
  rincian: RincianImpor[];
  saldoAwal: { kasBank: number; kasTunai: number } | null;
  penerimaan: PenerimaanImpor[];
  spp: SppImpor[];
  /** Hal yang tidak dapat dipetakan atau diasumsikan (tampil di pratinjau). */
  catatan: string[];
  total: Record<KelompokAnggaran, number>;
}

/** Daftar desa & tahun yang ada di database (satu file desktop bisa berisi beberapa desa/tahun). */
export function daftarDesaDesktop(t: TabelDesktop): { desa: DesaDesktop[]; tahun: number[] } {
  const desa = new Map<string, string>();
  for (const b of tabel(t, 'Ta_Desa', 'Ref_Desa')) {
    const k = kodeDesa(teks(b, 'Kd_Desa'));
    if (k) desa.set(k, teks(b, 'Nama_Desa', 'Nm_Desa') || desa.get(k) || k);
  }
  for (const b of tabel(t, 'Ta_RABRinci', 'Ta_Kegiatan')) {
    const k = kodeDesa(teks(b, 'Kd_Desa'));
    if (k && !desa.has(k)) desa.set(k, k);
  }
  const tahun = new Set<number>();
  for (const b of [...tabel(t, 'Ta_RABRinci'), ...tabel(t, 'Ta_Kegiatan'), ...tabel(t, 'Ta_Desa')]) { const y = angka(b, 'Tahun'); if (y > 2000) tahun.add(y); }
  return { desa: [...desa].map(([kode, nama]) => ({ kode, nama })).sort((a, b) => a.kode.localeCompare(b.kode)), tahun: [...tahun].sort() };
}

export function petakanDesktop(t: TabelDesktop, opsi: { kdDesa: string; ta: number }): HasilPeta {
  const catatan: string[] = [];
  const pilih = (b: Baris) => kodeDesa(teks(b, 'Kd_Desa')) === opsi.kdDesa && (!kol(b, 'Tahun') || angka(b, 'Tahun') === opsi.ta);
  const namaDesa = daftarDesaDesktop(t).desa.find((d) => d.kode === opsi.kdDesa)?.nama ?? opsi.kdDesa;
  const kdKegDesa = (b: Baris) => kodeKegiatan(teks(b, 'Kd_Keg', 'ID_Keg'));

  // Kegiatan
  const kegiatan = new Map<string, KegiatanImpor>();
  for (const b of tabel(t, 'Ta_Kegiatan').filter(pilih)) {
    const kd = kdKegDesa(b);
    if (!kd) continue;
    kegiatan.set(kd, { kdKeg: kd, nama: teks(b, 'Nama_Kegiatan', 'Nm_Kegiatan') || kd, pelaksana: teks(b, 'Nm_PPTKD', 'Nama_PPTKD', 'Pelaksana') || undefined,
      lokasi: teks(b, 'Lokasi') || undefined, waktu: teks(b, 'Waktu') || undefined, keluaran: teks(b, 'Keluaran') || undefined });
  }

  // Rincian anggaran (RAB) — nilai setelah perubahan bila ada.
  const rinc = new Map<string, RincianImpor>();
  for (const b of tabel(t, 'Ta_RABRinci').filter(pilih)) {
    const kdRek = kodeRek(teks(b, 'Kd_Rincian'));
    if (!/^[456]\./.test(kdRek)) continue;
    const kelompok = kelompokDariRek(kdRek);
    const kdKeg = kelompok === 'BELANJA' ? kdKegDesa(b) : undefined;
    if (kelompok === 'BELANJA' && !kdKeg) { catatan.push(`Rincian belanja ${kdRek} tanpa kode kegiatan dilewati.`); continue; }
    if (kdKeg && !kegiatan.has(kdKeg)) kegiatan.set(kdKeg, { kdKeg, nama: kdKeg });
    const sd = teks(b, 'SumberDana', 'Sumber_Dana', 'Kd_SumberDana') || 'DLL';
    const vol = Number(kol(b, 'JmlSatuanPAK', 'JmlSatuan', 'Volume')) || 1;
    const harga = angka(b, 'HrgSatuanPAK', 'HrgSatuan', 'Harga');
    const nilaiBaris = angka(b, 'AnggaranStlhPAK', 'Anggaran', 'Nilai');
    const item: RabItem = harga && Math.round(vol * harga) === nilaiBaris
      ? { uraian: teks(b, 'Uraian') || kdRek, volume: vol, satuan: teks(b, 'Satuan') || 'Paket', harga }
      : { uraian: teks(b, 'Uraian') || kdRek, volume: 1, satuan: teks(b, 'Satuan') || 'Paket', harga: nilaiBaris };
    const k = `${kdKeg ?? '-'}|${kdRek}|${sd}`;
    const r = rinc.get(k) ?? { kelompok, kdKeg, kdRek, sumberDana: sd, rab: [], nilai: 0 };
    r.rab.push(item);
    r.nilai = nilaiRab(r);
    rinc.set(k, r);
  }
  const rincian = [...rinc.values()].filter((r) => r.nilai > 0)
    .sort((a, b) => cmpKode(a.kdKeg ?? '0', b.kdKeg ?? '0') || cmpKode(a.kdRek, b.kdRek) || a.sumberDana.localeCompare(b.sumberDana));
  if (!rincian.length) catatan.push('Tabel Ta_RABRinci untuk desa/tahun ini kosong atau tidak ditemukan.');

  // Saldo awal kas (Ta_SaldoAwal). Nama rekening dipakai untuk membedakan bank/tunai bila tersedia.
  let saldoAwal: HasilPeta['saldoAwal'] = null;
  const ref4 = new Map(tabel(t, 'Ref_Rek4').map((b) => [kodeRek(teks(b, 'Obyek', 'Kd_Rincian')), teks(b, 'Nama_Obyek', 'Nama')]));
  const sa = tabel(t, 'Ta_SaldoAwal').filter(pilih).filter((b) => kodeRek(teks(b, 'Kd_Rincian')).startsWith('1.1.1'));
  if (sa.length) {
    saldoAwal = { kasBank: 0, kasTunai: 0 };
    for (const b of sa) {
      const kd = kodeRek(teks(b, 'Kd_Rincian'));
      const nama = (ref4.get(kd) ?? '').toLowerCase();
      const nilai = angka(b, 'Debet') - angka(b, 'Kredit') || angka(b, 'Anggaran', 'Nilai');
      const bank = nama ? /bank|rekening/.test(nama) : kd === '1.1.1.01';
      if (bank) saldoAwal.kasBank += nilai; else saldoAwal.kasTunai += nilai;
    }
    if (!ref4.size) catatan.push('Ref_Rek4 tidak ada: saldo awal 1.1.1.01 dianggap kas bank, lainnya kas tunai.');
  }

  // Penerimaan (TBP + rincian per rekening/sumber dana). KdBayar 1 = tunai, selain itu bank.
  const penerimaan: PenerimaanImpor[] = [];
  const tbp = new Map(tabel(t, 'Ta_TBP').filter(pilih).map((b) => [teks(b, 'No_Bukti'), b]));
  for (const r of tabel(t, 'Ta_TBPRinci').filter(pilih)) {
    const no = teks(r, 'No_Bukti');
    const h = tbp.get(no);
    if (!h) continue;
    const kdRek = kodeRek(teks(r, 'Kd_Rincian'));
    if (!/^(4|6\.1)\./.test(kdRek)) continue;
    penerimaan.push({
      noBukti: no, tgl: tanggal(h, 'Tgl_Bukti'), kdRek, sumberDana: teks(r, 'SumberDana', 'Sumber_Dana') || 'DLL',
      uraian: teks(h, 'Uraian') || kdRek, penyetor: teks(h, 'Nm_Penyetor') || undefined, nilai: angka(r, 'Nilai'),
      kas: teks(h, 'KdBayar') === '1' ? 'TUNAI' : 'BANK',
    });
  }

  // SPP + bukti + potongan pajak + pencairan. Panjar (UM) diimpor sebagai belanja definitif sebesar bukti SPJ.
  const spp: SppImpor[] = [];
  const cair = new Map(tabel(t, 'Ta_Pencairan').filter(pilih).map((b) => [teks(b, 'No_SPP'), b]));
  const rinciSpp = tabel(t, 'Ta_SPPRinci').filter(pilih);
  const buktiSpp = tabel(t, 'Ta_SPPBukti').filter(pilih);
  const potSpp = tabel(t, 'Ta_SPPPot').filter(pilih);
  const refPot = new Map(tabel(t, 'Ref_Potongan', 'Ref_Rek4').map((b) => [kodeRek(teks(b, 'Kd_Potongan', 'Obyek', 'Kd_Rincian')), teks(b, 'Nama_Obyek', 'Nm_Potongan', 'Nama')]));
  let panjar = 0;
  let tanpaCair = 0;
  for (const h of tabel(t, 'Ta_SPP').filter(pilih)) {
    const no = teks(h, 'No_SPP');
    const jn = teks(h, 'Jn_SPP').toUpperCase();
    const c = cair.get(no);
    if (!c) { tanpaCair++; continue; }
    if (jn === 'UM') panjar++;
    const bukti: BuktiPengeluaran[] = buktiSpp.filter((b) => teks(b, 'No_SPP') === no).map((b, i) => {
      const noB = teks(b, 'No_Bukti');
      const pajak: PajakItem[] = potSpp.filter((p) => teks(p, 'No_SPP') === no && teks(p, 'No_Bukti') === noB).flatMap((p) => {
        const kd = kodeRek(teks(p, 'Kd_Rincian', 'Kd_Potongan'));
        const jenis = pajakDariRek(kd) ?? pajakDariNama(refPot.get(kd) ?? '');
        return jenis && angka(p, 'Nilai') > 0 ? [{ jenis, nilai: angka(p, 'Nilai') }] : [];
      });
      return {
        id: `b${i + 1}`, noBukti: noB, tgl: tanggal(b, 'Tgl_Bukti') || tanggal(c, 'Tgl_Cek'), penerima: teks(b, 'Nm_Penerima') || '-',
        alamat: teks(b, 'Alamat') || undefined, npwp: teks(b, 'NPWP') || undefined, bank: teks(b, 'Nm_Bank') || undefined, noRekening: teks(b, 'Rek_Bank') || undefined,
        uraian: teks(b, 'Keterangan') || teks(h, 'Keterangan'), kdRek: kodeRek(teks(b, 'Kd_Rincian')), sumberDana: teks(b, 'SumberDana', 'Sumber_Dana') || 'DLL',
        nilai: angka(b, 'Nilai'), pajak,
      };
    }).filter((b) => b.nilai > 0);
    // Rincian SPP = jumlah bukti per rekening (untuk panjar, realisasi = SPJ), atau Ta_SPPRinci bila tanpa bukti.
    const per = new Map<string, { kdRek: string; sumberDana: string; nilai: number; kdKeg?: string }>();
    const sumber = bukti.length ? bukti.map((b) => ({ kdRek: b.kdRek, sumberDana: b.sumberDana, nilai: b.nilai, kdKeg: undefined as string | undefined }))
      : rinciSpp.filter((r) => teks(r, 'No_SPP') === no).map((r) => ({ kdRek: kodeRek(teks(r, 'Kd_Rincian')), sumberDana: teks(r, 'SumberDana', 'Sumber_Dana') || 'DLL', nilai: angka(r, 'Nilai'), kdKeg: kdKegDesa(r) }));
    for (const x of sumber) { const k = `${x.kdRek}|${x.sumberDana}`; const y = per.get(k) ?? { ...x, nilai: 0 }; y.nilai += x.nilai; per.set(k, y); }
    const kegRinci = rinciSpp.find((r) => teks(r, 'No_SPP') === no);
    const kdKeg = kegRinci ? kdKegDesa(kegRinci) : buktiSpp.find((b) => teks(b, 'No_SPP') === no) ? kdKegDesa(buktiSpp.find((b) => teks(b, 'No_SPP') === no)!) : undefined;
    const rincianSpp = [...per.values()].filter((x) => x.nilai > 0).map(({ kdRek, sumberDana, nilai }) => ({ kdRek, sumberDana, nilai }));
    if (!rincianSpp.length) continue;
    const pembiayaan = rincianSpp.every((x) => x.kdRek.startsWith('6.2'));
    spp.push({
      noSpp: no, tgl: tanggal(h, 'Tgl_SPP'), jenisDesktop: jn, jenis: pembiayaan ? 'PEMBIAYAAN' : 'DEFINITIF', kdKeg: pembiayaan ? undefined : kdKeg,
      uraian: teks(h, 'Keterangan') || no, rincian: rincianSpp, bukti, tglCair: tanggal(c, 'Tgl_Cek'),
      kas: teks(c, 'KdBayar') === '1' ? 'TUNAI' : 'BANK',
    });
  }
  if (panjar) catatan.push(`${panjar} SPP panjar (UM) diimpor sebagai SPP definitif sebesar bukti pertanggungjawabannya.`);
  if (tanpaCair) catatan.push(`${tanpaCair} SPP belum dicairkan di desktop dan tidak diimpor.`);

  const total: Record<KelompokAnggaran, number> = { PENDAPATAN: 0, BELANJA: 0, PEMBIAYAAN1: 0, PEMBIAYAAN2: 0 };
  for (const r of rincian) total[r.kelompok] += r.nilai;
  return {
    desa: { kode: opsi.kdDesa, nama: namaDesa }, ta: opsi.ta, kegiatan: [...kegiatan.values()].sort((a, b) => cmpKode(a.kdKeg, b.kdKeg)),
    rincian, saldoAwal, penerimaan: penerimaan.sort((a, b) => a.tgl.localeCompare(b.tgl)), spp: spp.sort((a, b) => (a.tglCair ?? a.tgl).localeCompare(b.tglCair ?? b.tgl)),
    catatan, total,
  };
}

// ---------- penulisan ke desa web ----------
export interface HasilImpor { berhasil: Record<string, number>; gagal: { ref: string; pesan: string }[] }

/**
 * Tulis hasil pemetaan ke desa-TA web yang masih kosong: kegiatan → rincian → posting AWAL → saldo awal →
 * penerimaan & SPP berurutan tanggal. Setiap transaksi melewati layanan (validasi sama dengan entri manual);
 * yang gagal dicatat dan dilewati, tidak menghentikan impor.
 */
export async function imporKeDesa(
  s: import('./layanan').Sesi,
  h: HasilPeta,
  opsi: { tglPosting: string; dasarHukum: string },
  progres?: (pesan: string, i: number, n: number) => void,
): Promise<HasilImpor> {
  const A = await import('./aksi');
  const { taCol, taDoc } = await import('./paths');
  const { bagiRata } = await import('./keuangan');
  for (const c of ['rincian', 'posting', 'ledger'] as const) {
    if ((await s.store.list(taCol(s.ctx, c))).length) throw new Error(`Tahun anggaran ${s.ctx.ta} desa ini sudah berisi data (${c}). Impor hanya untuk desa-tahun yang masih kosong.`);
  }
  const out: HasilImpor = { berhasil: {}, gagal: [] };
  const ok = (k: string) => { out.berhasil[k] = (out.berhasil[k] ?? 0) + 1; };
  const coba = async (ref: string, jenis: string, fn: () => Promise<unknown>) => {
    try { await fn(); ok(jenis); return true; } catch (e) { out.gagal.push({ ref, pesan: e instanceof Error ? e.message : String(e) }); return false; }
  };

  const n = h.kegiatan.length + h.rincian.length + 2 + h.penerimaan.length + h.spp.length;
  let i = 0;
  const lapor = (p: string) => progres?.(p, ++i, n);

  // Kegiatan (koleksi tulis-klien) sekaligus.
  await s.store.write(h.kegiatan.map((k) => ({ type: 'set' as const, path: taDoc(s.ctx, 'kegiatan', k.kdKeg), data: k })));
  out.berhasil.kegiatan = h.kegiatan.length;
  i += h.kegiatan.length;

  for (const r of h.rincian) {
    lapor(`Rincian ${r.kdRek}`);
    await coba(`Rincian ${r.kdKeg ?? ''} ${r.kdRek} ${r.sumberDana}`, 'rincian', () => A.simpanRincian(s, { ...r, rak: bagiRata(r.nilai) }));
  }

  lapor('Posting APBDes');
  const posted = await coba('Posting APBDes awal', 'posting', () => A.postingApbdes(s, { jenis: 'AWAL', tgl: opsi.tglPosting, dasarHukum: opsi.dasarHukum }, []));
  if (!posted) return out; // tanpa posting, transaksi tidak dapat dicatat

  lapor('Saldo awal');
  if (h.saldoAwal) await coba('Saldo awal kas', 'saldoAwal', () => A.simpanSaldoAwal(s, { ...h.saldoAwal!, panjar: 0, utangPajak: 0 }));

  // Tahap Dana Desa tidak ada di desktop: urutan penerimaan DD = tahap 1, 2, 3 (selebihnya tahap 3).
  let tahapDd = 0;
  type Ev = { tgl: string; urut: number; jalan: () => Promise<void> };
  const ev: Ev[] = [
    ...h.penerimaan.map((p): Ev => ({ tgl: p.tgl, urut: 0, jalan: async () => {
      lapor(`Penerimaan ${p.noBukti}`);
      const dd = p.kdRek === '4.2.1' || p.kdRek.startsWith('4.2.1.');
      const tahap = dd ? Math.min(3, ++tahapDd) : undefined;
      await coba(`Penerimaan ${p.noBukti} (${p.kdRek})`, 'penerimaan', () => A.simpanPenerimaan(s, { ...p, tahap, jalurAdd: p.kdRek.startsWith('4.2.3') ? 'KABUPATEN' : undefined }));
    } })),
    ...h.spp.map((x): Ev => ({ tgl: x.tglCair ?? x.tgl, urut: 1, jalan: async () => {
      lapor(`SPP ${x.noSpp}`);
      await coba(`SPP ${x.noSpp}`, 'spp', async () => {
        const tgl = x.tgl && x.tglCair && x.tgl > x.tglCair ? x.tglCair : x.tgl || x.tglCair!;
        const spp = await A.simpanSpp(s, { tgl, jenis: x.jenis, kdKeg: x.kdKeg, uraian: `${x.uraian} (SPP desktop ${x.noSpp})`, kas: x.kas, rincian: x.rincian, bukti: x.bukti }, false) as { id: string };
        await A.verifikasiSpp(s, spp.id, true, 'Impor Siskeudes desktop');
        await A.setujuiSpp(s, spp.id, true, 'Impor Siskeudes desktop');
        await A.cairkanSpp(s, spp.id, x.tglCair ?? tgl);
      });
    } })),
  ].sort((a, b) => a.tgl.localeCompare(b.tgl) || a.urut - b.urut);
  for (const e of ev) await e.jalan();
  return out;
}
