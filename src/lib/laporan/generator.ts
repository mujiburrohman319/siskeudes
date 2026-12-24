// Penyusun laporan: dari data mentah menjadi model Laporan.
import { BULAN, hariIni, padNo, rp, sum, terbilang, tglID, tglPanjang } from '../format';
import {
  adalahAdd, adalahSiltap, JALUR_ADD_LABEL, kategoriSiltap, kebutuhanSiltap, KATEGORI_SILTAP_LABEL, peringatanAdd, realisasiAddPerBulan, type BarisAddBulan,
  cekRabRak, cmpKode, hitungNeraca, jurnalDariLedger, nomorUrutSpp, postingPada, sppSebelum, realisasiDdPerTahap, rkpPerSumberDana, saldoPembiayaan, keyRinci, neracaAwal, pasanganPerubahan, realisasiPerKey, surplusKekayaan, totalAnggaran, kelompokDariRek, saldoKas, saldoPajak,
} from '../keuangan';
import { dasarHukumPerdes, PAJAK_LABEL, REF_SUMBER_DANA } from '../referensi';
import type { BuktiPengeluaran, JenisKas, JurnalBaris, Ledger, Neraca, Posting, SnapshotRincian, Spp } from '../types';
import type { DataLap } from './data';
import type { BarisLap, Blok, DefLaporan, Kolom, Laporan, Ttd } from './model';

export const DAFTAR_LAPORAN: DefLaporan[] = [
  { kode: 'rpjm', nama: 'RPJM Desa', grup: 'Perencanaan' },
  { kode: 'paguIndikatif', nama: 'Pagu Indikatif Desa per Sumber Dana', grup: 'Perencanaan' },
  { kode: 'temuan', nama: 'Daftar Temuan Pemeriksaan dan Tindak Lanjut', grup: 'Pertanggungjawaban' },
  { kode: 'duRkp', nama: 'Daftar Usulan RKP Desa (DU-RKP)', grup: 'Perencanaan' },
  { kode: 'rkp', nama: 'RKP Desa', grup: 'Perencanaan' },
  { kode: 'apbdes', nama: 'APBDes (Lampiran Perdes)', grup: 'Penganggaran' },
  { kode: 'penjabaran', nama: 'Penjabaran APBDes (Lampiran Perkades)', grup: 'Penganggaran' },
  { kode: 'perdesApbdes', nama: 'Peraturan Desa tentang APBDes (batang tubuh + lampiran)', grup: 'Penganggaran' },
  { kode: 'perkadesPenjabaran', nama: 'Peraturan Kepala Desa tentang Penjabaran APBDes', grup: 'Penganggaran' },
  { kode: 'apbdesPerubahan', nama: 'Perubahan APBDes (Semula / Menjadi)', grup: 'Penganggaran' },
  { kode: 'penjabaranPerubahan', nama: 'Penjabaran Perubahan APBDes (Semula / Menjadi)', grup: 'Penganggaran' },
  { kode: 'perdesPerubahan', nama: 'Peraturan Desa tentang Perubahan APBDes', grup: 'Penganggaran' },
  { kode: 'perkadesPerubahan', nama: 'Peraturan Kepala Desa tentang Penjabaran Perubahan APBDes', grup: 'Penganggaran' },
  { kode: 'rab', nama: 'Rencana Anggaran Biaya (RAB) per Kegiatan', grup: 'Penganggaran', param: ['kegiatan'] },
  { kode: 'rak', nama: 'Rencana Anggaran Kas Desa (per Triwulan)', grup: 'Penganggaran' },
  { kode: 'rakPerubahan', nama: 'Rencana Anggaran Kas Perubahan (Kumulatif)', grup: 'Penganggaran' },
  { kode: 'cekRabRak', nama: 'Cek RAB vs RAK', grup: 'Penganggaran' },
  { kode: 'dpa', nama: 'Dokumen Pelaksanaan Anggaran (DPA)', grup: 'Penganggaran', param: ['kegiatan'] },
  { kode: 'spp1', nama: 'SPP 1 – Surat Permintaan Pembayaran', grup: 'Penatausahaan', param: ['spp'] },
  { kode: 'spp2', nama: 'SPP 2 – Pernyataan Tanggung Jawab Belanja', grup: 'Penatausahaan', param: ['spp'] },
  { kode: 'sptb', nama: 'SPP 3 – SPTB / Daftar Bukti Pengeluaran', grup: 'Penatausahaan', param: ['spp'] },
  { kode: 'kuitansi', nama: 'Kuitansi', grup: 'Penatausahaan', param: ['spp'] },
  { kode: 'daftarNominatif', nama: 'Daftar Nominatif Penerima (SPP ber-DN)', grup: 'Penatausahaan', param: ['spp'] },
  { kode: 'registerSpp', nama: 'Register SPP', grup: 'Penatausahaan' },
  { kode: 'registerKuitansi', nama: 'Register Kuitansi (Penerima, NPWP, Rekening)', grup: 'Penatausahaan' },
  { kode: 'bku', nama: 'Buku Kas Umum', grup: 'Penatausahaan', param: ['bulan'] },
  { kode: 'bukuBank', nama: 'Buku Pembantu Bank', grup: 'Penatausahaan', param: ['bulan'] },
  { kode: 'bukuTunai', nama: 'Buku Pembantu Kas Tunai', grup: 'Penatausahaan', param: ['bulan'] },
  { kode: 'bukuPajak', nama: 'Buku Pembantu Pajak', grup: 'Penatausahaan', param: ['bulan'] },
  { kode: 'bukuPanjar', nama: 'Buku Pembantu Panjar', grup: 'Penatausahaan', param: ['bulan'] },
  { kode: 'bukuKegiatan', nama: 'Buku Pembantu Kas Kegiatan', grup: 'Penatausahaan', param: ['kegiatan'] },
  { kode: 'rekapSiltap', nama: 'Rekap Realisasi Siltap/Tunjangan', grup: 'Penatausahaan', param: ['bulan'] },
  { kode: 'realisasiAdd', nama: 'Realisasi ADD per Jalur dan Penghasilan Tetap (PMK 82/2026)', grup: 'Penatausahaan' },
  { kode: 'kebutuhanSiltap', nama: 'Rekap Kebutuhan Penghasilan Tetap', grup: 'Penatausahaan' },
  { kode: 'jurnal', nama: 'Jurnal', grup: 'Pembukuan', param: ['bulan'] },
  { kode: 'bukuBesar', nama: 'Buku Besar', grup: 'Pembukuan', param: ['bulan', 'akun'] },
  { kode: 'neracaSaldo', nama: 'Neraca Saldo', grup: 'Pembukuan', param: ['bulan'] },
  { kode: 'neraca', nama: 'Laporan Kekayaan Milik Desa (Neraca)', grup: 'Pembukuan', param: ['bulan'] },
  { kode: 'lra', nama: 'Laporan Realisasi Pelaksanaan APBDes', grup: 'Pertanggungjawaban', param: ['semester'] },
  { kode: 'lraBulanan', nama: 'Laporan Bulanan Pelaksanaan APBDes', grup: 'Pertanggungjawaban', param: ['bulan'] },
  { kode: 'lraSumberDana', nama: 'Laporan Realisasi per Sumber Dana', grup: 'Pertanggungjawaban', param: ['semester'] },
  { kode: 'lpj', nama: 'LPJ Realisasi Pelaksanaan APBDes (Tahunan)', grup: 'Pertanggungjawaban' },
  { kode: 'pembiayaan', nama: 'Laporan Realisasi Pembiayaan (Dana Cadangan & Penyertaan Modal)', grup: 'Pertanggungjawaban' },
  { kode: 'ddTahap', nama: 'Laporan Realisasi Dana Desa per Tahap', grup: 'Pertanggungjawaban' },
  { kode: 'calk', nama: 'Catatan atas Laporan Keuangan (CaLK)', grup: 'Pertanggungjawaban' },
];

export interface ParamLap {
  bulan?: number; // s.d. bulan
  semester?: 1 | 2;
  kdKeg?: string;
  sppId?: string;
  /** Kuitansi beberapa SPP sekaligus (2.0.9.1, F-20). */
  sppIds?: string[];
  akun?: string;
}

// -------------------- util --------------------
const U = (judul: string, lebar: Kolom['lebar'] = 'auto'): Kolom => ({ judul, lebar, rata: 'kanan', uang: true });
const T = (judul: string, lebar: Kolom['lebar'] = 'auto', rata: Kolom['rata'] = 'kiri'): Kolom => ({ judul, lebar, rata });

function kop(d: DataLap) {
  return { pemda: d.pemda?.nama ?? '', kecamatan: d.kec?.nama ?? '', desa: d.desa.nama, ta: d.ctx.ta };
}

function ttdKades(d: DataLap, extra: Ttd[] = []): Blok {
  return { jenis: 'ttd', tempatTgl: `${d.desa.nama}, ....................... ${d.ctx.ta}`, kolom: [...extra, { jabatan: 'Kepala Desa', nama: d.profil.namaKades }] };
}

function ttdKaur(d: DataLap): Blok {
  return {
    jenis: 'ttd', tempatTgl: `${d.desa.nama}, ....................... ${d.ctx.ta}`,
    kolom: [{ atas: 'Mengetahui,', jabatan: 'Kepala Desa', nama: d.profil.namaKades }, { jabatan: 'Kaur Keuangan', nama: d.profil.namaKaurKeu }],
  };
}

const nmBulan = (b?: number) => (b ? BULAN[b - 1] : 'Desember');
const akhirBulan = (ta: number, b = 12) => new Date(Date.UTC(ta, b, 0)).toISOString().slice(0, 10);
const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(2)}%` : '-');

function lap(d: DataLap, kode: string, judul: string[], blok: Blok[], opsi: Partial<Laporan> = {}): Laporan {
  return { kode, judul, blok, orientasi: 'portrait', kop: kop(d), namaFile: `${kode}_${d.desa.kode}_${d.ctx.ta}`, ...opsi };
}

// -------------------- struktur APBDes (anggaran ± realisasi) --------------------
interface Nilai { a: number; r: number }

function parentsAkun(kode: string): string[] {
  const s = kode.split('.');
  return s.map((_, i) => s.slice(0, i + 1).join('.'));
}

function strukturApbdes(d: DataLap, rows: SnapshotRincian[], real: Map<string, number> | null, detailRek: boolean): BarisLap[] {
  const out: BarisLap[] = [];
  const add = (kode: string, uraian: string, v: Nilai, level: number, tebal = false) => {
    const sel: (string | number)[] = [kode, uraian, v.a];
    if (real) sel.push(v.r, v.r - v.a);
    out.push({ sel, tebal, indent: level });
  };
  const rOf = (r: SnapshotRincian) => (real ? real.get(keyRinci(r.kdKeg, r.kdRek, r.sumberDana)) ?? 0 : 0);
  const hier = (filter: (r: SnapshotRincian) => boolean, minLevel: number) => {
    const m = new Map<string, Nilai>();
    for (const r of rows.filter(filter)) {
      for (const p of parentsAkun(r.kdRek).slice(minLevel - 1)) {
        const x = m.get(p) ?? { a: 0, r: 0 };
        x.a += r.nilai; x.r += rOf(r); m.set(p, x);
      }
    }
    [...m.keys()].sort(cmpKode).forEach((k) => add(k, d.akunMap.get(k) ?? '', m.get(k)!, k.split('.').length - minLevel + 1, k.split('.').length <= minLevel));
    return [...m.entries()].filter(([k]) => k.split('.').length === minLevel).reduce((t, [, v]) => ({ a: t.a + v.a, r: t.r + v.r }), { a: 0, r: 0 });
  };
  const tot = (label: string, v: Nilai) => { const sel: (string | number)[] = ['', label, v.a]; if (real) sel.push(v.r, v.r - v.a); out.push({ sel, tebal: true, latar: true }); };

  out.push({ sel: ['4', 'PENDAPATAN'], tebal: true });
  const p = hier((r) => r.kelompok === 'PENDAPATAN', 2);
  tot('JUMLAH PENDAPATAN', p);

  out.push({ sel: ['5', 'BELANJA'], tebal: true });
  const bel = rows.filter((r) => r.kelompok === 'BELANJA');
  const mk = new Map<string, Nilai>();
  for (const r of bel) {
    for (const k of parentsAkun(r.kdKeg ?? '')) {
      const x = mk.get(k) ?? { a: 0, r: 0 };
      x.a += r.nilai; x.r += rOf(r); mk.set(k, x);
    }
  }
  for (const k of [...mk.keys()].sort(cmpKode)) {
    const lv = k.split('.').length;
    add(k, d.kegMap.get(k) ?? '', mk.get(k)!, lv, lv === 1);
    if (detailRek && lv === 3) {
      const perRek = new Map<string, Nilai>();
      for (const r of bel.filter((x) => x.kdKeg === k)) {
        const x = perRek.get(r.kdRek) ?? { a: 0, r: 0 };
        x.a += r.nilai; x.r += rOf(r); perRek.set(r.kdRek, x);
      }
      [...perRek.keys()].sort(cmpKode).forEach((rk) => add(rk, d.akunMap.get(rk) ?? '', perRek.get(rk)!, 4));
    }
  }
  const b = { a: sum(bel, (r) => r.nilai), r: sum(bel, rOf) };
  tot('JUMLAH BELANJA', b);
  tot('SURPLUS/(DEFISIT)', { a: p.a - b.a, r: p.r - b.r });

  out.push({ sel: ['6', 'PEMBIAYAAN'], tebal: true });
  const p1 = hier((r) => r.kelompok === 'PEMBIAYAAN1', 2);
  tot('JUMLAH PENERIMAAN PEMBIAYAAN', p1);
  const p2 = hier((r) => r.kelompok === 'PEMBIAYAAN2', 2);
  tot('JUMLAH PENGELUARAN PEMBIAYAAN', p2);
  tot('PEMBIAYAAN NETTO', { a: p1.a - p2.a, r: p1.r - p2.r });
  tot('SILPA/SiLPA TAHUN BERJALAN', { a: p.a - b.a + p1.a - p2.a, r: p.r - b.r + p1.r - p2.r });
  return out;
}

// -------------------- buku --------------------
function bukuKas(d: DataLap, kode: string, judul: string, filter: (l: Ledger) => boolean, saldoAwal: number, bulan: number, masukFn = (l: Ledger) => l.masuk, keluarFn = (l: Ledger) => l.keluar, kolomTambahan?: { judul: string; f: (l: Ledger) => string }): Laporan {
  const batas = akhirBulan(d.ctx.ta, bulan);
  let saldo = saldoAwal;
  const baris: BarisLap[] = [{ sel: ['', '', 'Saldo awal tahun', ...(kolomTambahan ? [''] : []), '', '', saldo], tebal: true }];
  let tm = 0, tk = 0;
  for (const l of d.ledger.filter((x) => filter(x) && x.tgl <= batas)) {
    const m = masukFn(l), k = keluarFn(l);
    if (!m && !k) continue;
    saldo += m - k; tm += m; tk += k;
    baris.push({ sel: [tglID(l.tgl), l.noBukti, l.jalurAdd ? `${l.uraian} [ADD ${JALUR_ADD_LABEL[l.jalurAdd]}]` : l.uraian, ...(kolomTambahan ? [kolomTambahan.f(l)] : []), m || null, k || null, saldo] });
  }
  baris.push({ sel: ['', '', 'JUMLAH', ...(kolomTambahan ? [''] : []), tm, tk, saldo], tebal: true, latar: true });
  return lap(d, kode, [judul, `Periode Januari s.d. ${nmBulan(bulan)} ${d.ctx.ta}`], [
    { jenis: 'tabel', kolom: [T('Tanggal', 55), T('No. Bukti', 75), T('Uraian', '*'), ...(kolomTambahan ? [T(kolomTambahan.judul, 70)] : []), U('Penerimaan/Debet', 75), U('Pengeluaran/Kredit', 75), U('Saldo', 80)], baris },
    ttdKaur(d),
  ], { orientasi: 'landscape' });
}

function semuaBukti(d: DataLap): (BuktiPengeluaran & { spp: Spp })[] {
  const out: (BuktiPengeluaran & { spp: Spp })[] = [];
  for (const s of d.spp) {
    if (!['SELESAI', 'DICAIRKAN'].includes(s.status)) continue;
    for (const b of s.bukti ?? []) out.push({ ...b, spp: s });
    for (const b of s.spj?.bukti ?? []) out.push({ ...b, spp: s });
  }
  return out.sort((a, b) => a.tgl.localeCompare(b.tgl));
}

function jurnalSemua(d: DataLap, bulan: number) {
  const batas = akhirBulan(d.ctx.ta, bulan);
  const items: { tgl: string; no: string; uraian: string; baris: JurnalBaris[]; draft: boolean }[] = [];
  for (const l of d.ledger) if (l.tgl <= batas) { const b = jurnalDariLedger(l); if (b.length) items.push({ tgl: l.tgl, no: l.noBukti, uraian: l.uraian, baris: b, draft: false }); }
  for (const j of d.jurnal) if (j.tgl <= batas) items.push({ tgl: j.tgl, no: j.no, uraian: j.uraian, baris: j.baris, draft: !j.posted });
  return items.sort((a, b) => a.tgl.localeCompare(b.tgl));
}

function saldoAwalAkun(d: DataLap): Map<string, number> {
  const s = d.saldoAwal;
  const m = new Map<string, number>();
  if (!s) return m;
  m.set('1.1.1.01', s.kasBank); m.set('1.1.1.02', s.kasTunai); m.set('1.1.3.01', s.panjar);
  return m;
}

// -------------------- SPP --------------------
function sppDok(d: DataLap, id?: string): Spp {
  const s = d.spp.find((x) => x.id === id);
  if (!s) throw new Error('Pilih SPP yang akan dicetak.');
  return s;
}
const sppDraft = (s: Spp) => !['DICAIRKAN', 'SELESAI'].includes(s.status);
const namaKeg = (d: DataLap, s: Spp) => (s.kdKeg ? `${s.kdKeg} ${d.kegMap.get(s.kdKeg) ?? ''}` : 'Pengeluaran Pembiayaan');

/** Pelaksana kegiatan tersimpan sebagai "Jabatan - Nama" (dari data perangkat). */
export function pelaksanaKeg(d: DataLap, kdKeg?: string): { jabatan?: string; nama?: string; ttd: string } {
  const p = d.kegiatan.find((x) => x.kdKeg === kdKeg)?.pelaksana ?? '';
  const i = p.indexOf(' - ');
  // Tanpa pemisah: data lama/contoh berisi jabatan saja ("Kaur Umum"), hasil impor desktop berisi nama.
  const bareJabatan = i < 0 && /^(kaur|kasi|kepala|sekretaris|sekdes|kadus|kepala dusun|staf|bendahara)\b/i.test(p.trim());
  const jabatan = i >= 0 ? p.slice(0, i).trim() : bareJabatan ? p.trim() : undefined;
  const nama = i >= 0 ? p.slice(i + 3).trim() : !bareJabatan ? p.trim() || undefined : undefined;
  return { jabatan, nama, ttd: jabatan ? `Pelaksana Kegiatan (${jabatan})` : 'Pelaksana Kegiatan' };
}

/** "Perdes No. 1 Tahun 2026" / "Nomor 1 Tahun 2026" → "1 Tahun 2026". */
export const nomorPeraturan = (s?: string) => (s ?? '').replace(/^\s*(peraturan\s+(kepala\s+)?desa|perdes|perkades)\s*/i, '').replace(/^(nomor|no\.?)\s*/i, '').trim();

/**
 * Dasar hukum SPP: Perdes dan Perkades dari posting APBDes yang berlaku pada tanggal SPP (2.0.9.1 memperbaiki
 * pengambilan nomor Perdes/Perkades di SPP-1). Perubahan → Perdes Perubahan; Pergeseran → Perkades pergeseran.
 */
export function dasarHukumSpp(d: DataLap, tgl: string) {
  const urut = [...d.postings].sort((a, b) => a.no - b.no);
  const pst = postingPada(d.postings, tgl) ?? urut.at(-1) ?? null;
  const sebelum = pst ? urut.filter((x) => x.no <= pst.no) : [];
  const perubahan = [...sebelum].reverse().find((x) => x.jenis === 'PERUBAHAN');
  const awal = sebelum.find((x) => x.jenis === 'AWAL');
  const perdes = perubahan
    ? { no: nomorPeraturan(perubahan.dasarHukum), tgl: perubahan.tglDasarHukum, perubahan: true }
    : { no: nomorPeraturan(d.profil.noPerdesApbdes || awal?.dasarHukum), tgl: d.profil.tglPerdesApbdes || awal?.tglDasarHukum, perubahan: false };
  const perkades = pst?.jenis === 'PERGESERAN'
    ? { no: nomorPeraturan(pst.dasarHukum), tgl: pst.tglDasarHukum, perubahan: true }
    : perubahan
      ? { no: nomorPeraturan(d.profil.noPerkadesPerubahan), tgl: d.profil.tglPerkadesPerubahan, perubahan: true }
      : { no: nomorPeraturan(d.profil.noPerkadesPenjabaran), tgl: d.profil.tglPerkadesPenjabaran, perubahan: false };
  const ta = d.ctx.ta;
  const teks = `Peraturan Desa Nomor ${perdes.no || '....'} tanggal ${tglPanjang(perdes.tgl) || '....'} tentang ${perdes.perubahan ? 'Perubahan ' : ''}APBDes Tahun Anggaran ${ta}`
    + ` dan Peraturan Kepala Desa Nomor ${perkades.no || '....'} tanggal ${tglPanjang(perkades.tgl) || '....'} tentang Penjabaran ${perkades.perubahan ? 'Perubahan ' : ''}APBDes Tahun Anggaran ${ta}`;
  return { posting: pst, perdes, perkades, teks };
}

/** Akumulasi SPP per rekening untuk SPP-1/SPP-2. */
function akumulasiSpp(d: DataLap, s: Spp, snap: SnapshotRincian[]) {
  const lalu = sppSebelum(d.spp, s);
  return s.rincian.map((r) => {
    const ang = snap.find((x) => (x.kdKeg ?? '') === (s.kdKeg ?? '') && x.kdRek === r.kdRek && x.sumberDana === r.sumberDana)?.nilai ?? 0;
    const sdLalu = sum(lalu.flatMap((x) => x.rincian).filter((x) => x.kdRek === r.kdRek && x.sumberDana === r.sumberDana), (x) => x.nilai);
    return { kdRek: r.kdRek, sumberDana: r.sumberDana, anggaran: ang, lalu: sdLalu, ini: r.nilai, sdIni: sdLalu + r.nilai, sisa: ang - sdLalu - r.nilai };
  });
}


// -------------------- perubahan APBDes --------------------
function butuhPerubahan(d: DataLap) {
  const pp = pasanganPerubahan(d.postings);
  if (!pp) throw new Error('Belum ada posting Perubahan APBDes.');
  return pp;
}

/** Struktur APBDes dengan kolom Semula, Menjadi, Bertambah/(Berkurang). */
function strukturPerubahan(d: DataLap, semula: Posting, menjadi: Posting, detail: boolean): BarisLap[] {
  const k = (r: SnapshotRincian) => keyRinci(r.kdKeg, r.kdRek, r.sumberDana);
  const nilaiMenjadi = new Map<string, number>();
  for (const r of menjadi.rincian) nilaiMenjadi.set(k(r), (nilaiMenjadi.get(k(r)) ?? 0) + r.nilai);
  const ada = new Set(semula.rincian.map(k));
  const rows = [...semula.rincian, ...menjadi.rincian.filter((r) => !ada.has(k(r))).map((r) => ({ ...r, nilai: 0 }))];
  return strukturApbdes(d, rows, nilaiMenjadi, detail);
}

// -------------------- Perdes / Perkades --------------------
const angka = (n: number) => `Rp${rp(n)}`;

function ringkasKelompok(d: DataLap, rows: SnapshotRincian[], kel: SnapshotRincian['kelompok']) {
  const m = new Map<string, number>();
  for (const r of rows.filter((x) => x.kelompok === kel)) {
    const key = kel === 'BELANJA' ? (r.kdKeg ?? '').split('.')[0] : r.kdRek.split('.').slice(0, 2).join('.');
    m.set(key, (m.get(key) ?? 0) + r.nilai);
  }
  return [...m.keys()].sort(cmpKode).map((key) => ({
    key, nama: kel === 'BELANJA' ? `Bidang ${d.kegMap.get(key) ?? key}` : d.akunMap.get(key) ?? key, nilai: m.get(key)!,
  }));
}

/** Batang tubuh Peraturan Desa / Peraturan Kepala Desa tentang APBDes (awal atau perubahan), lalu lampiran. */
function peraturan(d: DataLap, kode: string, jenis: 'PERDES' | 'PERKADES', perubahan: boolean): Laporan {
  const ta = d.ctx.ta;
  const awal = d.postings.find((x) => x.jenis === 'AWAL') ?? d.posting;
  if (!awal) throw new Error('APBDes belum diposting.');
  const pp = perubahan ? butuhPerubahan(d) : null;
  const pst = pp ? pp.menjadi : awal;
  const desa = d.desa.nama.toUpperCase();
  // Nomor tanpa "Tahun YYYY" (judul sudah menambahkan TAHUN).
  const no = ((jenis === 'PERDES'
    ? (perubahan ? pst.dasarHukum : d.profil.noPerdesApbdes || pst.dasarHukum)
    : (perubahan ? d.profil.noPerkadesPerubahan : d.profil.noPerkadesPenjabaran)) || '....').replace(/\s*tahun\s*\d{4}\s*$/i, '').trim();
  const tgl = jenis === 'PERDES'
    ? (perubahan ? pst.tglDasarHukum : d.profil.tglPerdesApbdes || pst.tglDasarHukum)
    : perubahan ? d.profil.tglPerkadesPerubahan : d.profil.tglPerkadesPenjabaran;
  const judulJenis = jenis === 'PERDES' ? `PERATURAN DESA ${desa}` : `PERATURAN KEPALA DESA ${desa}`;
  const tentang = jenis === 'PERDES'
    ? `${perubahan ? 'PERUBAHAN ' : ''}ANGGARAN PENDAPATAN DAN BELANJA DESA TAHUN ANGGARAN ${ta}`
    : `PENJABARAN ${perubahan ? 'PERUBAHAN ' : ''}ANGGARAN PENDAPATAN DAN BELANJA DESA TAHUN ANGGARAN ${ta}`;
  const wilayah = `Desa ${d.desa.nama}${d.kec ? ` Kecamatan ${d.kec.nama}` : ''}${d.pemda ? ` ${d.pemda.nama}` : ''}`;
  const dasar = dasarHukumPerdes(d.konfig.dasarHukumPerdes, tgl || pst.tgl);
  const t = totalAnggaran(pst.rincian);
  const ts = pp ? totalAnggaran(pp.semula.rincian) : null;
  const P = (teks: string): Blok => ({ jenis: 'teks', teks, rata: 'tengah', tebal: true });
  const para = (teks: string): Blok => ({ jenis: 'teks', teks });
  const blok: Blok[] = [
    P(judulJenis), P(`NOMOR ${no} TAHUN ${ta}`), P('TENTANG'), P(tentang),
    P('DENGAN RAHMAT TUHAN YANG MAHA ESA'), P(`KEPALA DESA ${desa},`),
  ];
  const menimbang = jenis === 'PERDES'
    ? [
      perubahan
        ? `bahwa terdapat perubahan pendapatan, belanja, dan/atau pembiayaan desa sehingga Anggaran Pendapatan dan Belanja Desa Tahun Anggaran ${ta} perlu diubah`
        : `bahwa untuk melaksanakan ketentuan Pasal 73 Undang-Undang Nomor 6 Tahun 2014 tentang Desa, Kepala Desa menyusun Anggaran Pendapatan dan Belanja Desa yang dibahas bersama Badan Permusyawaratan Desa`,
      `bahwa berdasarkan pertimbangan sebagaimana dimaksud pada huruf a, perlu menetapkan Peraturan Desa tentang ${perubahan ? 'Perubahan ' : ''}Anggaran Pendapatan dan Belanja Desa Tahun Anggaran ${ta}`,
    ]
    : [
      `bahwa untuk melaksanakan Peraturan Desa ${d.desa.nama} tentang ${perubahan ? 'Perubahan ' : ''}Anggaran Pendapatan dan Belanja Desa Tahun Anggaran ${ta}, perlu menjabarkan anggaran tersebut`,
      `bahwa berdasarkan pertimbangan sebagaimana dimaksud pada huruf a, perlu menetapkan Peraturan Kepala Desa tentang Penjabaran ${perubahan ? 'Perubahan ' : ''}Anggaran Pendapatan dan Belanja Desa Tahun Anggaran ${ta}`,
    ];
  blok.push({ jenis: 'kv', pasangan: [['Menimbang', menimbang.map((x, i) => `${'ab'[i]}. ${x};`).join('\n')]] });
  const mengingat = [...dasar];
  if (jenis === 'PERKADES') mengingat.push(`Peraturan Desa ${d.desa.nama} Nomor ${pst.dasarHukum || '....'} tentang ${perubahan ? 'Perubahan ' : ''}Anggaran Pendapatan dan Belanja Desa Tahun Anggaran ${ta}`);
  blok.push({ jenis: 'kv', pasangan: [['Mengingat', mengingat.map((x, i) => `${i + 1}. ${x};`).join('\n')]] });
  if (jenis === 'PERDES') {
    blok.push(P('Dengan Kesepakatan Bersama'), P(`BADAN PERMUSYAWARATAN DESA ${desa}`), P('dan'), P(`KEPALA DESA ${desa}`));
  }
  blok.push(P('MEMUTUSKAN:'));
  blok.push({ jenis: 'kv', pasangan: [['Menetapkan', `${jenis === 'PERDES' ? 'PERATURAN DESA' : 'PERATURAN KEPALA DESA'} TENTANG ${tentang}.`]] });

  const nilaiKol = pp ? [U('Semula', 90), U('Menjadi', 90), U('Bertambah/(Berkurang)', 95)] : [U('Jumlah (Rp)', 110)];
  const sel = (uraian: string, a: number, b?: number) => (pp ? [uraian, b ?? 0, a, a - (b ?? 0)] : [uraian, a]);
  if (jenis === 'PERDES') {
    blok.push(P('Pasal 1'));
    blok.push(para(`${perubahan ? 'Anggaran Pendapatan dan Belanja Desa Tahun Anggaran ' + ta + ' diubah' : 'Anggaran Pendapatan dan Belanja Desa Tahun Anggaran ' + ta} dengan rincian sebagai berikut:`));
    blok.push({ jenis: 'tabel', kolom: [T('Uraian', '*'), ...nilaiKol], baris: [
      { sel: sel('a. Pendapatan Desa', t.pendapatan, ts?.pendapatan) },
      { sel: sel('b. Belanja Desa', t.belanja, ts?.belanja) },
      { sel: sel('    Surplus/(Defisit)', t.pendapatan - t.belanja, ts ? ts.pendapatan - ts.belanja : undefined), tebal: true },
      { sel: sel('c. Pembiayaan Desa: Penerimaan', t.pembiayaan1, ts?.pembiayaan1) },
      { sel: sel('    Pembiayaan Desa: Pengeluaran', t.pembiayaan2, ts?.pembiayaan2) },
      { sel: sel('    Pembiayaan Netto', t.pembiayaan1 - t.pembiayaan2, ts ? ts.pembiayaan1 - ts.pembiayaan2 : undefined), tebal: true },
    ] });
    let pasal = 2;
    const rinci = (judul: string, kel: SnapshotRincian['kelompok']) => {
      const now = ringkasKelompok(d, pst.rincian, kel);
      const lama = pp ? new Map(ringkasKelompok(d, pp.semula.rincian, kel).map((x) => [x.key, x.nilai])) : null;
      if (!now.length && !lama?.size) return;
      blok.push(P(`Pasal ${pasal++}`));
      blok.push(para(judul));
      blok.push({ jenis: 'tabel', kolom: [T('Uraian', '*'), ...nilaiKol], baris: now.map((x, i) => ({ sel: sel(`${String.fromCharCode(97 + i)}. ${x.nama}`, x.nilai, lama?.get(x.key) ?? 0) })) });
    };
    rinci('Pendapatan Desa sebagaimana dimaksud dalam Pasal 1 huruf a terdiri atas:', 'PENDAPATAN');
    rinci('Belanja Desa sebagaimana dimaksud dalam Pasal 1 huruf b terdiri atas:', 'BELANJA');
    rinci('Penerimaan Pembiayaan sebagaimana dimaksud dalam Pasal 1 huruf c terdiri atas:', 'PEMBIAYAAN1');
    rinci('Pengeluaran Pembiayaan sebagaimana dimaksud dalam Pasal 1 huruf c terdiri atas:', 'PEMBIAYAAN2');
    blok.push(P(`Pasal ${pasal++}`));
    blok.push(para(`Uraian lebih lanjut ${perubahan ? 'Perubahan ' : ''}Anggaran Pendapatan dan Belanja Desa sebagaimana dimaksud dalam Pasal 1 tercantum dalam Lampiran yang merupakan bagian tidak terpisahkan dari Peraturan Desa ini.`));
    blok.push(P(`Pasal ${pasal++}`));
    blok.push(para('Peraturan Desa ini mulai berlaku pada tanggal diundangkan. Agar setiap orang mengetahuinya, memerintahkan pengundangan Peraturan Desa ini dengan penempatannya dalam Lembaran Desa.'));
  } else {
    blok.push(P('Pasal 1'));
    blok.push(para(`Penjabaran ${perubahan ? 'Perubahan ' : ''}Anggaran Pendapatan dan Belanja Desa Tahun Anggaran ${ta} ${wilayah} tercantum dalam Lampiran yang merupakan bagian tidak terpisahkan dari Peraturan Kepala Desa ini, dengan jumlah pendapatan ${angka(t.pendapatan)}, belanja ${angka(t.belanja)}, penerimaan pembiayaan ${angka(t.pembiayaan1)}, dan pengeluaran pembiayaan ${angka(t.pembiayaan2)}.`));
    blok.push(P('Pasal 2'));
    blok.push(para('Peraturan Kepala Desa ini mulai berlaku pada tanggal diundangkan. Agar setiap orang mengetahuinya, memerintahkan pengundangan Peraturan Kepala Desa ini dengan penempatannya dalam Berita Desa.'));
  }
  blok.push({ jenis: 'ttd', tempatTgl: `Ditetapkan di ${d.desa.nama} pada tanggal ${tgl ? tglPanjang(tgl) : '.......................'}`, kolom: [{ jabatan: `Kepala Desa ${d.desa.nama}`, nama: d.profil.namaKades }] });
  blok.push({ jenis: 'ttd', tempatTgl: `Diundangkan di ${d.desa.nama} pada tanggal ${tgl ? tglPanjang(tgl) : '.......................'}`, kolom: [{ jabatan: `Sekretaris Desa ${d.desa.nama}`, nama: d.profil.namaSekdes }] });
  blok.push({ jenis: 'teks', teks: `${jenis === 'PERDES' ? 'LEMBARAN DESA' : 'BERITA DESA'} ${desa} TAHUN ${ta} NOMOR ....`, tebal: true });
  // Lampiran
  blok.push({ jenis: 'halaman' });
  blok.push({ jenis: 'teks', teks: `LAMPIRAN ${jenis === 'PERDES' ? 'PERATURAN DESA' : 'PERATURAN KEPALA DESA'} ${desa} NOMOR ${no} TAHUN ${ta}`, tebal: true, ukuran: 8 });
  const detail = jenis === 'PERKADES';
  blok.push(pp
    ? { jenis: 'tabel', kolom: [T('Kode', 55), T('Uraian', '*'), U('Semula', 85), U('Menjadi', 85), U('Bertambah/(Berkurang)', 90)], baris: strukturPerubahan(d, pp.semula, pp.menjadi, detail) }
    : { jenis: 'tabel', kolom: [T('Kode', 55), T('Uraian', '*'), U('Anggaran (Rp)', 100)], baris: strukturApbdes(d, pst.rincian, null, detail) });
  blok.push(ttdKades(d));
  return lap(d, kode, [`${jenis === 'PERDES' ? 'Peraturan Desa' : 'Peraturan Kepala Desa'} ${d.desa.nama}`, tentang.charAt(0) + tentang.slice(1).toLowerCase()], blok);
}

// -------------------- Laporan Kekayaan Milik Desa --------------------
function barisNeraca(akhir: Neraca, awal: Neraca): BarisLap[] {
  const r = (kode: string, uraian: string, a: number, b: number, opsi: Partial<BarisLap> = {}): BarisLap => ({ sel: [kode, uraian, a, b], ...opsi });
  const lancarA = akhir.kasBank + akhir.kasTunai + akhir.panjar + akhir.piutang + akhir.persediaan;
  const lancarB = awal.kasBank + awal.kasTunai + awal.panjar + awal.piutang + awal.persediaan;
  return [
    { sel: ['1', 'ASET'], tebal: true },
    { sel: ['1.1', 'Aset Lancar'], tebal: true, indent: 1 },
    r('1.1.1.01', 'Kas di Bank', akhir.kasBank, awal.kasBank, { indent: 2 }),
    r('1.1.1.02', 'Kas Tunai', akhir.kasTunai, awal.kasTunai, { indent: 2 }),
    r('1.1.3.01', 'Uang Muka/Panjar Kegiatan', akhir.panjar, awal.panjar, { indent: 2 }),
    r('1.1.2', 'Piutang', akhir.piutang, awal.piutang, { indent: 2 }),
    r('1.1.4', 'Persediaan', akhir.persediaan, awal.persediaan, { indent: 2 }),
    r('', 'Jumlah Aset Lancar', lancarA, lancarB, { tebal: true, indent: 1 }),
    r('1.2', 'Investasi Permanen (Penyertaan Modal Desa)', akhir.investasi, awal.investasi, { indent: 1 }),
    r('1.3', 'Aset Tetap', akhir.asetTetap, awal.asetTetap, { indent: 1 }),
    r('1.4', 'Dana Cadangan', akhir.danaCadangan, awal.danaCadangan, { indent: 1 }),
    r('1.5', 'Aset Lainnya', akhir.asetLain, awal.asetLain, { indent: 1 }),
    r('', 'JUMLAH ASET', akhir.totalAset, awal.totalAset, { tebal: true, latar: true }),
    { sel: ['2', 'KEWAJIBAN'], tebal: true },
    r('2.1.1', 'Utang Pajak (Perhitungan Pihak Ketiga)', akhir.utangPajak, awal.utangPajak, { indent: 1 }),
    r('2.1.9', 'Utang Lainnya', akhir.utangLain, awal.utangLain, { indent: 1 }),
    r('', 'JUMLAH KEWAJIBAN', akhir.totalKewajiban, awal.totalKewajiban, { tebal: true, latar: true }),
    r('3', 'KEKAYAAN BERSIH', akhir.kekayaanBersih, awal.kekayaanBersih, { tebal: true }),
    r('', 'JUMLAH KEWAJIBAN DAN KEKAYAAN BERSIH', akhir.totalKewajiban + akhir.kekayaanBersih, awal.totalKewajiban + awal.kekayaanBersih, { tebal: true, latar: true }),
  ];
}

// -------------------- CaLK --------------------
function calk(d: DataLap): Laporan {
  const ta = d.ctx.ta;
  const pst = d.posting;
  if (!pst) throw new Error('APBDes belum diposting.');
  const n = d.calk ?? {};
  const real = realisasiPerKey(d.ledger);
  const rOf = (r: SnapshotRincian) => real.get(keyRinci(r.kdKeg, r.kdRek, r.sumberDana)) ?? 0;
  const per = (kel: SnapshotRincian['kelompok']) => {
    const rows = pst.rincian.filter((r) => r.kelompok === kel);
    return { a: sum(rows, (r) => r.nilai), r: sum(rows, rOf) };
  };
  const p = per('PENDAPATAN'), b = per('BELANJA'), p1 = per('PEMBIAYAAN1'), p2 = per('PEMBIAYAAN2');
  const kal = (nama: string, x: { a: number; r: number }) => `Realisasi ${nama} sebesar ${angka(x.r)} atau ${pct(x.r, x.a)} dari anggaran ${angka(x.a)}.`;
  const akhir = hitungNeraca(d.ledger, d.saldoAwal);
  const awal = neracaAwal(d.saldoAwal);
  const sk = surplusKekayaan(d.ledger);
  const H = (teks: string): Blok => ({ jenis: 'teks', teks, tebal: true });
  const para = (teks: string): Blok => ({ jenis: 'teks', teks });
  const bidang = new Map<string, { a: number; r: number }>();
  for (const r of pst.rincian.filter((x) => x.kelompok === 'BELANJA')) {
    const k = (r.kdKeg ?? '').split('.')[0];
    const x = bidang.get(k) ?? { a: 0, r: 0 };
    x.a += r.nilai; x.r += rOf(r); bidang.set(k, x);
  }
  const sds = [...new Set(pst.rincian.map((r) => r.sumberDana))].sort();
  const blok: Blok[] = [
    H('BAB I PENDAHULUAN'),
    para(n.pendahuluan?.trim() || `Catatan atas Laporan Keuangan ini menjelaskan Laporan Realisasi Pelaksanaan APBDes dan Laporan Kekayaan Milik Desa ${d.desa.nama} Tahun Anggaran ${ta}, disusun berdasarkan Peraturan Menteri Dalam Negeri Nomor 20 Tahun 2018 tentang Pengelolaan Keuangan Desa. APBDes ditetapkan dengan Peraturan Desa Nomor ${d.profil.noPerdesApbdes || pst.dasarHukum}.`),
    H('BAB II KEBIJAKAN KEUANGAN DESA'),
    para(n.ekonomi?.trim() || `Kebijakan keuangan desa Tahun ${ta} berpedoman pada RKP Desa Tahun ${ta}. Posting anggaran terakhir: ${pst.jenis.toLowerCase()} nomor ${pst.no} (${pst.dasarHukum}).`),
    H('BAB III IKHTISAR PENCAPAIAN KINERJA KEUANGAN'),
    { jenis: 'tabel', kolom: [T('Uraian', '*'), U('Anggaran', 95), U('Realisasi', 95), T('%', 50, 'kanan')], baris: [
      { sel: ['Pendapatan', p.a, p.r, pct(p.r, p.a)] },
      { sel: ['Belanja', b.a, b.r, pct(b.r, b.a)] },
      { sel: ['Surplus/(Defisit)', p.a - b.a, p.r - b.r, ''], tebal: true },
      { sel: ['Penerimaan Pembiayaan', p1.a, p1.r, pct(p1.r, p1.a)] },
      { sel: ['Pengeluaran Pembiayaan', p2.a, p2.r, pct(p2.r, p2.a)] },
      { sel: ['SiLPA Tahun Berjalan', p.a - b.a + p1.a - p2.a, p.r - b.r + p1.r - p2.r, ''], tebal: true, latar: true },
    ] },
    para(`${kal('pendapatan', p)} ${kal('belanja', b)}`),
    { jenis: 'tabel', judul: 'Realisasi Belanja per Bidang', kolom: [T('Bidang', '*'), U('Anggaran', 95), U('Realisasi', 95), T('%', 50, 'kanan')],
      baris: [...bidang.keys()].sort(cmpKode).map((k) => ({ sel: [`${k}. ${d.kegMap.get(k) ?? ''}`, bidang.get(k)!.a, bidang.get(k)!.r, pct(bidang.get(k)!.r, bidang.get(k)!.a)] })) },
    { jenis: 'tabel', judul: 'Realisasi Pendapatan dan Belanja per Sumber Dana', kolom: [T('Sumber Dana', '*'), U('Pendapatan', 90), U('Belanja', 90), T('% Serapan', 60, 'kanan')],
      baris: sds.map((sd) => {
        const rs = pst.rincian.filter((r) => r.sumberDana === sd);
        const pen = sum(rs.filter((r) => r.kelompok === 'PENDAPATAN' || r.kelompok === 'PEMBIAYAAN1'), rOf);
        const bel = rs.filter((r) => r.kelompok === 'BELANJA' || r.kelompok === 'PEMBIAYAAN2');
        return { sel: [sd, pen, sum(bel, rOf), pct(sum(bel, rOf), sum(bel, (r) => r.nilai))] };
      }) },
    H('BAB IV KEBIJAKAN AKUNTANSI'),
    para(n.kebijakan?.trim() || 'Pencatatan menggunakan basis kas untuk pendapatan, belanja, dan pembiayaan. Belanja modal dicatat sebagai penambah aset tetap pada Laporan Kekayaan Milik Desa sebesar nilai realisasi. Pajak yang dipungut dan belum disetor dicatat sebagai utang pajak. Panjar yang belum dipertanggungjawabkan dicatat sebagai uang muka.'),
    H('BAB V PENJELASAN POS-POS LAPORAN KEUANGAN'),
    para(`Saldo kas per 31 Desember ${ta} sebesar ${angka(akhir.kasBank + akhir.kasTunai)}, terdiri atas kas di bank ${angka(akhir.kasBank)} dan kas tunai ${angka(akhir.kasTunai)}. Utang pajak yang belum disetor ${angka(akhir.utangPajak)}; panjar yang belum dipertanggungjawabkan ${angka(akhir.panjar)}.`),
    para(`Kekayaan bersih desa berubah dari ${angka(awal.kekayaanBersih)} menjadi ${angka(akhir.kekayaanBersih)}, terutama karena realisasi pendapatan ${angka(sk.pendapatan)}, belanja ${angka(sk.belanja)} (di antaranya belanja modal ${angka(sk.belanjaModal)} yang menambah aset tetap).`),
    { jenis: 'tabel', judul: 'Ringkasan Laporan Kekayaan Milik Desa', kolom: [T('Kode', 50), T('Uraian', '*'), U(`31 Des ${ta}`, 90), U(`1 Jan ${ta}`, 90)], baris: barisNeraca(akhir, awal) },
  ];
  if (n.penjelasan?.trim()) blok.push(para(n.penjelasan.trim()));
  blok.push(H('BAB VI PENUTUP'));
  blok.push(para(n.penutup?.trim() || `Demikian Catatan atas Laporan Keuangan ${d.desa.nama} Tahun Anggaran ${ta} ini disusun sebagai bagian dari laporan pertanggungjawaban realisasi pelaksanaan APBDes.`));
  blok.push(ttdKades(d));
  return lap(d, 'calk', ['CATATAN ATAS LAPORAN KEUANGAN', `Tahun Anggaran ${ta}`], blok);
}

// ==================== GENERATOR ====================
export function buatLaporan(kode: string, d: DataLap, p: ParamLap = {}): Laporan {
  const ta = d.ctx.ta;
  const bulan = p.bulan ?? 12;
  const posting = d.posting;
  const butuhPosting = () => { if (!posting) throw new Error('APBDes belum diposting.'); return posting; };

  switch (kode) {
    case 'rpjm': {
      const v = d.rpjmVisi;
      const rows = [...d.rpjm].sort((a, b) => (a.kdKeg ?? a.kdRek ?? '').localeCompare(b.kdKeg ?? b.kdRek ?? ''));
      return lap(d, kode, ['RENCANA PEMBANGUNAN JANGKA MENENGAH DESA', `Periode ${v?.periodeAwal ?? ''} - ${v?.periodeAkhir ?? ''}`], [
        { jenis: 'kv', pasangan: [['Visi', v?.visi ?? '-'], ['Misi', v?.misi ?? '-']] },
        { jenis: 'tabel', kolom: [T('Kode', 50), T('Kegiatan/Pembiayaan', '*'), T('Lokasi', 70), T('Volume', 60), T('Tahun Pelaksanaan', 90), U('Biaya/Tahun', 80), T('Sumber', 45)],
          baris: rows.map((r) => ({ sel: [r.kdKeg ?? r.kdRek ?? '', r.uraian, r.lokasi ?? '', r.volume ?? '', (r.tahun ?? []).join(', '), r.biaya, r.sumberDana ?? ''] })) },
        ttdKades(d),
      ], { orientasi: 'landscape' });
    }
    case 'rkp': {
      const rows = [...d.rkp].sort((a, b) => (a.kdKeg ?? a.kdRek ?? '').localeCompare(b.kdKeg ?? b.kdRek ?? ''));
      return lap(d, kode, ['RENCANA KERJA PEMERINTAH DESA', `Tahun ${ta}`], [
        { jenis: 'tabel', kolom: [T('Kode', 50), T('Kegiatan', '*'), T('Lokasi', 70), T('Volume', 55), T('Pola', 60), T('Pelaksana', 90), U('Pagu', 80), T('Sumber', 45)],
          baris: [...rows.map((r) => ({ sel: [r.kdKeg ?? r.kdRek ?? '', r.uraian, r.lokasi ?? '', r.volume ?? '', r.pola ?? '', r.pelaksana ?? '', r.biaya, r.sumberDana ?? ''] })),
            { sel: ['', 'JUMLAH', '', '', '', '', sum(rows, (r) => r.biaya), ''], tebal: true, latar: true }] },
        ttdKades(d),
      ], { orientasi: 'landscape' });
    }
    case 'apbdes':
    case 'penjabaran': {
      // Belum diposting → cetak rancangan dengan watermark DRAFT.
      const snap = posting?.rincian ?? d.rincian;
      const judul = kode === 'apbdes' ? 'ANGGARAN PENDAPATAN DAN BELANJA DESA' : 'PENJABARAN ANGGARAN PENDAPATAN DAN BELANJA DESA';
      const dasar = kode === 'apbdes' ? `Lampiran Peraturan Desa ${d.profil.noPerdesApbdes ?? '....'}` : `Lampiran Peraturan Kepala Desa ${d.profil.noPerkadesPenjabaran ?? '....'}`;
      return lap(d, kode, [judul, `Tahun Anggaran ${ta}`], [
        { jenis: 'teks', teks: posting ? `${dasar} — Posting ${posting.jenis.toLowerCase()} no. ${posting.no} (${posting.dasarHukum})` : 'RANCANGAN (belum diposting)', miring: true, rata: 'tengah', ukuran: 8 },
        { jenis: 'tabel', kolom: [T('Kode', 55), T('Uraian', '*'), U('Anggaran (Rp)', 100)], baris: strukturApbdes(d, snap, null, kode === 'penjabaran') },
        ttdKades(d),
      ], { draft: !posting });
    }
    case 'rab':
    case 'dpa': {
      const snap = kode === 'dpa' ? butuhPosting().rincian : d.rincian;
      const kegs = [...d.kegiatan].filter((k) => !p.kdKeg || k.kdKeg === p.kdKeg).sort((a, b) => cmpKode(a.kdKeg, b.kdKeg));
      const blok: Blok[] = [];
      kegs.forEach((k, i) => {
        if (i) blok.push({ jenis: 'halaman' });
        const rs = snap.filter((r) => r.kdKeg === k.kdKeg).sort((a, b) => cmpKode(a.kdRek, b.kdRek));
        blok.push({ jenis: 'kv', pasangan: [['Bidang', `${k.kdKeg.split('.')[0]} ${d.kegMap.get(k.kdKeg.split('.')[0]) ?? ''}`], ['Sub Bidang', `${k.kdKeg.split('.').slice(0, 2).join('.')} ${d.kegMap.get(k.kdKeg.split('.').slice(0, 2).join('.')) ?? ''}`], ['Kegiatan', `${k.kdKeg} ${k.nama}`], ['Pelaksana', k.pelaksana ?? '-'], ['Lokasi', k.lokasi ?? '-'], ['Keluaran', k.keluaran ?? '-']] });
        if (kode === 'rab') {
          const full = d.rincian.filter((r) => r.kdKeg === k.kdKeg).sort((a, b) => cmpKode(a.kdRek, b.kdRek));
          const baris: BarisLap[] = [];
          for (const r of full) {
            baris.push({ sel: [r.kdRek, `${d.akunMap.get(r.kdRek) ?? ''} (${r.sumberDana})`, '', '', '', r.nilai], tebal: true });
            for (const x of r.rab) baris.push({ sel: ['', x.uraian, x.volume, x.satuan, x.harga, Math.round(x.volume * x.harga)], indent: 1 });
          }
          baris.push({ sel: ['', 'JUMLAH', '', '', '', sum(full, (r) => r.nilai)], tebal: true, latar: true });
          blok.push({ jenis: 'tabel', kolom: [T('Kode Rek', 55), T('Uraian', '*'), U('Volume', 45), T('Satuan', 45), U('Harga Satuan', 75), U('Jumlah', 85)], baris });
        } else {
          const tw = (r: SnapshotRincian, q: number) => sum(r.rak.slice(q * 3, q * 3 + 3), (x) => x);
          blok.push({ jenis: 'tabel', kolom: [T('Kode Rek', 55), T('Uraian', '*'), T('Sumber', 40), U('Anggaran', 80), U('Tw I', 70), U('Tw II', 70), U('Tw III', 70), U('Tw IV', 70)],
            baris: [...rs.map((r) => ({ sel: [r.kdRek, d.akunMap.get(r.kdRek) ?? '', r.sumberDana, r.nilai, tw(r, 0), tw(r, 1), tw(r, 2), tw(r, 3)] })),
              { sel: ['', 'JUMLAH', '', sum(rs, (r) => r.nilai), ...[0, 1, 2, 3].map((q) => sum(rs, (r) => tw(r, q)))], tebal: true, latar: true }] });
        }
        blok.push({ jenis: 'ttd', tempatTgl: `${d.desa.nama}, ....................... ${ta}`, kolom: [{ atas: 'Disetujui,', jabatan: 'Kepala Desa', nama: d.profil.namaKades }, { atas: 'Diverifikasi,', jabatan: 'Sekretaris Desa', nama: d.profil.namaSekdes }, { jabatan: pelaksanaKeg(d, k.kdKeg).ttd, nama: pelaksanaKeg(d, k.kdKeg).nama }] });
      });
      if (!kegs.length) blok.push({ jenis: 'teks', teks: 'Tidak ada kegiatan.' });
      return lap(d, kode, [kode === 'rab' ? 'RENCANA ANGGARAN BIAYA' : 'DOKUMEN PELAKSANAAN ANGGARAN', `Tahun Anggaran ${ta}`], blok, { orientasi: kode === 'dpa' ? 'landscape' : 'portrait', draft: kode === 'rab' && !posting });
    }
    case 'rak': {
      const snap = posting?.rincian ?? d.rincian;
      const rs = [...snap].sort((a, b) => a.kelompok.localeCompare(b.kelompok) || cmpKode(a.kdKeg ?? '0', b.kdKeg ?? '0') || cmpKode(a.kdRek, b.kdRek));
      const bln = (r: SnapshotRincian, q: number) => sum(r.rak.slice(q * 3, q * 3 + 3), (x) => x);
      return lap(d, kode, ['RENCANA ANGGARAN KAS DESA', `Tahun Anggaran ${ta}`], [
        { jenis: 'tabel', kolom: [T('Kegiatan', 45), T('Kode Rek', 55), T('Uraian', '*'), T('SD', 30), U('Anggaran', 75), U('Tw I', 65), U('Tw II', 65), U('Tw III', 65), U('Tw IV', 65)],
          baris: rs.map((r) => ({ sel: [r.kdKeg ?? '', r.kdRek, d.akunMap.get(r.kdRek) ?? '', r.sumberDana, r.nilai, bln(r, 0), bln(r, 1), bln(r, 2), bln(r, 3)] })) },
        ttdKades(d, [{ jabatan: 'Kaur Keuangan', nama: d.profil.namaKaurKeu }]),
      ], { orientasi: 'landscape', draft: !posting });
    }
    case 'rakPerubahan': {
      // 2.0.9.1: RAK semula vs menjadi per bulan, dengan kolom dan baris jumlah kumulatif sejak Januari.
      const pp = pasanganPerubahan(d.postings);
      const KEL: [string, string][] = [['PENDAPATAN', 'Pendapatan'], ['BELANJA', 'Belanja'], ['PEMBIAYAAN1', 'Penerimaan Pembiayaan'], ['PEMBIAYAAN2', 'Pengeluaran Pembiayaan']];
      const pilih = (rs: SnapshotRincian[], kel: string) => rs.filter((x) => x.kelompok === kel && (!p.kdKeg || x.kdKeg === p.kdKeg));
      const perBulan = (rs: SnapshotRincian[]) => Array.from({ length: 12 }, (_, i) => sum(rs, (x) => x.rak?.[i] ?? 0));
      const blok: Blok[] = [{ jenis: 'kv', pasangan: [
        ['Semula', pp ? `Posting ${pp.semula.no} (${pp.semula.jenis}) ${tglPanjang(pp.semula.tgl)}` : '-'],
        ['Menjadi', pp ? `Posting ${pp.menjadi.no} (Perubahan) ${tglPanjang(pp.menjadi.tgl)}${pp.menjadi.dasarHukum ? ` — ${pp.menjadi.dasarHukum}` : ''}` : '-'],
        ...(p.kdKeg ? [['Kegiatan', `${p.kdKeg} ${d.kegMap.get(p.kdKeg) ?? ''}`] as [string, string]] : []),
      ] }];
      if (!pp) blok.push({ jenis: 'teks', teks: 'Belum ada posting APBDes Perubahan. Laporan ini tersedia setelah APBDes Perubahan diposting.', miring: true });
      else for (const [kel, label] of KEL) {
        const a = perBulan(pilih(pp.semula.rincian, kel));
        const b = perBulan(pilih(pp.menjadi.rincian, kel));
        if (!a.some(Boolean) && !b.some(Boolean)) continue;
        let ka = 0;
        let kb = 0;
        const baris: BarisLap[] = BULAN.map((nm, i) => { ka += a[i]; kb += b[i]; return { sel: [nm, a[i], b[i], b[i] - a[i], ka, kb, kb - ka] }; });
        baris.push({ sel: ['Jumlah kumulatif s.d. Desember', null, null, null, ka, kb, kb - ka], tebal: true, latar: true });
        blok.push({ jenis: 'tabel', judul: label, kolom: [T('Bulan', '*'), U('Semula', 75), U('Menjadi', 75), U('Bertambah/(Berkurang)', 80), U('Kumulatif Semula', 80), U('Kumulatif Menjadi', 80), U('Selisih Kumulatif', 80)], baris });
      }
      blok.push(ttdKades(d, [{ jabatan: 'Kaur Keuangan', nama: d.profil.namaKaurKeu }]));
      return lap(d, kode, ['RENCANA ANGGARAN KAS DESA PERUBAHAN', `Tahun Anggaran ${ta}`], blok, { orientasi: 'landscape', draft: !pp });
    }
    case 'cekRabRak': {
      // Selalu dari rancangan (rincian kerja), karena dipakai sebelum posting.
      const c = cekRabRak(d.rincian);
      const LBL: Record<string, string> = { PENDAPATAN: 'Pendapatan', BELANJA: 'Belanja', PEMBIAYAAN1: 'Penerimaan Pembiayaan', PEMBIAYAAN2: 'Pengeluaran Pembiayaan' };
      return lap(d, kode, ['CEK RENCANA ANGGARAN BIAYA (RAB) DAN RENCANA ANGGARAN KAS (RAK)', `Tahun Anggaran ${ta}`], [
        { jenis: 'kv', pasangan: [['Status', c.klop ? 'Klop — siap diposting' : `${c.total.jmlSelisih} dari ${c.total.jmlRincian} rincian belum klop`], ['Total RAB', rp(c.total.rab)], ['Total RAK', rp(c.total.rak)], ['Selisih', rp(c.total.selisih)]] },
        { jenis: 'tabel', kolom: [T('Kegiatan / Kelompok', '*'), U('RAB', 80), U('RAK', 80), U('Selisih', 80), T('Rincian selisih', 60, 'tengah')],
          baris: c.grup.map((g) => ({ sel: [g.kdKeg ? `${g.kdKeg} ${d.kegMap.get(g.kdKeg) ?? ''}` : LBL[g.kelompok], g.rab, g.rak, g.selisih, g.jmlSelisih || '-'] })) },
        ...(c.klop ? [] : [{ jenis: 'tabel' as const, kolom: [T('Kegiatan', 45), T('Kode Rek', 55), T('Uraian', '*'), T('SD', 30), U('RAB', 75), U('RAK', 75), U('Selisih', 75)],
          baris: c.baris.filter((b) => b.selisih).map((b) => ({ sel: [b.kdKeg ?? '', b.kdRek, d.akunMap.get(b.kdRek) ?? '', b.sumberDana, b.rab, b.rak, b.selisih] })) }]),
      ], { orientasi: 'landscape', draft: !c.klop });
    }
    case 'spp1': {
      const s = sppDok(d, p.sppId);
      const total = sum(s.rincian, (r) => r.nilai);
      const k = d.kegiatan.find((x) => x.kdKeg === s.kdKeg);
      const pel = pelaksanaKeg(d, s.kdKeg);
      const dasar = dasarHukumSpp(d, s.tgl);
      const ak = dasar.posting ? akumulasiSpp(d, s, dasar.posting.rincian) : [];
      const jml = (f: 'anggaran' | 'lalu' | 'ini' | 'sisa') => sum(ak, (x) => x[f]);
      return lap(d, kode, ['SURAT PERMINTAAN PEMBAYARAN (SPP)', `Nomor: ${s.noSpp}`], [
        { jenis: 'teks', teks: `Kepada Yth. Kepala Desa ${d.desa.nama} di tempat.` },
        { jenis: 'teks', teks: `Dengan memperhatikan ${dasar.teks}, bersama ini kami mengajukan permintaan pembayaran sebagai berikut:` },
        { jenis: 'kv', pasangan: [['Jenis SPP', s.jenis], ['Bidang', s.kdKeg ? `${s.kdKeg.split('.')[0]} ${d.kegMap.get(s.kdKeg.split('.')[0]) ?? ''}` : '-'], ['Kegiatan', namaKeg(d, s)], ['Waktu pelaksanaan', k?.waktu ?? '-'], ['Keperluan', s.uraian], ['Jumlah pembayaran', `Rp ${total.toLocaleString('id-ID')}`], ['Terbilang', terbilang(total)], ['Dibayar dari', s.kas === 'BANK' ? 'Rekening kas desa' : 'Kas tunai']] },
        ...(ak.length ? [{ jenis: 'kv' as const, pasangan: [['Pagu anggaran (rekening SPP ini)', `Rp ${jml('anggaran').toLocaleString('id-ID')}`], ['Akumulasi SPP s.d. sebelumnya', `Rp ${jml('lalu').toLocaleString('id-ID')}`], ['SPP ini', `Rp ${jml('ini').toLocaleString('id-ID')}`], ['Sisa dana', `Rp ${jml('sisa').toLocaleString('id-ID')}`]] as [string, string][] }] : []),
        { jenis: 'ttd', tempatTgl: `${d.desa.nama}, ${tglPanjang(s.tgl)}`, kolom: [{ atas: 'Telah diverifikasi,', jabatan: 'Sekretaris Desa', nama: d.profil.namaSekdes }, { atas: 'Setuju untuk dibayar,', jabatan: 'Kepala Desa', nama: d.profil.namaKades }, { jabatan: pel.ttd, nama: pel.nama }] },
      ], { draft: sppDraft(s), namaFile: `SPP1_${s.noSpp.replace(/\//g, '-')}` });
    }
    case 'spp2': {
      const s = sppDok(d, p.sppId);
      const snap = butuhPosting().rincian;
      const pel = pelaksanaKeg(d, s.kdKeg);
      const baris: BarisLap[] = akumulasiSpp(d, s, postingPada(d.postings, s.tgl)?.rincian ?? snap).map((a) =>
        ({ sel: [a.kdRek, `${d.akunMap.get(a.kdRek) ?? ''} (${a.sumberDana})`, a.anggaran, a.lalu, a.ini, a.sdIni, a.sisa] }));
      return lap(d, kode, ['PERNYATAAN TANGGUNG JAWAB BELANJA', `SPP Nomor ${s.noSpp}`], [
        { jenis: 'kv', pasangan: [['Kegiatan', namaKeg(d, s)], ['Pelaksana Kegiatan', [pel.nama, pel.jabatan].filter(Boolean).join(' — ') || '-'], ['Jenis SPP', s.jenis], ['Tanggal', tglPanjang(s.tgl)]] },
        { jenis: 'tabel', kolom: [T('Kode', 50), T('Uraian', '*'), U('Anggaran', 75), U('SPP lalu', 70), U('SPP ini', 70), U('Jumlah s.d. ini', 75), U('Sisa Dana', 70)], baris: [...baris, { sel: ['', 'JUMLAH', sum(baris, (b) => Number(b.sel[2])), sum(baris, (b) => Number(b.sel[3])), sum(baris, (b) => Number(b.sel[4])), sum(baris, (b) => Number(b.sel[5])), sum(baris, (b) => Number(b.sel[6]))], tebal: true, latar: true }] },
        { jenis: 'teks', teks: 'Bertanggung jawab penuh atas kebenaran pengeluaran di atas dan sanggup mengembalikan apabila terdapat kelebihan pembayaran.', ukuran: 8, miring: true },
        { jenis: 'ttd', tempatTgl: `${d.desa.nama}, ${tglPanjang(s.tgl)}`, kolom: [{ jabatan: pel.ttd, nama: pel.nama }] },
      ], { orientasi: 'landscape', draft: sppDraft(s), namaFile: `SPP2_${s.noSpp.replace(/\//g, '-')}` });
    }
    case 'sptb': {
      const s = sppDok(d, p.sppId);
      const bukti = s.jenis === 'PANJAR' ? s.spj?.bukti ?? [] : s.bukti;
      return lap(d, kode, ['SURAT PERNYATAAN TANGGUNG JAWAB BELANJA (SPTB)', `SPP Nomor ${s.noSpp}`], [
        { jenis: 'kv', pasangan: [['Kegiatan', namaKeg(d, s)]] },
        { jenis: 'tabel', kolom: [T('No', 25, 'tengah'), T('No. Bukti', 70), T('Tanggal', 55), T('Penerima', 110), T('Uraian', '*'), T('Rekening', 55), U('Nilai', 75), U('Pajak', 65)],
          baris: [...bukti.map((b, i) => ({ sel: [i + 1, b.noBukti, tglID(b.tgl), b.penerima, b.uraian, b.kdRek, b.nilai, sum(b.pajak ?? [], (x) => x.nilai)] })),
            { sel: ['', '', '', '', 'JUMLAH', '', sum(bukti, (b) => b.nilai), sum(bukti, (b) => sum(b.pajak ?? [], (x) => x.nilai))], tebal: true, latar: true }] },
        { jenis: 'teks', teks: 'Bukti-bukti pengeluaran di atas disimpan oleh Kaur Keuangan untuk keperluan pemeriksaan.', ukuran: 8, miring: true },
        { jenis: 'ttd', tempatTgl: `${d.desa.nama}, ${tglPanjang(s.spj?.tgl ?? s.tgl)}`, kolom: [{ jabatan: pelaksanaKeg(d, s.kdKeg).ttd, nama: pelaksanaKeg(d, s.kdKeg).nama }] },
      ], { orientasi: 'landscape', draft: sppDraft(s), namaFile: `SPTB_${s.noSpp.replace(/\//g, '-')}` });
    }
    case 'daftarNominatif': {
      const s = sppDok(d, p.sppId);
      const bukti = s.jenis === 'PANJAR' ? s.spj?.bukti ?? [] : s.bukti;
      const pph = (b: BuktiPengeluaran) => sum(b.pajak ?? [], (x) => x.nilai);
      const blok: Blok[] = [{ jenis: 'kv', pasangan: [['Nomor SPP', s.noSpp], ['Kegiatan', namaKeg(d, s)], ['Uraian', s.uraian]] }];
      const rek = [...new Set(bukti.map((b) => `${b.kdRek}|${b.sumberDana}`))].sort();
      for (const k of rek) {
        const [kdRek, sd] = k.split('|');
        const rs = bukti.filter((b) => b.kdRek === kdRek && b.sumberDana === sd);
        blok.push({ jenis: 'tabel', judul: `${kdRek} ${d.akunMap.get(kdRek) ?? ''} (${sd})`,
          kolom: [T('No', 22, 'tengah'), T('Nama', '*'), T('Jabatan/Uraian', 110), T('NPWP/NIK', 85), T('Bank / No. Rekening', 100), U('Bruto', 70), U('Potongan', 60), U('Neto', 70), T('Tanda Tangan', 70)],
          baris: [
            ...rs.map((b, i) => ({ sel: [i + 1, b.penerima, b.alamat ?? b.uraian, b.npwp ?? '', [b.bank, b.noRekening].filter(Boolean).join(' '), b.nilai, pph(b), b.nilai - pph(b), `${i + 1}. ........`] })),
            { sel: ['', 'JUMLAH', '', '', '', sum(rs, (b) => b.nilai), sum(rs, pph), sum(rs, (b) => b.nilai - pph(b)), ''], tebal: true, latar: true },
          ] });
      }
      blok.push({ jenis: 'kv', pasangan: [['Jumlah bruto', `Rp ${sum(bukti, (b) => b.nilai).toLocaleString('id-ID')} (${terbilang(sum(bukti, (b) => b.nilai))})`]] });
      blok.push({ jenis: 'ttd', tempatTgl: `${d.desa.nama}, ${tglPanjang(s.tgl)}`, kolom: [{ atas: 'Mengetahui,', jabatan: 'Kepala Desa', nama: d.profil.namaKades }, { jabatan: 'Kaur Keuangan', nama: d.profil.namaKaurKeu }, { jabatan: pelaksanaKeg(d, s.kdKeg).ttd, nama: pelaksanaKeg(d, s.kdKeg).nama }] });
      return lap(d, kode, ['DAFTAR NOMINATIF PENERIMA PEMBAYARAN', `SPP Nomor ${s.noSpp}`], blok, { orientasi: 'landscape', draft: sppDraft(s), namaFile: `DN_${s.noSpp.replace(/\//g, '-')}` });
    }
    case 'kuitansi': {
      const daftar = p.sppIds?.length ? p.sppIds.map((id) => sppDok(d, id)).sort((a, b) => a.tgl.localeCompare(b.tgl) || nomorUrutSpp(a.noSpp) - nomorUrutSpp(b.noSpp)) : [sppDok(d, p.sppId)];
      const blok: Blok[] = [];
      daftar.forEach((s, si) => {
      const bukti = s.jenis === 'PANJAR' ? s.spj?.bukti ?? [] : s.bukti;
      if (si) blok.push({ jenis: 'halaman' });
      bukti.forEach((b, i) => {
        if (i) blok.push({ jenis: 'garis' });
        blok.push({ jenis: 'teks', teks: `KUITANSI  No. ${b.noBukti || '-'}`, tebal: true, rata: 'tengah', ukuran: 12 });
        blok.push({ jenis: 'kv', pasangan: [['Sudah terima dari', `Kaur Keuangan Desa ${d.desa.nama}`], ['Uang sebanyak', terbilang(b.nilai)], ['Untuk pembayaran', b.uraian], ['Kegiatan', namaKeg(d, s)], ['Kode rekening', `${b.kdRek} ${d.akunMap.get(b.kdRek) ?? ''}`], ['Jumlah', `Rp ${b.nilai.toLocaleString('id-ID')}`], ['Potongan pajak', (b.pajak ?? []).map((x) => `${PAJAK_LABEL[x.jenis]} Rp ${x.nilai.toLocaleString('id-ID')}`).join('; ') || '-']] });
        blok.push({ jenis: 'ttd', tempatTgl: `${d.desa.nama}, ${tglPanjang(b.tgl)}`, kolom: [{ atas: 'Lunas dibayar,', jabatan: 'Kaur Keuangan', nama: d.profil.namaKaurKeu }, { atas: 'Setuju dibayar,', jabatan: pelaksanaKeg(d, s.kdKeg).ttd, nama: pelaksanaKeg(d, s.kdKeg).nama }, { atas: 'Yang menerima,', jabatan: b.npwp ? `NPWP ${b.npwp}` : 'Penerima', nama: b.penerima }] });
      });
      if (!bukti.length) blok.push({ jenis: 'teks', teks: `SPP ${s.noSpp} belum memiliki bukti pengeluaran.` });
      });
      const satu = daftar.length === 1 ? daftar[0] : null;
      return lap(d, kode, ['KUITANSI PEMBAYARAN'], blok, {
        draft: daftar.some((s) => sppDraft(s)),
        namaFile: satu ? `Kuitansi_${satu.noSpp.replace(/\//g, '-')}` : `Kuitansi_${daftar.length}_SPP`,
      });
    }
    case 'registerSpp': {
      const rows = [...d.spp].sort((a, b) => a.noSpp.localeCompare(b.noSpp));
      return lap(d, kode, ['REGISTER SURAT PERMINTAAN PEMBAYARAN', `Tahun Anggaran ${ta}`], [
        { jenis: 'tabel', kolom: [T('No. SPP', 80), T('Tanggal', 55), T('Jenis', 55), T('Kegiatan', '*'), T('Uraian', '*'), U('Nilai', 80), T('Status', 65), T('Tgl Cair', 55)],
          baris: [...rows.map((s) => ({ sel: [s.noSpp, tglID(s.tgl), s.jenis, namaKeg(d, s), s.uraian, sum(s.rincian, (r) => r.nilai), s.status, tglID(s.pencairan?.tgl)] })),
            { sel: ['', '', '', '', 'JUMLAH', sum(rows.filter((s) => s.status !== 'DITOLAK'), (s) => sum(s.rincian, (r) => r.nilai)), '', ''], tebal: true, latar: true }] },
        ttdKaur(d),
      ], { orientasi: 'landscape' });
    }
    case 'registerKuitansi': {
      const rows = semuaBukti(d);
      return lap(d, kode, ['REGISTER KUITANSI', `Tahun Anggaran ${ta}`], [
        { jenis: 'tabel', kolom: [T('Tanggal', 50), T('No. Bukti', 60), T('No. SPP', 70), T('Penerima', 90), T('NPWP', 75), T('Bank/No. Rek', 85), T('Uraian', '*'), T('Rekening', 50), U('Nilai', 70)],
          baris: [...rows.map((b) => ({ sel: [tglID(b.tgl), b.noBukti, b.spp.noSpp, b.penerima, b.npwp ?? '', [b.bank, b.noRekening].filter(Boolean).join(' '), b.uraian, b.kdRek, b.nilai] })),
            { sel: ['', '', '', '', '', '', 'JUMLAH', '', sum(rows, (b) => b.nilai)], tebal: true, latar: true }] },
      ], { orientasi: 'landscape' });
    }
    case 'bku':
      return bukuKas(d, kode, 'BUKU KAS UMUM', (l) => !!l.kas && !l.jenis.startsWith('MUTASI'), (d.saldoAwal?.kasBank ?? 0) + (d.saldoAwal?.kasTunai ?? 0), bulan, undefined, undefined, { judul: 'Kode Rek', f: (l) => l.kdRek ?? '' });
    case 'bukuBank':
      return bukuKas(d, kode, 'BUKU PEMBANTU BANK', (l) => l.kas === 'BANK', d.saldoAwal?.kasBank ?? 0, bulan);
    case 'bukuTunai':
      return bukuKas(d, kode, 'BUKU PEMBANTU KAS TUNAI', (l) => l.kas === 'TUNAI', d.saldoAwal?.kasTunai ?? 0, bulan);
    case 'bukuPajak':
      return bukuKas(d, kode, 'BUKU PEMBANTU PAJAK', (l) => l.jenis === 'PUNGUT_PAJAK' || l.jenis === 'SETOR_PAJAK', d.saldoAwal?.utangPajak ?? 0, bulan, undefined, undefined, { judul: 'Jenis Pajak', f: (l) => (l.pajak ? PAJAK_LABEL[l.pajak] : '') });
    case 'bukuPanjar':
      return bukuKas(d, kode, 'BUKU PEMBANTU PANJAR', (l) => ['PANJAR', 'SPJ_PANJAR', 'KEMBALI_PANJAR'].includes(l.jenis), d.saldoAwal?.panjar ?? 0, bulan,
        (l) => (l.jenis === 'PANJAR' ? l.keluar : 0), (l) => (l.jenis === 'SPJ_PANJAR' ? l.keluar : l.jenis === 'KEMBALI_PANJAR' ? l.masuk : 0), { judul: 'Kegiatan', f: (l) => l.kdKeg ?? '' });
    case 'bukuKegiatan': {
      if (!p.kdKeg) throw new Error('Pilih kegiatan.');
      const r = bukuKas(d, kode, 'BUKU PEMBANTU KAS KEGIATAN', (l) => l.kdKeg === p.kdKeg && ['PANJAR', 'BELANJA', 'SPJ_PANJAR', 'KEMBALI_PANJAR'].includes(l.jenis), 0, 12,
        (l) => (l.jenis === 'PANJAR' || l.jenis === 'BELANJA' ? (l.keluar) : 0), (l) => (l.jenis === 'SPJ_PANJAR' || l.jenis === 'BELANJA' ? l.keluar : l.jenis === 'KEMBALI_PANJAR' ? l.masuk : 0), { judul: 'Kode Rek', f: (l) => l.kdRek ?? '' });
      r.judul.push(`Kegiatan ${p.kdKeg} ${d.kegMap.get(p.kdKeg) ?? ''}`);
      return r;
    }
    case 'rekapSiltap': {
      const rek = ['5.1.1.01', '5.1.1.02', '5.1.2.01', '5.1.2.02', '5.1.3.01', '5.1.3.02', '5.1.4.01', '5.1.4.02', '5.2.2.03'];
      const ang = butuhPosting().rincian;
      const real = realisasiPerKey(d.ledger, bulan);
      const baris = rek.filter((k) => ang.some((r) => r.kdRek === k)).map((k) => {
        const a = sum(ang.filter((r) => r.kdRek === k), (r) => r.nilai);
        const rr = sum(ang.filter((r) => r.kdRek === k), (r) => real.get(keyRinci(r.kdKeg, r.kdRek, r.sumberDana)) ?? 0);
        return { sel: [k, d.akunMap.get(k) ?? '', a, rr, a - rr, pct(rr, a)] };
      });
      return lap(d, kode, ['REKAPITULASI REALISASI PENGHASILAN TETAP DAN TUNJANGAN', `Januari s.d. ${nmBulan(bulan)} ${ta}`], [
        { jenis: 'tabel', kolom: [T('Kode', 55), T('Uraian', '*'), U('Anggaran', 85), U('Realisasi', 85), U('Sisa', 85), T('%', 45, 'kanan')], baris },
        ttdKaur(d),
      ]);
    }
    case 'jurnal': {
      const items = jurnalSemua(d, bulan);
      const baris: BarisLap[] = [];
      for (const j of items) j.baris.forEach((b, i) => baris.push({ sel: [i ? '' : tglID(j.tgl), i ? '' : j.no, i ? '' : j.uraian + (j.draft ? ' [DRAFT]' : ''), b.akun, (b.kredit ? '      ' : '') + (d.akunMap.get(b.akun) ?? ''), b.debet || null, b.kredit || null] }));
      baris.push({ sel: ['', '', 'JUMLAH', '', '', sum(items, (j) => sum(j.baris, (b) => b.debet)), sum(items, (j) => sum(j.baris, (b) => b.kredit))], tebal: true, latar: true });
      return lap(d, kode, ['JURNAL', `Januari s.d. ${nmBulan(bulan)} ${ta}`], [
        { jenis: 'tabel', kolom: [T('Tanggal', 50), T('No. Bukti', 70), T('Uraian', '*'), T('Akun', 50), T('Nama Akun', 150), U('Debet', 75), U('Kredit', 75)], baris },
      ], { orientasi: 'landscape', draft: items.some((j) => j.draft) });
    }
    case 'bukuBesar':
    case 'neracaSaldo': {
      const items = jurnalSemua(d, bulan);
      const sa = saldoAwalAkun(d);
      const akunList = [...new Set([...sa.keys(), ...items.flatMap((j) => j.baris.map((b) => b.akun))])].sort(cmpKode);
      const normalDebet = (a: string) => a.startsWith('1') || a.startsWith('5') || a.startsWith('6.2');
      if (kode === 'neracaSaldo') {
        const baris: BarisLap[] = akunList.map((a) => {
          const dd = sum(items.flatMap((j) => j.baris).filter((b) => b.akun === a), (b) => b.debet) + (normalDebet(a) ? sa.get(a) ?? 0 : 0);
          const kk = sum(items.flatMap((j) => j.baris).filter((b) => b.akun === a), (b) => b.kredit) + (!normalDebet(a) ? sa.get(a) ?? 0 : 0);
          const s = dd - kk;
          return { sel: [a, d.akunMap.get(a) ?? '', s > 0 ? s : null, s < 0 ? -s : null] };
        });
        const saldoEkuitas = sum([...sa.values()], (x) => x);
        if (saldoEkuitas) baris.push({ sel: ['3.1.1.01', d.akunMap.get('3.1.1.01') ?? 'Ekuitas Saldo Awal', null, saldoEkuitas] });
        baris.push({ sel: ['', 'JUMLAH', sum(baris, (b) => Number(b.sel[2] ?? 0)), sum(baris, (b) => Number(b.sel[3] ?? 0))], tebal: true, latar: true } as BarisLap);
        return lap(d, kode, ['NERACA SALDO', `Per ${tglPanjang(akhirBulan(ta, bulan))}`], [
          { jenis: 'tabel', kolom: [T('Kode Akun', 60), T('Nama Akun', '*'), U('Debet', 95), U('Kredit', 95)], baris },
        ], { draft: items.some((j) => j.draft) });
      }
      const pilih = p.akun ? [p.akun] : akunList;
      const blok: Blok[] = [];
      for (const a of pilih) {
        let saldo = sa.get(a) ?? 0;
        const nd = normalDebet(a);
        const baris: BarisLap[] = [{ sel: ['', '', 'Saldo awal', null, null, saldo], tebal: true }];
        for (const j of items) for (const b of j.baris.filter((x) => x.akun === a)) {
          saldo += nd ? b.debet - b.kredit : b.kredit - b.debet;
          baris.push({ sel: [tglID(j.tgl), j.no, j.uraian, b.debet || null, b.kredit || null, saldo] });
        }
        blok.push({ jenis: 'tabel', judul: `${a} ${d.akunMap.get(a) ?? ''}`, kolom: [T('Tanggal', 55), T('No. Bukti', 80), T('Uraian', '*'), U('Debet', 80), U('Kredit', 80), U('Saldo', 85)], baris });
      }
      return lap(d, kode, ['BUKU BESAR', `Januari s.d. ${nmBulan(bulan)} ${ta}`], blok, { orientasi: 'landscape', draft: items.some((j) => j.draft) });
    }
    case 'lra':
    case 'lpj': {
      const pst = butuhPosting();
      const sampai = kode === 'lpj' ? 12 : p.semester === 1 ? 6 : 12;
      const real = realisasiPerKey(d.ledger, sampai);
      const baris = strukturApbdes(d, pst.rincian, real, kode === 'lpj');
      const judul = kode === 'lpj' ? ['LAPORAN PERTANGGUNGJAWABAN REALISASI PELAKSANAAN APBDes', `Tahun Anggaran ${ta}`] : ['LAPORAN REALISASI PELAKSANAAN APBDes', sampai === 6 ? `Semester Pertama Tahun Anggaran ${ta}` : `Semester Akhir Tahun Anggaran ${ta}`];
      return lap(d, kode, judul, [
        { jenis: 'tabel', kolom: [T('Kode', 55), T('Uraian', '*'), U('Anggaran', 90), U('Realisasi', 90), U('Lebih/(Kurang)', 90)], baris },
        ttdKades(d),
      ], { orientasi: kode === 'lpj' ? 'portrait' : 'portrait' });
    }
    case 'lraBulanan': {
      // PP 16/2026 Pasal 124: laporan pelaksanaan APB Desa tiap bulan. Anggaran = posting yang berlaku pada akhir bulan itu.
      butuhPosting();
      const batas = akhirBulan(ta, bulan);
      const pst = postingPada(d.postings, batas);
      if (!pst) throw new Error(`Belum ada APBDes yang diposting sampai ${tglPanjang(batas)}.`);
      const kini = realisasiPerKey(d.ledger, bulan);
      const lalu = bulan > 1 ? realisasiPerKey(d.ledger, bulan - 1) : new Map<string, number>();
      // Realisasi pada rekening di luar posting bulan itu (mis. baru dianggarkan di perubahan) tetap ditampilkan, anggaran 0.
      const ada = new Set(pst.rincian.map((r) => keyRinci(r.kdKeg, r.kdRek, r.sumberDana)));
      const tambahan = new Map<string, SnapshotRincian>();
      for (const l of d.ledger) {
        if (!l.realisasi || !l.kdRek || l.bulan > bulan) continue;
        const k = keyRinci(l.kdKeg, l.kdRek, l.sumberDana ?? '');
        if (!ada.has(k)) tambahan.set(k, { id: k, kelompok: kelompokDariRek(l.kdRek), kdKeg: l.kdKeg, kdRek: l.kdRek, sumberDana: l.sumberDana ?? '', nilai: 0, rak: [] });
      }
      const rows = [...pst.rincian, ...tambahan.values()];
      const awalBln = strukturApbdes(d, rows, lalu, true);
      const baris = strukturApbdes(d, rows, kini, true).map((b, i): BarisLap => {
        if (b.sel.length < 4) return b;
        const [kd, nm, a, r] = b.sel as [string, string, number, number];
        const s = awalBln[i].sel[3] as number;
        return { ...b, sel: [kd, nm, a, s, r - s, r, r - a, pct(r, a)] };
      });
      const kas = saldoKas(d.ledger, d.saldoAwal, batas);
      const pajak = (d.saldoAwal?.utangPajak ?? 0) + sum(Object.values(saldoPajak(d.ledger.filter((l) => l.tgl <= batas))), (x) => x);
      const tutup = d.penutupan.some((x) => x.bulan === bulan);
      const rpt = (v: number) => `Rp ${v.toLocaleString('id-ID')}`;
      return lap(d, kode, ['LAPORAN PELAKSANAAN APBDes', `Bulan ${nmBulan(bulan)} Tahun Anggaran ${ta}`], [
        { jenis: 'tabel', kolom: [T('Kode', 50), T('Uraian', '*'), U('Anggaran', 75), U('Realisasi s.d. bulan lalu', 75), U('Realisasi bulan ini', 75), U('Realisasi s.d. bulan ini', 75), U('Lebih/(Kurang)', 75), T('%', 42, 'kanan')], baris },
        { jenis: 'kv', pasangan: [['Saldo kas di bank', rpt(kas.BANK)], ['Saldo kas tunai', rpt(kas.TUNAI)], ['Pajak belum disetor', rpt(pajak)], ['Penutupan kas', tutup ? `Kas ${nmBulan(bulan)} sudah ditutup` : `Kas ${nmBulan(bulan)} belum ditutup (angka masih dapat berubah)`]] },
        { jenis: 'teks', teks: 'Disampaikan kepada Bupati/Wali Kota melalui camat paling lambat tanggal 20 bulan berikutnya (PP 16/2026 Pasal 124). Susunan kolom mengikuti LRA; sesuaikan bila Kemendagri menetapkan format.', miring: true, ukuran: 8 },
        ttdKades(d),
      ], { orientasi: 'landscape', draft: !tutup, namaFile: `${kode}_${d.desa.kode}_${ta}_${String(bulan).padStart(2, '0')}` });
    }
    case 'lraSumberDana': {
      const pst = butuhPosting();
      const sampai = p.semester === 1 ? 6 : 12;
      const real = realisasiPerKey(d.ledger, sampai);
      const sds = [...new Set(pst.rincian.map((r) => r.sumberDana))].sort();
      const kel: [string, SnapshotRincian['kelompok']][] = [['Pendapatan', 'PENDAPATAN'], ['Belanja', 'BELANJA'], ['Penerimaan Pembiayaan', 'PEMBIAYAAN1'], ['Pengeluaran Pembiayaan', 'PEMBIAYAAN2']];
      const baris: BarisLap[] = [];
      for (const sd of sds) {
        baris.push({ sel: [sd, '', null, null, null, ''], tebal: true });
        for (const [lbl, k] of kel) {
          const rs = pst.rincian.filter((r) => r.sumberDana === sd && r.kelompok === k);
          if (!rs.length) continue;
          const a = sum(rs, (r) => r.nilai), rr = sum(rs, (r) => real.get(keyRinci(r.kdKeg, r.kdRek, r.sumberDana)) ?? 0);
          baris.push({ sel: ['', lbl, a, rr, rr - a, pct(rr, a)], indent: 1 });
        }
      }
      return lap(d, kode, ['LAPORAN REALISASI PER SUMBER DANA', `${sampai === 6 ? 'Semester I' : 'Sampai dengan Desember'} ${ta}`], [
        { jenis: 'tabel', kolom: [T('Sumber Dana', 60), T('Uraian', '*'), U('Anggaran', 90), U('Realisasi', 90), U('Lebih/(Kurang)', 90), T('%', 45, 'kanan')], baris },
        ttdKades(d),
      ]);
    }
    case 'perdesApbdes': return peraturan(d, kode, 'PERDES', false);
    case 'perkadesPenjabaran': return peraturan(d, kode, 'PERKADES', false);
    case 'perdesPerubahan': return peraturan(d, kode, 'PERDES', true);
    case 'perkadesPerubahan': return peraturan(d, kode, 'PERKADES', true);
    case 'apbdesPerubahan':
    case 'penjabaranPerubahan': {
      const pp = butuhPerubahan(d);
      const judul = kode === 'apbdesPerubahan' ? 'PERUBAHAN ANGGARAN PENDAPATAN DAN BELANJA DESA' : 'PENJABARAN PERUBAHAN ANGGARAN PENDAPATAN DAN BELANJA DESA';
      return lap(d, kode, [judul, `Tahun Anggaran ${ta}`], [
        { jenis: 'teks', teks: `Semula: posting ${pp.semula.jenis.toLowerCase()} no. ${pp.semula.no} (${pp.semula.dasarHukum}) — Menjadi: posting perubahan no. ${pp.menjadi.no} (${pp.menjadi.dasarHukum})`, miring: true, rata: 'tengah', ukuran: 8 },
        { jenis: 'tabel', kolom: [T('Kode', 55), T('Uraian', '*'), U('Semula', 85), U('Menjadi', 85), U('Bertambah/(Berkurang)', 90)], baris: strukturPerubahan(d, pp.semula, pp.menjadi, kode === 'penjabaranPerubahan') },
        ttdKades(d),
      ], { orientasi: kode === 'penjabaranPerubahan' ? 'landscape' : 'portrait' });
    }
    case 'neraca': {
      const akhir = hitungNeraca(d.ledger, d.saldoAwal, bulan);
      const awal = neracaAwal(d.saldoAwal);
      return lap(d, kode, ['LAPORAN KEKAYAAN MILIK DESA', `Per ${tglPanjang(akhirBulan(ta, bulan))}`], [
        { jenis: 'tabel', kolom: [T('Kode', 55), T('Uraian', '*'), U(`${tglID(akhirBulan(ta, bulan))}`, 100), U(`01/01/${ta}`, 100)], baris: barisNeraca(akhir, awal) },
        { jenis: 'teks', teks: 'Basis kas. Aset tetap = saldo awal + realisasi belanja modal; investasi dan dana cadangan dari realisasi pembiayaan.', miring: true, ukuran: 8 },
        ttdKades(d),
      ]);
    }
    case 'calk': return calk(d);
    case 'temuan': {
      const STATUS: Record<string, string> = { TERBUKA: 'Terbuka', DITANGGAPI: 'Ditanggapi', SELESAI: 'Selesai' };
      const rows = [...d.temuan].sort((a, b) => a.tgl.localeCompare(b.tgl) || a.no.localeCompare(b.no));
      const hitung = (st: string) => rows.filter((t) => t.status === st).length;
      return lap(d, kode, ['DAFTAR TEMUAN PEMERIKSAAN DAN TINDAK LANJUT', `Tahun Anggaran ${ta}`], [
        { jenis: 'kv', pasangan: [['Jumlah temuan', `${rows.length} (terbuka ${hitung('TERBUKA')}, ditanggapi ${hitung('DITANGGAPI')}, selesai ${hitung('SELESAI')})`], ['Nilai temuan', `Rp ${sum(rows, (t) => t.nilai ?? 0).toLocaleString('id-ID')}`]] },
        { jenis: 'tabel', kolom: [T('No', 22, 'tengah'), T('No. Temuan / Tgl', 70), T('Objek', 95), T('Uraian Temuan', '*'), T('Rekomendasi', 110), U('Nilai', 60), T('Tindak Lanjut Desa', 130), T('Status', 55)],
          baris: rows.length ? rows.map((t, i) => ({ sel: [
            i + 1, `${t.no}\n${tglID(t.tgl)}`, t.refLabel ?? t.refJenis, `${t.uraian}\n(${t.kategori}, ${t.tingkat})`, t.rekomendasi ?? '', t.nilai ?? 0,
            t.tanggapan.filter((x) => !x.pemeriksa).map((x) => `${tglID(x.waktu.slice(0, 10))}: ${x.teks}`).join('\n') || '-',
            `${STATUS[t.status]}${t.ditutup ? `\n${tglID(t.ditutup.tgl)}` : ''}`,
          ] })) : [{ sel: ['', '', '', 'Tidak ada temuan.', '', '', '', ''] }] },
        { jenis: 'ttd', tempatTgl: `${d.desa.nama}, ${tglPanjang(hariIni())}`, kolom: [{ jabatan: 'Kepala Desa', nama: d.profil.namaKades }] },
      ], { orientasi: 'landscape' });
    }
    case 'paguIndikatif': {
      const rows = rkpPerSumberDana(d.rkp, d.pagu);
      const rinc = d.posting?.rincian ?? d.rincian;
      return lap(d, kode, ['PAGU INDIKATIF DESA', `Tahun Anggaran ${ta}`], [
        { jenis: 'tabel', kolom: [T('No', 25, 'tengah'), T('Sumber Dana', '*'), U('Pagu Indikatif', 95), U('Rencana RKP', 95), U('Pendapatan APBDes', 95), T('Keterangan', 110)],
          baris: [
            ...rows.map((r, i) => ({ sel: [i + 1, `${r.sumberDana} ${REF_SUMBER_DANA.find((x) => x.kode === r.sumberDana)?.nama ?? ''}`, r.pagu, r.rkp, sum(rinc.filter((x) => x.kelompok === 'PENDAPATAN' && x.sumberDana === r.sumberDana), (x) => x.nilai), d.pagu.find((p) => p.sumberDana === r.sumberDana)?.keterangan ?? ''] })),
            { sel: ['', 'JUMLAH', sum(rows, (r) => r.pagu), sum(rows, (r) => r.rkp), sum(rinc.filter((x) => x.kelompok === 'PENDAPATAN'), (x) => x.nilai), ''], tebal: true, latar: true },
          ] },
        ttdKades(d),
      ]);
    }
    case 'duRkp': {
      const ASAL: Record<string, string> = { MUSDUS: 'Musdus', MUSDES: 'Musdes', RPJM: 'RPJM Desa', LAINNYA: 'Lainnya' };
      const rows = [...d.usulan].sort((a, b) => (a.prioritas ?? 99) - (b.prioritas ?? 99) || (a.kdKeg ?? '').localeCompare(b.kdKeg ?? ''));
      return lap(d, kode, ['DAFTAR USULAN RENCANA KERJA PEMERINTAH DESA (DU-RKP DESA)', `Tahun ${ta}`], [
        { jenis: 'tabel', kolom: [T('No', 22, 'tengah'), T('Prioritas', 40, 'tengah'), T('Kegiatan', '*'), T('Lokasi', 70), T('Volume', 55), T('Sasaran', 70), U('Biaya', 80), T('Sumber', 40), T('Asal / Pengusul', 90), T('Status', 55)],
          baris: [
            ...rows.map((u, i) => ({ sel: [i + 1, u.prioritas ?? '', `${u.kdKeg ? u.kdKeg + ' ' : ''}${u.uraian}`, u.lokasi ?? '', u.volume ?? '', u.sasaran ?? '', u.biaya, u.sumberDana ?? '', `${ASAL[u.asal] ?? u.asal} / ${u.pengusul}`, u.status === 'DITERIMA' ? 'Masuk RKP' : u.status === 'DITOLAK' ? 'Ditolak' : 'Usulan'] })),
            { sel: ['', '', 'JUMLAH', '', '', '', sum(rows, (u) => u.biaya), '', '', ''], tebal: true, latar: true },
          ] },
        ttdKades(d),
      ], { orientasi: 'landscape' });
    }
    case 'pembiayaan': {
      const pst = butuhPosting();
      const real = realisasiPerKey(d.ledger);
      const rows = pst.rincian.filter((r) => r.kelompok === 'PEMBIAYAAN1' || r.kelompok === 'PEMBIAYAAN2').sort((a, b) => cmpKode(a.kdRek, b.kdRek));
      const r = (x: SnapshotRincian) => real.get(keyRinci(x.kdKeg, x.kdRek, x.sumberDana)) ?? 0;
      const kelBaris = (kel: SnapshotRincian['kelompok'], judul: string): BarisLap[] => {
        const rs = rows.filter((x) => x.kelompok === kel);
        return [
          { sel: [kel === 'PEMBIAYAAN1' ? '6.1' : '6.2', judul, null, null, null, ''], tebal: true },
          ...rs.map((x) => ({ sel: [x.kdRek, `${d.akunMap.get(x.kdRek) ?? ''} (${x.sumberDana})`, x.nilai, r(x), r(x) - x.nilai, pct(r(x), x.nilai)], indent: 1 })),
          { sel: ['', `Jumlah ${judul}`, sum(rs, (x) => x.nilai), sum(rs, r), sum(rs, r) - sum(rs, (x) => x.nilai), pct(sum(rs, r), sum(rs, (x) => x.nilai))], tebal: true },
        ];
      };
      const p1 = rows.filter((x) => x.kelompok === 'PEMBIAYAAN1'), p2 = rows.filter((x) => x.kelompok === 'PEMBIAYAAN2');
      const sp = saldoPembiayaan(d.ledger, d.saldoAwal);
      // Penyertaan modal per penerima (dari bukti SPP pembiayaan 6.2.2).
      const perPenerima = new Map<string, number>();
      for (const s of d.spp.filter((x) => x.jenis === 'PEMBIAYAAN' && x.status === 'SELESAI')) {
        for (const b of s.bukti.filter((b) => b.kdRek.startsWith('6.2.2'))) perPenerima.set(b.penerima, (perPenerima.get(b.penerima) ?? 0) + b.nilai);
      }
      const mut = (judul: string, m: { awal: number; tambah: number; kurang: number; akhir: number }, tambah: string, kurang: string): Blok => ({
        jenis: 'tabel', judul, kolom: [T('Uraian', '*'), U('Jumlah (Rp)', 110)],
        baris: [{ sel: [`Saldo awal 1 Januari ${ta}`, m.awal] }, { sel: [tambah, m.tambah] }, { sel: [kurang, -m.kurang] }, { sel: [`Saldo akhir ${tglID(akhirBulan(ta, 12))}`, m.akhir], tebal: true, latar: true }],
      });
      return lap(d, kode, ['LAPORAN REALISASI PEMBIAYAAN DESA', `Tahun Anggaran ${ta}`], [
        { jenis: 'tabel', kolom: [T('Kode', 55), T('Uraian', '*'), U('Anggaran', 90), U('Realisasi', 90), U('Lebih/(Kurang)', 90), T('%', 45, 'kanan')],
          baris: [
            ...kelBaris('PEMBIAYAAN1', 'Penerimaan Pembiayaan'),
            ...kelBaris('PEMBIAYAAN2', 'Pengeluaran Pembiayaan'),
            { sel: ['', 'PEMBIAYAAN NETTO', sum(p1, (x) => x.nilai) - sum(p2, (x) => x.nilai), sum(p1, r) - sum(p2, r), null, ''], tebal: true, latar: true },
          ] },
        mut('Mutasi Dana Cadangan', sp.cadangan, 'Pembentukan dana cadangan (6.2.1)', 'Pencairan dana cadangan (6.1.2)'),
        mut('Mutasi Penyertaan Modal Desa', sp.modal, 'Penyertaan modal tahun berjalan (6.2.2)', 'Hasil penjualan kekayaan desa yang dipisahkan (6.1.3)'),
        ...(perPenerima.size ? [{ jenis: 'tabel', judul: 'Penyertaan Modal per Penerima (BUM Desa / BUM Desa Bersama)', kolom: [T('Penerima', '*'), U('Nilai (Rp)', 110)],
          baris: [...perPenerima].map(([k, v]) => ({ sel: [k, v] })) } as Blok] : []),
        ttdKades(d),
      ]);
    }
    case 'realisasiAdd': {
      // PMK 82/2026: ADD masuk lewat jalur pusat (potongan DAU, diprioritaskan siltap), kabupaten, dan pusat (sanksi).
      const pst = butuhPosting();
      const rows = realisasiAddPerBulan(d.ledger);
      const paguDesa = d.konfig.paguAdd?.find((x) => x.desaId === d.desa.id) ?? null;
      const angAdd = sum(pst.rincian.filter((r) => r.kelompok === 'PENDAPATAN' && adalahAdd(r.kdRek)), (r) => r.nilai);
      const angSiltap = sum(pst.rincian.filter((r) => r.kelompok === 'BELANJA' && adalahSiltap(r.kdRek)), (r) => r.nilai);
      const jml = (f: (x: BarisAddBulan) => number) => sum(rows, f);
      const total = (x: BarisAddBulan) => x.terima.PUSAT_DAU + x.terima.KABUPATEN + x.terima.PUSAT_SANKSI;
      const baris: BarisLap[] = rows.map((x) => ({ sel: [BULAN[x.bulan - 1], x.terima.PUSAT_DAU, x.terima.KABUPATEN, x.terima.PUSAT_SANKSI, total(x), x.siltap, x.sisaPusatKumulatif] }));
      baris.push({ sel: ['Jumlah', jml((x) => x.terima.PUSAT_DAU), jml((x) => x.terima.KABUPATEN), jml((x) => x.terima.PUSAT_SANKSI), jml(total), jml((x) => x.siltap), rows.at(-1)!.sisaPusatKumulatif], tebal: true, latar: true });
      const warn = peringatanAdd({ rincian: pst.rincian, ledger: d.ledger, pagu: paguDesa });
      return lap(d, kode, ['REALISASI ALOKASI DANA DESA PER JALUR PENYALURAN', 'DAN PEMBAYARAN PENGHASILAN TETAP', `Tahun Anggaran ${ta}`], [
        { jenis: 'kv', pasangan: [
          ['Anggaran pendapatan ADD (APBDes)', rp(angAdd)],
          ['Pagu ADD menurut Perbup', paguDesa ? `${rp(paguDesa.pagu)}${d.konfig.perbupAdd ? ` (${d.konfig.perbupAdd})` : ''}` : 'belum diisi kabupaten'],
          ['Bagian pusat (potongan DAU) setahun', paguDesa?.paguPusat ? rp(paguDesa.paguPusat) : '-'],
          ['Anggaran Penghasilan Tetap', rp(angSiltap)],
        ] },
        { jenis: 'tabel', kolom: [T('Bulan', '*'), U('Pusat (potongan DAU)', 80), U('Kabupaten/kota', 80), U('Pusat (sanksi)', 75), U('Jumlah ADD', 80), U('Penghasilan Tetap', 80), U('Sisa ADD pusat kumulatif', 85)], baris },
        { jenis: 'teks', teks: 'Sisa ADD pusat kumulatif = ADD dari pusat (potongan DAU dan sanksi) dikurangi Penghasilan Tetap yang dibayar, sejak Januari. Nilai negatif berarti sebagian Penghasilan Tetap dibayar dari ADD kabupaten atau sumber lain. Dasar: PMK 82/2026 Pasal 5, 6 ayat (2), dan 20.', miring: true, ukuran: 8 },
        ...(warn.length ? [{ jenis: 'teks' as const, teks: 'Perlu perhatian:', tebal: true }, ...warn.map((w) => ({ jenis: 'teks' as const, teks: `• ${w}` }))] : []),
        ttdKaur(d),
      ], { orientasi: 'landscape' });
    }
    case 'kebutuhanSiltap': {
      // PMK 82/2026 Pasal 6 ayat (4) dan 21: kebutuhan Penghasilan Tetap jadi dasar pembagian potongan DAU per desa.
      const k = kebutuhanSiltap(d.perangkat);
      const daftar = [...d.perangkat].filter((x) => kategoriSiltap(x.jabatan)).sort((a, b) => (kategoriSiltap(a.jabatan) ?? '').localeCompare(kategoriSiltap(b.jabatan) ?? '') || a.nama.localeCompare(b.nama));
      return lap(d, kode, ['REKAPITULASI KEBUTUHAN PENGHASILAN TETAP', 'KEPALA DESA DAN PERANGKAT DESA', `Tahun Anggaran ${ta}`], [
        { jenis: 'tabel', kolom: [T('Kategori', '*'), T('Jumlah orang', 60, 'kanan'), U('Siltap per bulan', 90), U('Kebutuhan setahun', 95)],
          baris: [...k.baris.map((b) => ({ sel: [KATEGORI_SILTAP_LABEL[b.kategori], b.jumlah, b.bulan, b.tahun] })), { sel: ['Jumlah', k.jumlah, k.bulan, k.tahun], tebal: true, latar: true }] },
        { jenis: 'tabel', judul: 'Rincian aparatur', kolom: [T('No', 25, 'tengah'), T('Nama', '*'), T('Jabatan', 130), T('Kategori', 110), U('Siltap per bulan', 90)],
          baris: daftar.map((x, i) => ({ sel: [i + 1, x.nama, x.jabatan, KATEGORI_SILTAP_LABEL[kategoriSiltap(x.jabatan)!], x.siltap ?? 0] })) },
        ...(k.baris.some((b) => b.tanpaSiltap) ? [{ jenis: 'teks' as const, teks: `${sum(k.baris, (b) => b.tanpaSiltap)} aparatur belum diisi nilai siltapnya di Data Perangkat.`, miring: true }] : []),
        ttdKades(d, [{ jabatan: 'Sekretaris Desa', nama: d.profil.namaSekdes }]),
      ], { draft: k.baris.some((b) => b.tanpaSiltap) });
    }
    case 'ddTahap': {
      const pst = butuhPosting();
      const rows = realisasiDdPerTahap(d.ledger, d.penerimaan);
      const paguDd = sum(pst.rincian.filter((r) => r.sumberDana === 'DDS' && r.kdRek.startsWith('4.2.1')), (r) => r.nilai);
      const nmTahap = (t: number) => (t === 0 ? 'SiLPA Dana Desa tahun lalu' : `Tahap ${['I', 'II', 'III'][t - 1] ?? t}`);
      const tot = rows.at(-1);
      // Realisasi per kegiatan dibagi per tahap.
      const tahapKeys = rows.map((r) => r.tahap);
      const perKeg = new Map<string, Map<number, number>>();
      const urut = rows.filter((r) => r.tglSalur).map((r) => ({ t: r.tahap, tgl: r.tglSalur! }));
      for (const l of d.ledger) {
        if (!l.realisasi || l.sumberDana !== 'DDS' || !l.kdRek || !(l.kdRek.startsWith('5') || l.kdRek.startsWith('6.2'))) continue;
        let t = urut[0]?.t ?? 0;
        for (const x of urut) if (x.tgl <= l.tgl) t = x.t;
        const k = l.kdKeg ?? l.kdRek;
        const m = perKeg.get(k) ?? new Map<number, number>();
        m.set(t, (m.get(t) ?? 0) + l.realisasi);
        perKeg.set(k, m);
      }
      const angKeg = new Map<string, number>();
      for (const r of pst.rincian.filter((x) => x.sumberDana === 'DDS' && (x.kelompok === 'BELANJA' || x.kelompok === 'PEMBIAYAAN2'))) {
        const k = r.kdKeg ?? r.kdRek;
        angKeg.set(k, (angKeg.get(k) ?? 0) + r.nilai);
      }
      const kegKeys = [...new Set([...angKeg.keys(), ...perKeg.keys()])].sort(cmpKode);
      return lap(d, kode, ['LAPORAN REALISASI PENYALURAN DAN PENYERAPAN DANA DESA PER TAHAP', `Tahun Anggaran ${ta}`], [
        { jenis: 'kv', pasangan: [['Pagu Dana Desa', angka(paguDd)], ['Total disalurkan', angka((tot?.salurKumulatif ?? 0) - (rows.find((r) => r.tahap === 0)?.salur ?? 0))], ['Total diserap', angka(tot?.serapanKumulatif ?? 0)]] },
        { jenis: 'tabel', kolom: [T('Tahap', '*'), T('Tgl Salur', 60), U('Penyaluran', 80), U('Penyerapan', 80), U('Salur Kumulatif', 85), U('Serap Kumulatif', 85), U('Sisa di Kas', 80), T('% Serapan', 50, 'kanan')],
          baris: [
            ...rows.map((r) => ({ sel: [nmTahap(r.tahap), r.tglSalur ? tglID(r.tglSalur) : '-', r.salur, r.serapan, r.salurKumulatif, r.serapanKumulatif, r.salurKumulatif - r.serapanKumulatif, pct(r.serapanKumulatif, r.salurKumulatif)] })),
            ...(tot ? [{ sel: ['JUMLAH', '', tot.salurKumulatif, tot.serapanKumulatif, null, null, tot.salurKumulatif - tot.serapanKumulatif, pct(tot.serapanKumulatif, tot.salurKumulatif)], tebal: true, latar: true }] : []),
          ] },
        { jenis: 'tabel', judul: 'Penyerapan per Kegiatan', kolom: [T('Kode', 50), T('Kegiatan', '*'), U('Anggaran DDS', 80), ...tahapKeys.map((t) => U(t === 0 ? 'SiLPA' : `Tahap ${t}`, 70)), U('Jumlah', 80), T('%', 45, 'kanan')],
          baris: kegKeys.map((k) => {
            const m = perKeg.get(k) ?? new Map<number, number>();
            const j = sum([...m.values()], (x) => x);
            return { sel: [k, d.kegMap.get(k) ?? d.akunMap.get(k) ?? '', angKeg.get(k) ?? 0, ...tahapKeys.map((t) => m.get(t) ?? 0), j, pct(j, angKeg.get(k) ?? 0)] };
          }) },
        { jenis: 'teks', teks: 'Penyerapan dihitung ke tahap terakhir yang sudah disalurkan pada tanggal transaksi.', miring: true, ukuran: 8 },
        ttdKades(d),
      ], { orientasi: 'landscape' });
    }
    default:
      throw new Error(`Laporan ${kode} belum tersedia.`);
  }
}

/** Saldo kas per jenis untuk ringkasan di pratinjau (dipakai halaman laporan). */
export function saldoKasRingkas(d: DataLap): Record<JenisKas, number> {
  const s: Record<JenisKas, number> = { BANK: d.saldoAwal?.kasBank ?? 0, TUNAI: d.saldoAwal?.kasTunai ?? 0 };
  for (const l of d.ledger) if (l.kas) s[l.kas] += l.masuk - l.keluar;
  return s;
}

export const nomorUrut = (n: number) => padNo(n, 3);
