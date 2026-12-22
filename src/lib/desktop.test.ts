import { describe, expect, it } from 'vitest';
import { daftarDesaDesktop, imporKeDesa, kodeKegiatan, kodeRek, petakanDesktop, type TabelDesktop } from './desktop';
import { lraPerRek, postingTerakhir, saldoKas } from './keuangan';
import { taCol, type Ctx } from './paths';
import { DEMO_PEMDA, seedDemo } from './seed';
import { createLocalStore } from './store/local';
import type { Ledger, Penerimaan, Posting, SaldoAwal, Spp } from './types';

const KD = '61.01.01.2002.';
const d = (s: string) => new Date(`${s}T00:00:00`);
const umum = { Tahun: 2026, Kd_Desa: KD };

// Tiruan struktur tabel Siskeudes 2.0.x (nama kolom sengaja bercampur huruf besar-kecil).
const fixture: TabelDesktop = {
  Ta_Desa: [{ ...umum, Nama_Desa: 'Tanjung Makmur' }, { Tahun: 2026, Kd_Desa: '61.01.01.2009.', Nama_Desa: 'Desa Lain' }],
  Ta_Kegiatan: [{ ...umum, Kd_Keg: `${KD}-01.01.02.`, Nama_Kegiatan: 'Penyediaan Siltap', Keluaran: '12 bulan', Lokasi: 'Desa' }],
  Ta_RABRinci: [
    { ...umum, Kd_Keg: `${KD}-00.00.00.`, Kd_Rincian: '4.2.1.01.', SumberDana: 'DDS', Uraian: 'Dana Desa', JmlSatuan: 1, Satuan: 'Tahun', HrgSatuan: 100_000_000, Anggaran: 100_000_000 },
    { ...umum, Kd_Keg: `${KD}-00.00.00.`, Kd_Rincian: '4.2.3.01.', SumberDana: 'ADD', Uraian: 'ADD', JmlSatuan: 4, Satuan: 'Triwulan', HrgSatuan: 12_500_000, Anggaran: 50_000_000 },
    { ...umum, Kd_Keg: `${KD}-01.01.02.`, Kd_Rincian: '5.1.2.01.', SumberDana: 'ADD', Uraian: 'Siltap', JmlSatuan: 12, Satuan: 'OB', HrgSatuan: 2_500_000, Anggaran: 30_000_000 },
    { ...umum, Kd_Keg: `${KD}-01.01.02.`, Kd_Rincian: '5.1.2.01.', SumberDana: 'ADD', Uraian: 'Siltap tambahan', jmlsatuan: 1, satuan: 'Paket', hrgsatuan: 0, anggaran: 20_000_000 },
    { ...umum, Kd_Keg: `${KD}-02.03.10.`, Kd_Rincian: '5.3.1.01.', SumberDana: 'DDS', Uraian: 'Jalan', JmlSatuan: 1, Satuan: 'Paket', HrgSatuan: 100_000_000, Anggaran: 100_000_000 },
    { Tahun: 2026, Kd_Desa: '61.01.01.2009.', Kd_Keg: '61.01.01.2009.-00.00.00.', Kd_Rincian: '4.2.1.01.', SumberDana: 'DDS', Anggaran: 1 },
  ],
  Ta_SaldoAwal: [{ ...umum, Kd_Rincian: '1.1.1.01.', Debet: 5_000_000, Kredit: 0 }],
  Ta_TBP: [
    { ...umum, No_Bukti: 'TBP/001', Tgl_Bukti: d('2026-01-20'), Uraian: 'DD tahap 1', KdBayar: '2' },
    { ...umum, No_Bukti: 'TBP/002', Tgl_Bukti: d('2026-01-25'), Uraian: 'ADD triwulan 1', KdBayar: '2' },
  ],
  Ta_TBPRinci: [
    { ...umum, No_Bukti: 'TBP/001', Kd_Rincian: '4.2.1.01.', SumberDana: 'DDS', Nilai: 40_000_000 },
    { ...umum, No_Bukti: 'TBP/002', Kd_Rincian: '4.2.3.01.', SumberDana: 'ADD', Nilai: 12_500_000 },
  ],
  Ta_SPP: [
    { ...umum, No_SPP: '0001/SPP/2026', Tgl_SPP: d('2026-02-10'), Jn_SPP: 'LS', Keterangan: 'Siltap Januari' },
    { ...umum, No_SPP: '0002/SPP/2026', Tgl_SPP: d('2026-02-15'), Jn_SPP: 'LS', Keterangan: 'Belum cair' },
  ],
  Ta_SPPRinci: [{ ...umum, No_SPP: '0001/SPP/2026', Kd_Keg: `${KD}-01.01.02.`, Kd_Rincian: '5.1.2.01.', SumberDana: 'ADD', Nilai: 3_000_000 }],
  Ta_SPPBukti: [
    { ...umum, No_SPP: '0001/SPP/2026', Kd_Keg: `${KD}-01.01.02.`, Kd_Rincian: '5.1.2.01.', No_Bukti: 'KW/001', Tgl_Bukti: d('2026-02-10'), SumberDana: 'ADD', Nm_Penerima: 'Siti', NPWP: '0912345678901234', Keterangan: 'Siltap Sekdes', Nilai: 2_500_000 },
    { ...umum, No_SPP: '0001/SPP/2026', Kd_Keg: `${KD}-01.01.02.`, Kd_Rincian: '5.1.2.01.', No_Bukti: 'KW/002', Tgl_Bukti: d('2026-02-10'), SumberDana: 'ADD', Nm_Penerima: 'Rudi', Keterangan: 'Siltap Kaur', Nilai: 500_000 },
  ],
  Ta_SPPPot: [{ ...umum, No_SPP: '0001/SPP/2026', No_Bukti: 'KW/001', Kd_Rincian: '7.1.1.01.', Nilai: 50_000 }],
  Ta_Pencairan: [{ ...umum, No_SPP: '0001/SPP/2026', No_Cek: 'CEK1', Tgl_Cek: d('2026-02-12'), KdBayar: '2' }],
  Ta_JurnalUmum: [],
};

describe('Impor Siskeudes desktop (F-15)', () => {
  it('menormalkan kode dan mendaftar desa/tahun', () => {
    expect(kodeRek('5.1.2.01.')).toBe('5.1.2.01');
    expect(kodeKegiatan('61.01.01.2002.-01.01.02.')).toBe('1.1.02');
    expect(kodeKegiatan('02.03.10.')).toBe('2.3.10');
    expect(kodeKegiatan('61.01.01.2002.-00.00.00.')).toBeUndefined();
    expect(daftarDesaDesktop(fixture)).toEqual({ desa: [{ kode: '61.01.01.2002', nama: 'Tanjung Makmur' }, { kode: '61.01.01.2009', nama: 'Desa Lain' }], tahun: [2026] });
  });

  it('memetakan anggaran, saldo awal, penerimaan, dan SPP satu desa', () => {
    const h = petakanDesktop(fixture, { kdDesa: '61.01.01.2002', ta: 2026 });
    expect(h.total).toEqual({ PENDAPATAN: 150_000_000, BELANJA: 150_000_000, PEMBIAYAAN1: 0, PEMBIAYAAN2: 0 });
    expect(h.kegiatan.map((k) => k.kdKeg)).toEqual(['1.1.02', '2.3.10']);
    const siltap = h.rincian.find((r) => r.kdRek === '5.1.2.01')!;
    expect(siltap.rab).toEqual([{ uraian: 'Siltap', volume: 12, satuan: 'OB', harga: 2_500_000 }, { uraian: 'Siltap tambahan', volume: 1, satuan: 'Paket', harga: 20_000_000 }]);
    expect(h.saldoAwal).toEqual({ kasBank: 5_000_000, kasTunai: 0 });
    expect(h.penerimaan.map((p) => [p.noBukti, p.kdRek, p.nilai, p.kas])).toEqual([['TBP/001', '4.2.1.01', 40_000_000, 'BANK'], ['TBP/002', '4.2.3.01', 12_500_000, 'BANK']]);
    expect(h.spp).toHaveLength(1);
    expect(h.spp[0]).toMatchObject({ jenis: 'DEFINITIF', kdKeg: '1.1.02', tglCair: '2026-02-12', rincian: [{ kdRek: '5.1.2.01', sumberDana: 'ADD', nilai: 3_000_000 }] });
    expect(h.spp[0].bukti[0].pajak).toEqual([{ jenis: 'PPH21', nilai: 50_000 }]);
    expect(h.catatan.some((c) => /belum dicairkan/.test(c))).toBe(true);
    expect(h.catatan.some((c) => /Ref_Rek4/.test(c))).toBe(true);
  });

  it('mengimpor ke desa kosong lewat layanan dan angkanya cocok', async () => {
    const store = createLocalStore({ persist: false });
    await seedDemo(store, 2026);
    const ctx: Ctx = { pemdaId: DEMO_PEMDA, desaId: 'desa02', ta: 2026 };
    const s = { store, ctx, oleh: 'impor' };
    const h = petakanDesktop(fixture, { kdDesa: '61.01.01.2002', ta: 2026 });
    const langkah: string[] = [];
    const r = await imporKeDesa(s, h, { tglPosting: '2026-01-05', dasarHukum: 'Perdes 1/2026' }, (p) => langkah.push(p));
    expect(r.gagal).toEqual([]);
    expect(r.berhasil).toEqual({ kegiatan: 2, rincian: 4, posting: 1, saldoAwal: 1, penerimaan: 2, spp: 1 });
    expect(langkah.at(-1)).toBe('SPP 0001/SPP/2026');

    const posting = postingTerakhir(await store.list<Posting>(taCol(ctx, 'posting')))!;
    expect(posting.total).toMatchObject({ pendapatan: 150_000_000, belanja: 150_000_000 });
    const ledger = await store.list<Ledger>(taCol(ctx, 'ledger'));
    const lra = lraPerRek(posting.rincian, ledger);
    expect(lra.find((b) => b.kode === '5.1.2.01')?.realisasi).toBe(3_000_000);
    expect(lra.find((b) => b.kode === '4.2.1.01')?.realisasi).toBe(40_000_000);
    const awal = await store.get<SaldoAwal>(`${taCol(ctx, 'saldoAwal')}/main`);
    expect(saldoKas(ledger, awal).BANK).toBe(5_000_000 + 40_000_000 + 12_500_000 - 3_000_000 + 50_000);
    expect((await store.list<Penerimaan>(taCol(ctx, 'penerimaan'))).find((p) => p.kdRek === '4.2.1.01')?.tahap).toBe(1);
    const spp = (await store.list<Spp>(taCol(ctx, 'spp')))[0];
    expect(spp.status).toBe('SELESAI');
    expect(spp.uraian).toMatch(/SPP desktop 0001\/SPP\/2026/);

    // Kedua kali ditolak karena desa-tahun sudah berisi.
    await expect(imporKeDesa(s, h, { tglPosting: '2026-01-05', dasarHukum: 'x' })).rejects.toThrow(/sudah berisi/);
  });
});
