// Daftar Nominatif (DN): satu SPP definitif untuk banyak penerima (siltap, tunjangan, honor, insentif).
// Setiap baris DN menjadi satu bukti pengeluaran sehingga kuitansi per penerima ikut tercetak.
import { sum } from './format';
import type { BuktiPengeluaran, Perangkat } from './types';

export interface BarisDn {
  nama: string;
  jabatan?: string;
  nik?: string;
  npwp?: string;
  bank?: string;
  noRekening?: string;
  /** Bruto (sebelum potongan pajak), rupiah bulat. */
  nilai: number;
  pph21?: number;
}

export type KomponenDn = 'siltap' | 'tunjangan';

/** Baris DN dari data perangkat desa: komponen × jumlah bulan. */
export function dnDariPerangkat(perangkat: Perangkat[], komponen: KomponenDn, bulan = 1): BarisDn[] {
  return perangkat
    .filter((p) => (p[komponen] ?? 0) > 0)
    .map((p) => ({ nama: p.nama, jabatan: p.jabatan, nik: p.nik, npwp: p.npwp, bank: p.bank, noRekening: p.noRekening, nilai: Math.round((p[komponen] ?? 0) * bulan), pph21: 0 }));
}

/** Validasi DN; lempar galat berbahasa Indonesia bila ada baris yang tidak lengkap. */
export function cekDn(rows: BarisDn[]) {
  if (!rows.length) throw new Error('Daftar nominatif masih kosong.');
  rows.forEach((r, i) => {
    const no = i + 1;
    if (!r.nama?.trim()) throw new Error(`Baris ${no}: nama penerima wajib diisi.`);
    if (!Number.isInteger(r.nilai) || r.nilai <= 0) throw new Error(`Baris ${no} (${r.nama}): nilai harus bilangan bulat lebih dari 0.`);
    if (r.pph21 && (!Number.isInteger(r.pph21) || r.pph21 < 0 || r.pph21 > r.nilai)) throw new Error(`Baris ${no} (${r.nama}): PPh 21 tidak valid.`);
  });
}

/** Ubah DN menjadi bukti pengeluaran (satu per penerima) untuk satu rekening & sumber dana. */
export function buktiDariDn(rows: BarisDn[], o: { kdRek: string; sumberDana: string; tgl: string; uraian: string; prefix?: string }): BuktiPengeluaran[] {
  cekDn(rows);
  return rows.map((r, i) => ({
    id: `dn${o.kdRek.replace(/\./g, '')}${o.sumberDana}${i}`,
    noBukti: o.prefix ? `${o.prefix}-${String(i + 1).padStart(3, '0')}` : '',
    tgl: o.tgl,
    penerima: r.nama.trim(),
    alamat: r.jabatan,
    npwp: r.npwp || r.nik,
    bank: r.bank,
    noRekening: r.noRekening,
    uraian: `${o.uraian}${r.jabatan ? ` — ${r.jabatan}` : ''}`,
    kdRek: o.kdRek,
    sumberDana: o.sumberDana,
    nilai: r.nilai,
    pajak: r.pph21 ? [{ jenis: 'PPH21' as const, nilai: r.pph21 }] : [],
  }));
}

export const totalDn = (rows: BarisDn[]) => ({ bruto: sum(rows, (r) => r.nilai), pph21: sum(rows, (r) => r.pph21 ?? 0) });

// ---------------- Excel ----------------
const KOLOM: [keyof BarisDn, string][] = [
  ['nama', 'Nama'], ['jabatan', 'Jabatan'], ['nik', 'NIK'], ['npwp', 'NPWP'], ['bank', 'Bank'], ['noRekening', 'No. Rekening'], ['nilai', 'Nilai Bruto'], ['pph21', 'PPh 21'],
];

/** Buat buku kerja Excel DN (templat bila rows kosong). */
export async function dnKeExcel(rows: BarisDn[]): Promise<ArrayBuffer> {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Daftar Nominatif');
  ws.addRow(['No', ...KOLOM.map((k) => k[1])]).font = { bold: true };
  rows.forEach((r, i) => ws.addRow([i + 1, ...KOLOM.map(([k]) => r[k] ?? (k === 'pph21' ? 0 : ''))]));
  [5, 28, 22, 20, 22, 14, 18, 16, 12].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  for (const c of ['D', 'E', 'G']) ws.getColumn(c).numFmt = '@';
  ws.getColumn('H').numFmt = '#,##0';
  ws.getColumn('I').numFmt = '#,##0';
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

const teks = (v: unknown): string => {
  if (v == null) return '';
  if (typeof v === 'object' && v && 'text' in v) return String((v as { text: unknown }).text ?? '');
  if (typeof v === 'object' && v && 'result' in v) return String((v as { result: unknown }).result ?? '');
  return String(v).trim();
};
const angka = (v: unknown): number => {
  const t = teks(v).replace(/[^\d,.-]/g, '');
  if (!t) return 0;
  // Format Indonesia: titik ribuan, koma desimal.
  const n = Number(/,\d{1,2}$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(/[.,]/g, ''));
  return Math.round(n);
};

/** Baca Excel DN (kolom dikenali dari judul baris pertama). */
export async function dnDariExcel(buf: ArrayBuffer): Promise<BarisDn[]> {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const ws = wb.worksheets[0];
  if (!ws) throw new Error('File Excel tidak berisi lembar kerja.');
  const judul = Array.from(ws.getRow(1).values as unknown[], (v) => teks(v).toLowerCase());
  const posisi = new Map<keyof BarisDn, number>();
  for (const [k, label] of KOLOM) {
    const i = judul.findIndex((j) => j === label.toLowerCase() || (k === 'nilai' && j.startsWith('nilai')) || (k === 'pph21' && j.replace(/\s/g, '') === 'pph21'));
    if (i > 0) posisi.set(k, i);
  }
  if (!posisi.has('nama') || !posisi.has('nilai')) throw new Error('Kolom "Nama" dan "Nilai Bruto" tidak ditemukan di baris judul.');
  const out: BarisDn[] = [];
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const v = (k: keyof BarisDn) => (posisi.has(k) ? row.getCell(posisi.get(k)!).value : undefined);
    const nama = teks(v('nama'));
    if (!nama) return;
    out.push({
      nama, jabatan: teks(v('jabatan')) || undefined, nik: teks(v('nik')) || undefined, npwp: teks(v('npwp')) || undefined,
      bank: teks(v('bank')) || undefined, noRekening: teks(v('noRekening')) || undefined, nilai: angka(v('nilai')), pph21: angka(v('pph21')) || 0,
    });
  });
  cekDn(out);
  return out;
}
