import { describe, expect, it } from 'vitest';
import { buktiDariDn, dnDariExcel, dnDariPerangkat, dnKeExcel, totalDn } from './dn';
import * as L from './layanan';
import { taCol, type Ctx } from './paths';
import { DEMO_PEMDA, isiContohApbdes, seedDemo } from './seed';
import { createLocalStore } from './store/local';
import type { Perangkat, Spp } from './types';

const perangkat: Perangkat[] = [
  { id: '1', nama: 'Siti Aminah', jabatan: 'Sekretaris Desa', siltap: 2_500_000, tunjangan: 500_000, npwp: '0912345678901234', bank: 'Bank Kalbar', noRekening: '1001' },
  { id: '2', nama: 'Rudi Hartono', jabatan: 'Kaur Keuangan', siltap: 2_500_000, tunjangan: 500_000 },
  { id: '3', nama: 'Tanpa Siltap', jabatan: 'Staf', siltap: 0 },
];

describe('Daftar Nominatif (F-07)', () => {
  it('membentuk satu bukti per penerima dengan PPh 21', () => {
    const rows = dnDariPerangkat(perangkat, 'siltap', 2);
    expect(rows.map((r) => r.nilai)).toEqual([5_000_000, 5_000_000]);
    rows[0].pph21 = 250_000;
    const b = buktiDariDn(rows, { kdRek: '5.1.2.01', sumberDana: 'ADD', tgl: '2026-03-01', uraian: 'Siltap perangkat' });
    expect(b).toHaveLength(2);
    expect(b[0]).toMatchObject({ penerima: 'Siti Aminah', nilai: 5_000_000, npwp: '0912345678901234', pajak: [{ jenis: 'PPH21', nilai: 250_000 }] });
    expect(b[1].pajak).toEqual([]);
    expect(totalDn(rows)).toEqual({ bruto: 10_000_000, pph21: 250_000 });
    expect(() => buktiDariDn([{ nama: '', nilai: 1 }], { kdRek: 'x', sumberDana: 'y', tgl: '', uraian: '' })).toThrow(/nama/);
    expect(() => buktiDariDn([{ nama: 'A', nilai: 10, pph21: 11 }], { kdRek: 'x', sumberDana: 'y', tgl: '', uraian: '' })).toThrow(/PPh 21/);
  });

  it('ekspor lalu impor Excel menghasilkan daftar yang sama', async () => {
    const rows = dnDariPerangkat(perangkat, 'tunjangan');
    rows[1].pph21 = 25_000;
    const buf = await dnKeExcel(rows);
    const balik = await dnDariExcel(buf);
    expect(balik.map((r) => [r.nama, r.nilai, r.pph21, r.npwp ?? null, r.noRekening ?? null])).toEqual(rows.map((r) => [r.nama, r.nilai, r.pph21, r.npwp ?? null, r.noRekening ?? null]));
    await expect(dnDariExcel(await dnKeExcel([]))).rejects.toThrow(/kosong/);
  });

  it('SPP ber-DN: total DN = nilai SPP, ditolak bila tidak sama', async () => {
    const store = createLocalStore({ persist: false });
    await seedDemo(store, 2026);
    const ctx: Ctx = { pemdaId: DEMO_PEMDA, desaId: 'desa01', ta: 2026 };
    const s = { store, ctx, oleh: 'uji' };
    await isiContohApbdes(store, ctx, 'uji', { posting: true });
    const bukti = buktiDariDn(dnDariPerangkat(perangkat, 'siltap'), { kdRek: '5.1.2.01', sumberDana: 'ADD', tgl: '2026-01-25', uraian: 'Siltap perangkat Januari' });
    const dasar = { tgl: '2026-01-25', jenis: 'DEFINITIF' as const, kdKeg: '1.1.02', uraian: 'Siltap perangkat Januari', kas: 'BANK' as const, dn: true, bukti };
    await expect(L.simpanSpp(s, { ...dasar, rincian: [{ kdRek: '5.1.2.01', sumberDana: 'ADD', nilai: 4_000_000 }] }, false)).rejects.toThrow(/harus sama/);
    const spp = await L.simpanSpp(s, { ...dasar, rincian: [{ kdRek: '5.1.2.01', sumberDana: 'ADD', nilai: 5_000_000 }] }, false);
    const tersimpan = (await store.list<Spp>(taCol(ctx, 'spp'))).find((x) => x.id === spp.id)!;
    expect(tersimpan.dn).toBe(true);
    expect(tersimpan.bukti).toHaveLength(2);
  });
});
