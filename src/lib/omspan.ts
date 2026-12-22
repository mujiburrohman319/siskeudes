// Ekspor data realisasi untuk OMSPAN (F-16). Pengolahan data (angka s.d. tanggal cut-off) dipisah dari
// tata letak Excel karena templat OMSPAN dapat berubah; angka diuji agar sama dengan LRA per sumber dana.
// Tata letak kolom BELUM dicocokkan dengan templat resmi DJPb — periksa sebelum diunggah.
import { realisasiDdPerTahap, cmpKode, kelompokDariRek, type BarisTahapDd } from './keuangan';
import type { Desa, KegiatanAnggaran, Ledger, Penerimaan, Posting, SnapshotRincian } from './types';

export const VERSI_OMSPAN = 'draf-2026';

export interface BarisKegiatanOmspan {
  kdKeg: string;
  nama: string;
  sumberDana: string;
  anggaran: number;
  realisasi: number;
  keluaran?: string;
}

export interface BarisSdOmspan { sumberDana: string; pendapatanA: number; pendapatanR: number; belanjaA: number; belanjaR: number }

export interface DataOmspan {
  desa: Pick<Desa, 'kode' | 'nama'>;
  cutoff: string;
  noPosting?: number;
  kegiatan: BarisKegiatanOmspan[];
  sumberDana: BarisSdOmspan[];
  tahapDd: BarisTahapDd[];
}

/** Posting APBDes yang berlaku pada tanggal cut-off (posting terakhir dengan tanggal ≤ cut-off). */
export function postingPada(postings: Posting[], cutoff: string): Posting | null {
  return [...postings].filter((p) => p.tgl <= cutoff).sort((a, b) => a.no - b.no).pop() ?? null;
}

export function dataOmspan(inp: {
  desa: Pick<Desa, 'kode' | 'nama'>;
  cutoff: string;
  postings: Posting[];
  ledger: Ledger[];
  penerimaan: Penerimaan[];
  kegiatan: KegiatanAnggaran[];
  /** Hanya sumber dana ini untuk lembar kegiatan (mis. ['DDS']); kosong = semua. */
  sumberDanaKegiatan?: string[];
}): DataOmspan {
  const p = postingPada(inp.postings, inp.cutoff);
  const snap: SnapshotRincian[] = p?.rincian ?? [];
  const ledger = inp.ledger.filter((l) => l.tgl <= inp.cutoff);
  const namaKeg = new Map(inp.kegiatan.map((k) => [k.kdKeg, k]));
  const filterSd = (sd: string) => !inp.sumberDanaKegiatan?.length || inp.sumberDanaKegiatan.includes(sd);

  const keg = new Map<string, BarisKegiatanOmspan>();
  const ambilKeg = (kdKeg: string, sd: string) => {
    const k = `${kdKeg}|${sd}`;
    let x = keg.get(k);
    if (!x) keg.set(k, (x = { kdKeg, nama: namaKeg.get(kdKeg)?.nama ?? kdKeg, sumberDana: sd, anggaran: 0, realisasi: 0, keluaran: namaKeg.get(kdKeg)?.keluaran }));
    return x;
  };
  const sdm = new Map<string, BarisSdOmspan>();
  const ambilSd = (sd: string) => {
    let x = sdm.get(sd);
    if (!x) sdm.set(sd, (x = { sumberDana: sd, pendapatanA: 0, pendapatanR: 0, belanjaA: 0, belanjaR: 0 }));
    return x;
  };
  for (const r of snap) {
    if (r.kelompok === 'PENDAPATAN') ambilSd(r.sumberDana).pendapatanA += r.nilai;
    if (r.kelompok === 'BELANJA') {
      ambilSd(r.sumberDana).belanjaA += r.nilai;
      if (r.kdKeg && filterSd(r.sumberDana)) ambilKeg(r.kdKeg, r.sumberDana).anggaran += r.nilai;
    }
  }
  for (const l of ledger) {
    if (!l.realisasi || !l.kdRek) continue;
    const kel = kelompokDariRek(l.kdRek);
    const sd = l.sumberDana ?? '-';
    if (kel === 'PENDAPATAN') ambilSd(sd).pendapatanR += l.realisasi;
    if (kel === 'BELANJA') {
      ambilSd(sd).belanjaR += l.realisasi;
      if (l.kdKeg && filterSd(sd)) ambilKeg(l.kdKeg, sd).realisasi += l.realisasi;
    }
  }
  return {
    desa: inp.desa, cutoff: inp.cutoff, noPosting: p?.no,
    kegiatan: [...keg.values()].sort((a, b) => cmpKode(a.kdKeg, b.kdKeg) || a.sumberDana.localeCompare(b.sumberDana)),
    sumberDana: [...sdm.values()].sort((a, b) => a.sumberDana.localeCompare(b.sumberDana)),
    tahapDd: realisasiDdPerTahap(ledger, inp.penerimaan.filter((x) => x.tgl <= inp.cutoff)),
  };
}

const pct = (r: number, a: number) => (a ? r / a : 0);

/** Satu workbook untuk satu atau banyak desa: lembar kegiatan, per sumber dana, dan penyaluran DD per tahap. */
export async function omspanKeExcel(daftar: DataOmspan[], ta: number): Promise<ArrayBuffer> {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  const cutoff = daftar[0]?.cutoff ?? '';
  const kepala = (ws: import('exceljs').Worksheet, judul: string, kolom: string[]) => {
    ws.addRow([judul]).font = { bold: true, size: 12 };
    ws.addRow([`Tahun Anggaran ${ta} — data s.d. ${cutoff} (format ${VERSI_OMSPAN}, cocokkan dengan templat OMSPAN)`]).font = { italic: true, size: 9 };
    const h = ws.addRow(kolom);
    h.font = { bold: true };
    h.eachCell((c) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE5E7EB' } }; c.border = { bottom: { style: 'thin' } }; });
  };
  const uang = (ws: import('exceljs').Worksheet, cols: number[]) => cols.forEach((c) => { ws.getColumn(c).numFmt = '#,##0'; });

  const w1 = wb.addWorksheet('Realisasi Kegiatan');
  kepala(w1, 'REALISASI PENYERAPAN PER KEGIATAN', ['Kode Desa', 'Nama Desa', 'Kode Kegiatan', 'Nama Kegiatan', 'Sumber Dana', 'Pagu Anggaran', 'Realisasi', '% Realisasi', 'Keluaran/Output']);
  for (const d of daftar) for (const k of d.kegiatan) w1.addRow([d.desa.kode, d.desa.nama, k.kdKeg, k.nama, k.sumberDana, k.anggaran, k.realisasi, pct(k.realisasi, k.anggaran), k.keluaran ?? '']);
  uang(w1, [6, 7]); w1.getColumn(8).numFmt = '0.00%';
  [16, 26, 12, 48, 11, 16, 16, 11, 28].forEach((w, i) => { w1.getColumn(i + 1).width = w; });

  const w2 = wb.addWorksheet('Per Sumber Dana');
  kepala(w2, 'REALISASI PER SUMBER DANA', ['Kode Desa', 'Nama Desa', 'Sumber Dana', 'Anggaran Pendapatan', 'Realisasi Pendapatan', 'Anggaran Belanja', 'Realisasi Belanja', '% Belanja']);
  for (const d of daftar) for (const s of d.sumberDana) w2.addRow([d.desa.kode, d.desa.nama, s.sumberDana, s.pendapatanA, s.pendapatanR, s.belanjaA, s.belanjaR, pct(s.belanjaR, s.belanjaA)]);
  uang(w2, [4, 5, 6, 7]); w2.getColumn(8).numFmt = '0.00%';
  [16, 26, 11, 18, 18, 18, 18, 11].forEach((w, i) => { w2.getColumn(i + 1).width = w; });

  const w3 = wb.addWorksheet('Penyaluran DD');
  kepala(w3, 'PENYALURAN DAN PENYERAPAN DANA DESA PER TAHAP', ['Kode Desa', 'Nama Desa', 'Tahap', 'Tanggal Salur', 'Penyaluran', 'Penyerapan', 'Penyaluran Kumulatif', 'Penyerapan Kumulatif', '% Serapan Kumulatif']);
  for (const d of daftar) for (const t of d.tahapDd) w3.addRow([d.desa.kode, d.desa.nama, t.tahap ? `Tahap ${t.tahap}` : 'SiLPA DD', t.tglSalur ?? '', t.salur, t.serapan, t.salurKumulatif, t.serapanKumulatif, pct(t.serapanKumulatif, t.salurKumulatif)]);
  uang(w3, [5, 6, 7, 8]); w3.getColumn(9).numFmt = '0.00%';
  [16, 26, 11, 13, 16, 16, 18, 18, 12].forEach((w, i) => { w3.getColumn(i + 1).width = w; });

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}
