import { describe, expect, it } from 'vitest';
import { lraPerRek } from './keuangan';
import { dataOmspan, omspanKeExcel, postingPada } from './omspan';
import { taCol, type Ctx } from './paths';
import { DEMO_PEMDA, isiContohApbdes, seedDemo } from './seed';
import { createLocalStore } from './store/local';
import type { KegiatanAnggaran, Ledger, Penerimaan, Posting } from './types';

const ctx: Ctx = { pemdaId: DEMO_PEMDA, desaId: 'desa01', ta: 2026 };

async function siapkan() {
  const store = createLocalStore({ persist: false });
  await seedDemo(store, 2026);
  await isiContohApbdes(store, ctx, 'uji', { posting: true, transaksi: true });
  const [postings, ledger, penerimaan, kegiatan] = await Promise.all([
    store.list<Posting>(taCol(ctx, 'posting')), store.list<Ledger>(taCol(ctx, 'ledger')),
    store.list<Penerimaan>(taCol(ctx, 'penerimaan')), store.list<KegiatanAnggaran>(taCol(ctx, 'kegiatan')),
  ]);
  return { postings, ledger, penerimaan, kegiatan };
}

describe('Ekspor OMSPAN (F-16)', () => {
  it('angka per sumber dana sama dengan LRA pada tanggal cut-off', async () => {
    const d = await siapkan();
    const cutoff = '2026-01-31';
    const o = dataOmspan({ desa: { kode: '61.01', nama: 'Uji' }, cutoff, ...d });
    const p = postingPada(d.postings, cutoff)!;
    const lra = lraPerRek(p.rincian, d.ledger.filter((l) => l.tgl <= cutoff));
    const tot = (pref: string, f: 'anggaran' | 'realisasi') => lra.filter((b) => b.kode.startsWith(pref)).reduce((t, b) => t + b[f], 0);
    const jum = (f: 'pendapatanA' | 'pendapatanR' | 'belanjaA' | 'belanjaR') => o.sumberDana.reduce((t, s) => t + s[f], 0);
    expect(jum('pendapatanA')).toBe(tot('4', 'anggaran'));
    expect(jum('pendapatanR')).toBe(tot('4', 'realisasi'));
    expect(jum('belanjaA')).toBe(tot('5', 'anggaran'));
    expect(jum('belanjaR')).toBe(tot('5', 'realisasi'));
    // Lembar kegiatan tanpa filter = total belanja.
    expect(o.kegiatan.reduce((t, k) => t + k.realisasi, 0)).toBe(tot('5', 'realisasi'));
    // Transaksi sesudah cut-off tidak ikut.
    const akhir = dataOmspan({ desa: { kode: '61.01', nama: 'Uji' }, cutoff: '2026-12-31', ...d });
    expect(akhir.sumberDana.reduce((t, s) => t + s.belanjaR, 0)).toBeGreaterThanOrEqual(jum('belanjaR'));
  });

  it('memakai APBDes yang berlaku pada cut-off dan filter sumber dana kegiatan', async () => {
    const d = await siapkan();
    expect(postingPada(d.postings, '2025-12-31')).toBeNull();
    const kosong = dataOmspan({ desa: { kode: 'x', nama: 'x' }, cutoff: '2025-12-31', ...d });
    expect(kosong.noPosting).toBeUndefined();
    expect(kosong.kegiatan).toEqual([]);
    const dds = dataOmspan({ desa: { kode: 'x', nama: 'x' }, cutoff: '2026-12-31', ...d, sumberDanaKegiatan: ['DDS'] });
    expect(dds.kegiatan.length).toBeGreaterThan(0);
    expect(dds.kegiatan.every((k) => k.sumberDana === 'DDS')).toBe(true);
    const buf = await omspanKeExcel([dds, dds], 2026);
    const { default: ExcelJS } = await import('exceljs');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Realisasi Kegiatan', 'Per Sumber Dana', 'Penyaluran DD']);
    expect(wb.getWorksheet('Realisasi Kegiatan')!.rowCount).toBe(3 + dds.kegiatan.length * 2);
  });
});
