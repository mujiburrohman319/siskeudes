// Bukti potong PPh untuk impor Coretax DJP: PPh 22/23/4(2) → BPPU (Bukti Potong PPh Unifikasi),
// PPh 21 bukan pegawai → BP21. Pengumpulan data dipisah dari pembuat XML (skema berversi) karena
// templat DJP dapat berubah. WAJIB dicocokkan dengan templat XML terbaru di pajak.go.id sebelum dipakai;
// bila ragu, gunakan ekspor Excel lalu converter Excel→XML resmi DJP.
import { sum } from './format';
import type { BuktiPengeluaran, JenisPajak, Spp } from './types';

export const SKEMA_CORETAX = 'BPPU/BP21 v2025-draf';
export type JenisBupot = 'PPH21' | 'PPH22' | 'PPH23' | 'PPH4_2';
export const JENIS_BUPOT: JenisBupot[] = ['PPH21', 'PPH22', 'PPH23', 'PPH4_2'];
export const LABEL_BUPOT: Record<JenisBupot, string> = { PPH21: 'PPh 21 (bukan pegawai)', PPH22: 'PPh 22', PPH23: 'PPh 23', PPH4_2: 'PPh Final 4(2)' };

export interface BarisBupot {
  id: string;
  jenis: JenisBupot;
  masa: number;
  tahun: number;
  tglPotong: string;
  noDokumen: string;
  tglDokumen: string;
  penerima: string;
  idPenerima: string; // NPWP 16 digit / NIK
  uraian: string;
  dpp: number;
  tarif: number; // persen, 2 desimal
  pph: number;
  noSpp: string;
}

const digit = (s?: string) => (s ?? '').replace(/\D/g, '');

/** DPP = nilai bukti dikurangi PPN yang dipungut pada bukti yang sama. */
export function dppBukti(b: BuktiPengeluaran) {
  return b.nilai - sum((b.pajak ?? []).filter((x) => x.jenis === 'PPN'), (x) => x.nilai);
}

/** Kumpulkan baris bukti potong dari SPP yang sudah dicairkan (definitif/pembiayaan) atau di-SPJ-kan (panjar). */
export function kumpulkanBupot(spps: Spp[], ta: number, bulan?: number): BarisBupot[] {
  const out: BarisBupot[] = [];
  const dari = (s: Spp, bukti: BuktiPengeluaran[], tgl: string) => {
    for (const b of bukti) {
      for (const [j, x] of (b.pajak ?? []).entries()) {
        if (!JENIS_BUPOT.includes(x.jenis as JenisBupot) || !(x.nilai > 0)) continue;
        const masa = Number(tgl.slice(5, 7));
        if (bulan && masa !== bulan) continue;
        const dpp = dppBukti(b);
        out.push({
          id: `${s.id}_${b.id}_${j}`, jenis: x.jenis as JenisBupot, masa, tahun: ta, tglPotong: tgl,
          noDokumen: b.noBukti || s.noSpp, tglDokumen: b.tgl || tgl, penerima: b.penerima, idPenerima: digit(b.npwp),
          uraian: b.uraian, dpp, tarif: dpp ? Math.round((x.nilai / dpp) * 10000) / 100 : 0, pph: x.nilai, noSpp: s.noSpp,
        });
      }
    }
  };
  for (const s of spps) {
    if (s.nonKas) continue;
    if (s.jenis === 'PANJAR' && s.spj) dari(s, s.spj.bukti, s.spj.tgl);
    else if (s.jenis !== 'PANJAR' && s.pencairan && ['SELESAI', 'DICAIRKAN'].includes(s.status)) dari(s, s.bukti, s.pencairan.tgl);
  }
  return out.sort((a, b) => a.tglPotong.localeCompare(b.tglPotong) || a.noDokumen.localeCompare(b.noDokumen));
}

export interface IdentitasPemotong { npwp?: string; nitku?: string }

/** Masalah yang membuat file ditolak Coretax: NPWP/NITKU, identitas penerima, kode objek pajak. */
export function cekBupot(rows: BarisBupot[], pemotong: IdentitasPemotong, kodeObjek: Partial<Record<JenisBupot, string>>): string[] {
  const out: string[] = [];
  if (digit(pemotong.npwp).length !== 16) out.push('NPWP desa (pemotong) harus 16 digit — isi di Data Umum Desa.');
  if (digit(pemotong.nitku).length !== 22) out.push('NITKU desa harus 22 digit — isi di Data Umum Desa.');
  for (const j of new Set(rows.map((r) => r.jenis))) {
    if (!kodeObjek[j]?.trim()) out.push(`Kode Objek Pajak untuk ${LABEL_BUPOT[j]} belum diisi di Setting Konfigurasi.`);
  }
  for (const r of rows) {
    if (r.idPenerima.length !== 16) out.push(`${r.noDokumen} (${r.penerima}): NPWP/NIK penerima harus 16 digit.`);
  }
  return out;
}

const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const el = (tag: string, v: unknown) => `      <${tag}>${esc(v)}</${tag}>`;

/** XML Bukti Potong PPh Unifikasi (PPh 22, 23, 4(2)). */
export function xmlBppu(rows: BarisBupot[], pemotong: IdentitasPemotong, kodeObjek: Partial<Record<JenisBupot, string>>): string {
  const isi = rows.filter((r) => r.jenis !== 'PPH21').map((r) => [
    '    <Bpu>',
    el('TaxPeriodMonth', r.masa), el('TaxPeriodYear', r.tahun), el('CounterpartTin', r.idPenerima),
    el('IDPlaceOfBusinessActivityOfIncomeRecipient', `${r.idPenerima}000000`), el('TaxCertificate', 'N/A'),
    el('TaxObjectCode', kodeObjek[r.jenis]), el('TaxBase', r.dpp), el('TaxRate', r.tarif),
    el('Document', 'PaymentProof'), el('DocumentNumber', r.noDokumen), el('DocumentDate', r.tglDokumen),
    el('IDPlaceOfBusinessActivity', digit(pemotong.nitku)), el('GovTreasurerOpt', 'N/A'), el('SP2DNumber', ''), el('WithholdingDate', r.tglPotong),
    '    </Bpu>',
  ].join('\n'));
  return `<?xml version="1.0" encoding="utf-8"?>\n<BpuBulk xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">\n  <TIN>${esc(digit(pemotong.npwp))}</TIN>\n  <ListOfBpu>\n${isi.join('\n')}\n  </ListOfBpu>\n</BpuBulk>\n`;
}

/** XML Bukti Potong PPh 21 bukan pegawai tetap. */
export function xmlBp21(rows: BarisBupot[], pemotong: IdentitasPemotong, kodeObjek: Partial<Record<JenisBupot, string>>): string {
  const isi = rows.filter((r) => r.jenis === 'PPH21').map((r) => [
    '    <Bp21>',
    el('TaxPeriodMonth', r.masa), el('TaxPeriodYear', r.tahun), el('CounterpartOpt', 'Resident'), el('CounterpartPassport', ''),
    el('CounterpartTin', r.idPenerima), el('StatusTaxExemption', ''), el('Position', ''), el('TaxCertificate', 'N/A'),
    el('TaxObjectCode', kodeObjek.PPH21), el('Gross', r.dpp), el('Deemed', 100), el('Rate', r.tarif),
    el('Document', 'PaymentProof'), el('DocumentNumber', r.noDokumen), el('DocumentDate', r.tglDokumen),
    el('IDPlaceOfBusinessActivity', digit(pemotong.nitku)), el('WithholdingDate', r.tglPotong),
    '    </Bp21>',
  ].join('\n'));
  return `<?xml version="1.0" encoding="utf-8"?>\n<Bp21Bulk xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">\n  <TIN>${esc(digit(pemotong.npwp))}</TIN>\n  <ListOfBp21>\n${isi.join('\n')}\n  </ListOfBp21>\n</Bp21Bulk>\n`;
}

/** Excel rekap bukti potong (untuk diisikan ke converter Excel→XML resmi DJP). */
export async function bupotKeExcel(rows: BarisBupot[], kodeObjek: Partial<Record<JenisBupot, string>>): Promise<ArrayBuffer> {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Bukti Potong');
  ws.addRow(['No', 'Jenis', 'Masa', 'Tahun', 'NPWP/NIK Penerima', 'Nama Penerima', 'Kode Objek Pajak', 'DPP', 'Tarif (%)', 'PPh', 'No. Dokumen', 'Tgl Dokumen', 'Tgl Pemotongan', 'No. SPP', 'Uraian']).font = { bold: true };
  rows.forEach((r, i) => ws.addRow([i + 1, LABEL_BUPOT[r.jenis], r.masa, r.tahun, r.idPenerima, r.penerima, kodeObjek[r.jenis] ?? '', r.dpp, r.tarif, r.pph, r.noDokumen, r.tglDokumen, r.tglPotong, r.noSpp, r.uraian]));
  ws.getColumn(5).numFmt = '@';
  [5, 22, 6, 7, 20, 28, 16, 14, 9, 12, 16, 12, 12, 16, 36].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

export type { JenisPajak };
