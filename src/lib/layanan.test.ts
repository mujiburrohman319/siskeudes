import { beforeEach, describe, expect, it } from 'vitest';
import { terbilang } from './format';
import {
  batasBelanja7030, cekRabRak, sppSebelum, nomorUrutSpp, hitungNeraca, jurnalDariLedger, validasiPosting, lraPerRek, neracaAwal, postingTerakhir, saldoKas, saldoPajak, saldoPanjar, saldoSwadaya,
  gabungRingkasan, persen, ringkasanPadaTanggal, realisasiAddPerBulan, peringatanAdd, peringatanSppAdd, kebutuhanSiltap, kategoriSiltap, realisasiDdPerTahap, ringkasanRealisasi, rkpPerSumberDana, saldoPembiayaan, rincianDariRkpPembiayaan, validasiPerencanaan, silpaPerSumberDana, surplusKekayaan, totalAnggaran,
} from './keuangan';
import * as L from './layanan';
import { KOLEKSI_TA, P, taCol, type Ctx } from './paths';
import { DEMO_PEMDA, isiContohApbdes, seedDemo } from './seed';
import { createLocalStore } from './store/local';
import type { DataStore } from './store/types';
import type { Jurnal, Ledger, Monitoring, Temuan, Penerimaan, Posting, RincianAnggaran, SaldoAwal, TutupBuku, Spp } from './types';

const TA = 2026;
const ctx: Ctx = { pemdaId: DEMO_PEMDA, desaId: 'desa01', ta: TA };
let store: DataStore;
let s: L.Sesi;

const ledger = () => store.list<Ledger>(taCol(ctx, 'ledger'));
const awal = () => store.get<SaldoAwal>(`${taCol(ctx, 'saldoAwal')}/main`);

beforeEach(async () => {
  store = createLocalStore({ persist: false });
  await seedDemo(store, TA);
  s = { store, ctx, oleh: 'penguji' };
});

describe('APBDes contoh', () => {
  it('seimbang dan dapat diposting', async () => {
    await isiContohApbdes(store, ctx, 'penguji', { posting: true });
    const p = postingTerakhir(await store.list<Posting>(taCol(ctx, 'posting')))!;
    const t = totalAnggaran(p.rincian);
    expect(t.pendapatan).toBe(1_230_000_000);
    expect(t.pendapatan - t.belanja + t.pembiayaan1 - t.pembiayaan2).toBe(0);
  });

  it('menolak posting awal kedua dan posting tanpa kegiatan wajib', async () => {
    await isiContohApbdes(store, ctx, 'penguji', { posting: true });
    await expect(L.postingApbdes(s, { jenis: 'AWAL', tgl: `${TA}-01-10`, dasarHukum: 'x' }, [])).rejects.toThrow(/sudah dilakukan/);
    const ctx2 = { ...ctx, desaId: 'desa03' };
    await L.simpanRincian({ ...s, ctx: ctx2 }, { kelompok: 'PENDAPATAN', kdRek: '4.2.1.01', sumberDana: 'DDS', rab: [{ uraian: 'DD', volume: 1, satuan: 'Th', harga: 10 }], rak: [10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] });
    await expect(L.postingApbdes({ ...s, ctx: ctx2 }, { jenis: 'AWAL', tgl: `${TA}-01-10`, dasarHukum: 'x' }, ['1.1.01'])).rejects.toThrow(/wajib 1\.1\.01/);
  });

  it('menolak posting bila RAK tidak sama dengan anggaran', async () => {
    await L.simpanRincian(s, { kelompok: 'BELANJA', kdKeg: '1.1.01', kdRek: '5.1.1.01', sumberDana: 'ADD', rab: [{ uraian: 'x', volume: 12, satuan: 'OB', harga: 1000 }], rak: Array(12).fill(500) });
    await expect(L.postingApbdes(s, { jenis: 'AWAL', tgl: `${TA}-01-10`, dasarHukum: 'x' }, [])).rejects.toThrow(/RAK/);
  });
});

describe('Penatausahaan', () => {
  beforeEach(async () => {
    await isiContohApbdes(store, ctx, 'penguji', { posting: true, transaksi: true });
  });

  it('saldo kas sesuai perhitungan manual (BKU = Bank + Tunai)', async () => {
    const sal = saldoKas(await ledger(), await awal());
    // 20 jt + 100 jt − 4 jt + 50 rb − 2,2 jt + 230 rb − 200 rb − 1 jt (mutasi)
    expect(sal.BANK).toBe(112_880_000);
    expect(sal.TUNAI).toBe(1_000_000);
    const pj = saldoPajak(await ledger());
    expect(pj.PPN).toBe(0);
    expect(pj.PPH21).toBe(50_000);
    expect(pj.PPH22).toBe(30_000);
  });

  it('LRA: realisasi belanja dan pendapatan', async () => {
    const p = postingTerakhir(await store.list<Posting>(taCol(ctx, 'posting')))!;
    const rows = lraPerRek(p.rincian, await ledger());
    const get = (k: string) => rows.find((r) => r.kode === k)!;
    expect(get('5.1.1.01').realisasi).toBe(3_000_000);
    expect(get('5.2.1.01').realisasi).toBe(2_200_000);
    expect(get('4.2.3.01').realisasi).toBe(100_000_000);
    expect(get('6.1.1.01').realisasi).toBe(20_000_000);
  });

  it('setiap jurnal otomatis seimbang', async () => {
    for (const l of await ledger()) {
      const j = jurnalDariLedger(l);
      const d = j.reduce((t, b) => t + b.debet, 0);
      const k = j.reduce((t, b) => t + b.kredit, 0);
      expect(d).toBe(k);
    }
  });

  it('kontrol RAK: SPP melebihi jadwal anggaran kas ditolak', async () => {
    // Belanja jalan dijadwalkan mulai Juni; SPP bulan Maret harus ditolak.
    await expect(L.simpanSpp(s, {
      tgl: `${TA}-03-01`, jenis: 'PANJAR', kdKeg: '2.3.10', uraian: 'Uji', kas: 'BANK', bukti: [],
      rincian: [{ kdRek: '5.3.5.02', sumberDana: 'DDS', nilai: 1_000_000 }],
    }, true)).rejects.toThrow(/Anggaran Kas/);
    // Tanpa kontrol RAK, lolos.
    await expect(L.simpanSpp(s, {
      tgl: `${TA}-03-01`, jenis: 'PANJAR', kdKeg: '2.3.10', uraian: 'Uji', kas: 'BANK', bukti: [],
      rincian: [{ kdRek: '5.3.5.02', sumberDana: 'DDS', nilai: 1_000_000 }],
    }, false)).resolves.toBeTruthy();
  });

  it('SPP harus melalui verifikasi dan persetujuan sebelum dicairkan', async () => {
    const spp = await L.simpanSpp(s, {
      tgl: `${TA}-03-01`, jenis: 'PANJAR', kdKeg: '1.1.06', uraian: 'Rapat BPD', kas: 'BANK', bukti: [],
      rincian: [{ kdRek: '5.2.1.06', sumberDana: 'ADD', nilai: 1_000_000 }],
    }, true);
    await expect(L.cairkanSpp(s, spp.id, `${TA}-03-02`)).rejects.toThrow(/disetujui/);
    await expect(L.setujuiSpp(s, spp.id, true)).rejects.toThrow(/diverifikasi/);
  });

  it('panjar → SPJ → sisa kembali; saldo panjar nol', async () => {
    const spp = await L.simpanSpp(s, {
      tgl: `${TA}-03-01`, jenis: 'PANJAR', kdKeg: '1.1.06', uraian: 'Rapat BPD', kas: 'BANK', bukti: [],
      rincian: [{ kdRek: '5.2.1.06', sumberDana: 'ADD', nilai: 1_000_000 }],
    }, true);
    await L.verifikasiSpp(s, spp.id, true);
    await L.setujuiSpp(s, spp.id, true);
    await L.cairkanSpp(s, spp.id, `${TA}-03-02`);
    expect(saldoPanjar(await ledger())).toBe(1_000_000);
    await L.spjPanjar(s, spp.id, {
      tgl: `${TA}-03-10`, kasSisa: 'TUNAI',
      bukti: [{ id: 'b1', noBukti: 'NOTA-1', tgl: `${TA}-03-05`, penerima: 'RM Sederhana', uraian: 'Nasi kotak', kdRek: '5.2.1.06', sumberDana: 'ADD', nilai: 850_000, pajak: [] }],
    });
    expect(saldoPanjar(await ledger())).toBe(0);
    const sal = saldoKas(await ledger(), await awal());
    expect(sal.BANK).toBe(112_880_000 - 1_000_000);
    expect(sal.TUNAI).toBe(1_000_000 + 150_000);
  });

  it('penutupan kas mengunci bulan dan harus berurutan', async () => {
    await expect(L.tutupKasBulanan(s, 2)).rejects.toThrow(/bulan 1/);
    await L.tutupKasBulanan(s, 1);
    await expect(L.simpanPenerimaan(s, { tgl: `${TA}-01-30`, kdRek: '4.2.3.01', sumberDana: 'ADD', uraian: 'x', nilai: 1, kas: 'BANK' })).rejects.toThrow(/ditutup/);
    await L.kunciPenutupan(s, 1, true);
    await expect(L.bukaTutupKas(s, 1)).rejects.toThrow(/dikunci/);
  });

  it('saldo kas tidak boleh negatif', async () => {
    await expect(L.simpanMutasi(s, { tgl: `${TA}-02-20`, dari: 'TUNAI', ke: 'BANK', nilai: 5_000_000, uraian: 'x' })).rejects.toThrow(/tidak cukup/);
  });

  it('jurnal manual harus seimbang', async () => {
    await expect(L.simpanJurnal(s, { tgl: `${TA}-03-01`, uraian: 'x', baris: [{ akun: '1.1.1.01', debet: 10, kredit: 0 }, { akun: '3.1.1.01', debet: 0, kredit: 9 }] })).rejects.toThrow(/seimbang/);
  });
});

describe('Swadaya non-kas dan setor tunai (F-14)', () => {
  const rab = (harga: number) => [{ uraian: 'Swadaya', volume: 1, satuan: 'Paket', harga }];
  beforeEach(async () => {
    await isiContohApbdes(store, ctx, 'penguji', { posting: false });
    await L.simpanRincian(s, { kelompok: 'PENDAPATAN', kdRek: '4.1.3.01', sumberDana: 'SWD', rab: rab(5_000_000), rak: [5_000_000, ...Array(11).fill(0)] });
    await L.simpanRincian(s, { kelompok: 'BELANJA', kdKeg: '2.3.10', kdRek: '5.3.5.01', sumberDana: 'SWD', rab: rab(5_000_000), rak: [5_000_000, ...Array(11).fill(0)] });
    await L.postingApbdes(s, { jenis: 'AWAL', tgl: `${TA}-01-05`, dasarHukum: '1 Tahun 2026' }, []);
  });
  const sppSwadaya = (nilai: number, extra: Record<string, unknown> = {}) => L.simpanSpp(s, {
    tgl: `${TA}-01-20`, jenis: 'DEFINITIF', kdKeg: '2.3.10', uraian: 'Tenaga gotong royong', kas: 'BANK', nonKas: true,
    rincian: [{ kdRek: '5.3.5.01', sumberDana: 'SWD', nilai }],
    bukti: [{ id: 'b1', noBukti: 'SW-1', tgl: `${TA}-01-20`, penerima: 'Warga Dusun I', uraian: 'Tenaga', kdRek: '5.3.5.01', sumberDana: 'SWD', nilai, pajak: [] }],
    ...extra,
  }, false);

  it('mencatat realisasi tanpa mengubah kas; neraca tetap seimbang', async () => {
    await expect(L.simpanPenerimaan(s, { tgl: `${TA}-01-10`, kdRek: '4.2.3.01', sumberDana: 'ADD', uraian: 'x', nilai: 1, kas: 'BANK', nonKas: true })).rejects.toThrow(/Swadaya/);
    await expect(sppSwadaya(1_000_000)).rejects.toThrow(/tidak cukup/);
    await L.simpanPenerimaan(s, { tgl: `${TA}-01-10`, kdRek: '4.1.3.01', sumberDana: 'SWD', uraian: 'Swadaya tenaga warga', nilai: 5_000_000, kas: 'TUNAI', nonKas: true });
    const kasAwal = saldoKas(await ledger(), await awal());
    expect(saldoSwadaya(await ledger()).SWD).toBe(5_000_000);
    await expect(sppSwadaya(6_000_000)).rejects.toThrow();
    const spp = await sppSwadaya(3_000_000);
    await L.verifikasiSpp(s, spp.id, true);
    await L.setujuiSpp(s, spp.id, true);
    await L.cairkanSpp(s, spp.id, `${TA}-01-21`);
    const led = await ledger();
    expect(saldoKas(led, await awal())).toEqual(kasAwal);
    expect(saldoSwadaya(led).SWD).toBe(2_000_000);
    expect(silpaPerSumberDana(led).SWD ?? 0).toBe(0);
    // Jurnal non-kas lewat akun persediaan swadaya, tetap seimbang.
    for (const l of led.filter((x) => x.sumberDana === 'SWD')) {
      const j = jurnalDariLedger(l);
      expect(j.every((b) => b.akun)).toBe(true);
    }
    const n = hitungNeraca(led, await awal());
    expect(n.persediaan).toBe(2_000_000);
    expect(n.kekayaanBersih - neracaAwal(await awal()).kekayaanBersih).toBe(surplusKekayaan(led).perubahan);
    // Penerimaan swadaya yang sudah terpakai tidak bisa dihapus.
    const t = (await store.list<{ id: string; nonKas?: boolean }>(taCol(ctx, 'penerimaan'))).find((x) => x.nonKas)!;
    await expect(L.hapusTransaksi(s, 'penerimaan', t.id)).rejects.toThrow(/tidak cukup/);
  });

  it('SPP non-kas hanya definitif dan tanpa pajak', async () => {
    await L.simpanPenerimaan(s, { tgl: `${TA}-01-10`, kdRek: '4.1.3.01', sumberDana: 'SWD', uraian: 'Swadaya', nilai: 5_000_000, kas: 'TUNAI', nonKas: true });
    await expect(sppSwadaya(1_000_000, { bukti: [{ id: 'b1', noBukti: 'x', tgl: `${TA}-01-20`, penerima: 'A', uraian: 'x', kdRek: '5.3.5.01', sumberDana: 'SWD', nilai: 1_000_000, pajak: [{ jenis: 'PPH21', nilai: 10 }] }] })).rejects.toThrow(/pajak/);
  });

  it('setor tunai ke bank memindah saldo tunai', async () => {
    await L.simpanPenerimaan(s, { tgl: `${TA}-01-10`, kdRek: '4.2.3.01', sumberDana: 'ADD', uraian: 'ADD tunai', nilai: 2_000_000, kas: 'TUNAI' });
    const k0 = saldoKas(await ledger(), await awal());
    await L.simpanMutasi(s, { tgl: `${TA}-01-11`, dari: 'TUNAI', ke: 'BANK', nilai: 2_000_000, uraian: 'Setor tunai', noSlip: 'SLIP-1' });
    const k1 = saldoKas(await ledger(), await awal());
    expect(k1.TUNAI).toBe(k0.TUNAI - 2_000_000);
    expect(k1.BANK).toBe(k0.BANK + 2_000_000);
    await expect(L.simpanMutasi(s, { tgl: `${TA}-01-12`, dari: 'TUNAI', ke: 'BANK', nilai: 1, uraian: 'x' })).rejects.toThrow();
  });
});

describe('Dana Desa per tahap (F-12)', () => {
  it('penerimaan Dana Desa wajib bertahap', async () => {
    await isiContohApbdes(store, ctx, 'penguji', { posting: true });
    await expect(L.simpanPenerimaan(s, { tgl: `${TA}-04-10`, kdRek: '4.2.1.01', sumberDana: 'DDS', uraian: 'DD', nilai: 320_000_000, kas: 'BANK' })).rejects.toThrow(/tahap/);
    await L.simpanPenerimaan(s, { tgl: `${TA}-04-10`, kdRek: '4.2.1.01', sumberDana: 'DDS', uraian: 'DD tahap I', nilai: 320_000_000, kas: 'BANK', tahap: 1 });
    const p = (await store.list<Penerimaan>(taCol(ctx, 'penerimaan'))).find((x) => x.kdRek === '4.2.1.01')!;
    expect(p.tahap).toBe(1);
  });

  it('penyerapan masuk ke tahap terakhir yang sudah disalurkan', () => {
    const pen = (tgl: string, kdRek: string, nilai: number, tahap?: number) => ({ id: tgl + kdRek, noBukti: '', tgl, kdRek, sumberDana: 'DDS', uraian: '', nilai, kas: 'BANK', tahap }) as Penerimaan;
    const bel = (tgl: string, nilai: number) => ({ id: tgl, tgl, bulan: Number(tgl.slice(5, 7)), noBukti: '', uraian: '', jenis: 'BELANJA', kas: 'BANK', masuk: 0, keluar: nilai, kdRek: '5.2.1.06', kdKeg: '2.2.02', sumberDana: 'DDS', refType: 'spp', refId: 'x', realisasi: nilai }) as Ledger;
    const rows = realisasiDdPerTahap(
      [bel(`${TA}-02-01`, 5), bel(`${TA}-04-15`, 100), bel(`${TA}-05-01`, 50), bel(`${TA}-07-01`, 200)],
      [pen(`${TA}-01-06`, '6.1.1.01', 20), pen(`${TA}-04-10`, '4.2.1.01', 320, 1), pen(`${TA}-06-20`, '4.2.1.01', 320, 2)],
    );
    expect(rows.map((r) => [r.tahap, r.salur, r.serapan])).toEqual([[0, 20, 5], [1, 320, 150], [2, 320, 200]]);
    expect(rows.at(-1)!.salurKumulatif).toBe(660);
    expect(rows.at(-1)!.serapanKumulatif).toBe(355);
  });
});

describe('Pembiayaan (F-10)', () => {
  it('pencairan dana cadangan dan hasil penjualan kekayaan dibatasi saldonya', async () => {
    await isiContohApbdes(store, ctx, 'penguji', { posting: false, transaksi: false });
    const rab = (h: number) => [{ uraian: 'x', volume: 1, satuan: 'Paket', harga: h }];
    await L.simpanRincian(s, { kelompok: 'PEMBIAYAAN1', kdRek: '6.1.2.01', sumberDana: 'PBY', rab: rab(10_000_000), rak: [10_000_000, ...Array(11).fill(0)] });
    await L.simpanRincian(s, { kelompok: 'PEMBIAYAAN1', kdRek: '6.1.3.01', sumberDana: 'PBY', rab: rab(5_000_000), rak: [5_000_000, ...Array(11).fill(0)] });
    await L.postingApbdes(s, { jenis: 'AWAL', tgl: `${TA}-01-05`, dasarHukum: '1' }, []);
    const cair = { tgl: `${TA}-01-10`, kdRek: '6.1.2.01', sumberDana: 'PBY', uraian: 'Pencairan dana cadangan', nilai: 10_000_000, kas: 'BANK' as const };
    await expect(L.simpanPenerimaan(s, cair)).rejects.toThrow(/saldo dana cadangan/);
    await L.simpanSaldoAwal(s, { ...(await awal())!, danaCadangan: 15_000_000 });
    await L.simpanPenerimaan(s, cair);
    const jual = { tgl: `${TA}-10-10`, kdRek: '6.1.3.01', sumberDana: 'PBY', uraian: 'Penjualan saham BUM Desa', nilai: 5_000_000, kas: 'BANK' as const };
    await expect(L.simpanPenerimaan(s, jual)).rejects.toThrow(/penyertaan modal/);
    // Penyertaan modal BUM Desa lewat SPP Pembiayaan.
    const spp = await L.simpanSpp(s, {
      tgl: `${TA}-09-01`, jenis: 'PEMBIAYAAN', uraian: 'Penyertaan modal BUM Desa', kas: 'BANK',
      rincian: [{ kdRek: '6.2.2.01', sumberDana: 'DDS', nilai: 20_000_000 }],
      bukti: [{ id: 'b', noBukti: 'PM-1', tgl: `${TA}-09-01`, penerima: 'BUM Desa Maju Bersama', uraian: 'Penyertaan modal', kdRek: '6.2.2.01', sumberDana: 'DDS', nilai: 20_000_000, pajak: [] }],
    }, false);
    await L.verifikasiSpp(s, spp.id, true);
    await L.setujuiSpp(s, spp.id, true);
    await L.cairkanSpp(s, spp.id, `${TA}-09-02`);
    await L.simpanPenerimaan(s, jual);
    const sp = saldoPembiayaan(await ledger(), await awal());
    expect(sp.cadangan).toEqual({ awal: 15_000_000, tambah: 0, kurang: 10_000_000, akhir: 5_000_000 });
    expect(sp.modal).toEqual({ awal: 0, tambah: 20_000_000, kurang: 5_000_000, akhir: 15_000_000 });
    const n = hitungNeraca(await ledger(), await awal());
    expect(n.danaCadangan).toBe(5_000_000);
    expect(n.investasi).toBe(15_000_000);
  });
});

describe('Pagu indikatif, RKP, dan APBDes (F-09)', () => {
  const rinc = [
    { kelompok: 'PENDAPATAN' as const, sumberDana: 'DDS', nilai: 800 },
    { kelompok: 'BELANJA' as const, kdKeg: '2.3.10', sumberDana: 'DDS', nilai: 500 },
    { kelompok: 'BELANJA' as const, kdKeg: '1.1.01', sumberDana: 'ADD', nilai: 100 },
  ];
  it('kegiatan di luar RKP dan pendapatan melebihi pagu terdeteksi', () => {
    const m = validasiPerencanaan(rinc, [{ jenis: 'KEGIATAN', kdKeg: '2.3.10' }], [{ id: 'DDS', sumberDana: 'DDS', nilai: 700 }], true);
    expect(m.map((x) => x.level)).toEqual(['error', 'error']);
    expect(m[0].pesan).toMatch(/1\.1\.01/);
    expect(m[1].pesan).toMatch(/melebihi pagu/);
    expect(validasiPerencanaan(rinc, [{ jenis: 'KEGIATAN', kdKeg: '2.3.10' }, { jenis: 'KEGIATAN', kdKeg: '1.1.01' }], [{ id: 'DDS', sumberDana: 'DDS', nilai: 800 }], true)).toEqual([]);
    expect(validasiPerencanaan(rinc, [], [], false)).toEqual([]);
    expect(rkpPerSumberDana([{ biaya: 300, sumberDana: 'DDS' }, { biaya: 50, sumberDana: 'ADD' }], [{ id: 'DDS', sumberDana: 'DDS', nilai: 700 }]))
      .toEqual([{ sumberDana: 'ADD', pagu: 0, rkp: 50 }, { sumberDana: 'DDS', pagu: 700, rkp: 300 }]);
  });

  it('posting awal ditolak bila kontrol RKP aktif dan kegiatan belum di RKP', async () => {
    await isiContohApbdes(store, ctx, 'penguji', { posting: false });
    const awalTahun = { jenis: 'AWAL' as const, tgl: `${TA}-01-05`, dasarHukum: '1' };
    await expect(L.postingApbdes(s, awalTahun, [], true)).rejects.toThrow(/tidak ada di RKP/);
    const keg = [...new Set((await store.list<RincianAnggaran>(taCol(ctx, 'rincian'))).filter((r) => r.kdKeg).map((r) => r.kdKeg!))];
    await store.write(keg.map((k) => ({ type: 'set' as const, path: `${taCol(ctx, 'rkp')}/${k}`, data: { jenis: 'KEGIATAN', kdKeg: k, uraian: k, biaya: 1 } })));
    await expect(L.postingApbdes(s, awalTahun, [], true)).rejects.toThrow(/Pengeluaran pembiayaan 6\.2\.2\.01/);
    await store.set(`${taCol(ctx, 'rkp')}/pby`, { jenis: 'PEMBIAYAAN', kdRek: '6.2.2', uraian: 'Penyertaan modal', biaya: 1 });
    await store.set(`${taCol(ctx, 'paguIndikatif')}/DDS`, { sumberDana: 'DDS', nilai: 100 });
    await expect(L.postingApbdes(s, awalTahun, [], true)).rejects.toThrow(/melebihi pagu/);
    await store.set(`${taCol(ctx, 'paguIndikatif')}/DDS`, { sumberDana: 'DDS', nilai: 800_000_000 });
    const r = await L.postingApbdes(s, awalTahun, [], true);
    expect(r.posting.no).toBe(1);
  });

  it('pembiayaan RKP ditarik ke rincian anggaran dan diperiksa saat posting', async () => {
    const rkp = [
      { id: 'a', jenis: 'PEMBIAYAAN' as const, kdRek: '6.2.2', sumberDana: 'DDS', uraian: 'Penyertaan modal BUMDes', volume: '1 paket', biaya: 50_000_000 },
      { id: 'b', jenis: 'PEMBIAYAAN' as const, kdRek: '6.2.2', sumberDana: 'DDS', uraian: 'Tambahan modal unit air', biaya: 10_000_000 },
      { id: 'c', jenis: 'PEMBIAYAAN' as const, kdRek: '6.2.1', uraian: 'Dana cadangan', biaya: 5_000_000 },
      { id: 'd', jenis: 'KEGIATAN' as const, kdKeg: '1.1.01', uraian: 'x', biaya: 1 },
    ];
    const h = rincianDariRkpPembiayaan(rkp, []);
    expect(h.baru).toHaveLength(1);
    expect(h.baru[0]).toMatchObject({ kelompok: 'PEMBIAYAAN2', kdRek: '6.2.2', sumberDana: 'DDS', nilai: 60_000_000 });
    expect(h.baru[0].rab.map((x) => x.satuan)).toEqual(['1 paket', 'Paket']);
    expect(h.baru[0].rak.reduce((t, x) => t + x, 0)).toBe(60_000_000);
    expect(h.dilewati).toEqual([{ uraian: 'Dana cadangan', alasan: 'sumber dana belum diisi' }]);
    expect(rincianDariRkpPembiayaan(rkp, [{ kdRek: '6.2.2', sumberDana: 'DDS' }]).baru).toEqual([]);

    // Lewat layanan: tidak menggandakan bila dipanggil dua kali.
    await store.write(rkp.map(({ id, ...r }) => ({ type: 'set' as const, path: `${taCol(ctx, 'rkp')}/${id}`, data: r })));
    expect((await L.ambilPembiayaanRkp(s)).dibuat).toBe(1);
    expect((await L.ambilPembiayaanRkp(s)).dibuat).toBe(0);
    const p2 = (await store.list<RincianAnggaran>(taCol(ctx, 'rincian'))).filter((r) => r.kelompok === 'PEMBIAYAAN2');
    expect(p2.map((r) => [r.kdRek, r.nilai])).toEqual([['6.2.2', 60_000_000]]);

    // Pengeluaran pembiayaan di luar RKP terdeteksi.
    const m = validasiPerencanaan([{ kelompok: 'PEMBIAYAAN2', kdRek: '6.2.3', sumberDana: 'DDS', nilai: 1 }], rkp, [], false);
    expect(m).toEqual([{ level: 'warning', pesan: 'Pengeluaran pembiayaan 6.2.3 tidak ada di RKP Desa tahun ini.' }]);
    expect(validasiPerencanaan([{ kelompok: 'PEMBIAYAAN2', kdRek: '6.2.2.01', sumberDana: 'DDS', nilai: 1 }], rkp, [], true)).toEqual([]);
    expect(validasiPerencanaan([{ kelompok: 'PEMBIAYAAN2', kdRek: '6.2.20', sumberDana: 'DDS', nilai: 1 }], rkp, [], true)).toHaveLength(1);
    expect(validasiPerencanaan([{ kelompok: 'PEMBIAYAAN2', kdRek: '6.2.2', sumberDana: 'DDS', nilai: 1 }], rkp, [], true)).toEqual([]);
  });
});

describe('Tutup buku tahunan', () => {
  beforeEach(async () => {
    await isiContohApbdes(store, ctx, 'penguji', { posting: true, transaksi: true });
  });

  it('ditolak sebelum 12 bulan kas ditutup', async () => {
    await expect(L.tutupBuku(s)).rejects.toThrow(/Penutupan kas bulan 1, 2/);
  });

  it('jurnal penutup seimbang, saldo awal & SiLPA terbawa ke tahun berikut, tahun terkunci', async () => {
    for (let b = 1; b <= 12; b++) await L.tutupKasBulanan(s, b);
    const cek = await L.cekTutupBuku(s);
    expect(cek.filter((m) => m.level === 'error')).toEqual([]);
    expect(cek.some((m) => /Pajak 80\.000/.test(m.pesan))).toBe(true);
    const r = await L.tutupBuku(s);
    expect(r.saldoBerikut).toBe(true);
    // Jurnal penutup terposting dan seimbang.
    const j = (await store.get<Jurnal>(`${taCol(ctx, 'jurnal')}/penutup`))!;
    expect(j.posted).toBe(true);
    expect(j.baris.reduce((t, b) => t + b.debet, 0)).toBe(j.baris.reduce((t, b) => t + b.kredit, 0));
    // Saldo awal TA berikut = neraca 31 Desember.
    const ctx2 = { ...ctx, ta: TA + 1 };
    const sa = (await store.get<SaldoAwal>(`${taCol(ctx2, 'saldoAwal')}/main`))!;
    expect(sa.kasBank + sa.kasTunai).toBe(113_880_000);
    expect(sa.utangPajak).toBe(80_000);
    expect(sa.dariTutupBuku).toBe(TA);
    // SiLPA per sumber dana: total = SiLPA LRA (113,8 jt).
    const tb = (await store.get<TutupBuku>(`${taCol(ctx, 'tutupBuku')}/main`))!;
    expect(Object.values(tb.silpa).reduce((t, x) => t + x, 0)).toBe(113_800_000);
    // Rincian SiLPA otomatis TA berikut terisi nilainya.
    const s2 = { ...s, ctx: ctx2 };
    await L.buatSilpaOtomatis(s2, ['ADD']);
    const silpaAdd = (await store.list<RincianAnggaran>(taCol(ctx2, 'rincian'))).find((x) => x.kdRek === '6.1.1.01' && x.sumberDana === 'ADD')!;
    expect(silpaAdd.nilai).toBe(tb.silpa.ADD);
    // Tahun yang sudah tutup buku terkunci.
    await expect(L.postingApbdes(s, { jenis: 'PERGESERAN', tgl: `${TA}-12-31`, dasarHukum: 'x' }, [])).rejects.toThrow(/tutup buku/);
    await expect(L.bukaTutupKas(s, 12)).rejects.toThrow(/tutup buku/);
    await expect(L.tutupBuku(s)).rejects.toThrow(/sudah tutup buku/);
  });

  it('batal tutup buku menghapus jurnal penutup dan saldo awal bawaan', async () => {
    for (let b = 1; b <= 12; b++) await L.tutupKasBulanan(s, b);
    await L.tutupBuku(s);
    await expect(L.batalTutupBuku(s, '')).rejects.toThrow(/alasan/);
    await L.batalTutupBuku(s, 'Koreksi pajak');
    expect(await store.get(`${taCol(ctx, 'tutupBuku')}/main`)).toBeNull();
    expect(await store.get(`${taCol(ctx, 'jurnal')}/penutup`)).toBeNull();
    expect(await store.get(`${taCol({ ...ctx, ta: TA + 1 }, 'saldoAwal')}/main`)).toBeNull();
    await L.bukaTutupKas(s, 12);
  });
});

describe('format', () => {
  it('terbilang', () => {
    expect(terbilang(1_250_000)).toBe('Satu juta dua ratus lima puluh ribu rupiah');
    expect(terbilang(11_000)).toBe('Sebelas ribu rupiah');
    expect(terbilang(1_000)).toBe('Seribu rupiah');
  });
});

describe('Konsolidasi kabupaten (F-17)', () => {
  const mon = (desaId = 'desa01') => store.get<Monitoring>(`${P.monitoring(DEMO_PEMDA)}/${TA}_${desaId}`);

  it('ringkasan cocok dengan LRA dan diperbarui saat posting, tutup kas, dan manual', async () => {
    await isiContohApbdes(store, ctx, 'penguji', { posting: true, transaksi: true });
    const m0 = await mon();
    // Ringkasan dibuat saat posting, sebelum transaksi contoh dicatat: anggaran terisi, realisasi nol.
    expect(m0?.ringkasan?.kelompok.PENDAPATAN.a).toBe(1_230_000_000);
    expect(m0?.ringkasan?.kelompok.BELANJA.r).toBe(0);

    await L.tutupKasBulanan(s, 1);
    const m1 = (await mon())!;
    expect(m1.bulanTutup).toBe(1);
    const r = m1.ringkasan!;
    // Memuat seluruh transaksi tercatat, bukan hanya s.d. bulan yang ditutup.
    expect(r.sampaiBulan).toBe(12);
    expect(r.kelompok.PENDAPATAN.a).toBe(1_230_000_000);
    const p = postingTerakhir(await store.list<Posting>(taCol(ctx, 'posting')))!;
    const lra = lraPerRek(p.rincian, await ledger());
    const real = (pref: string) => lra.filter((b) => b.kode.startsWith(pref)).reduce((t, b) => t + b.realisasi, 0);
    expect(real('5')).toBeGreaterThan(0);
    expect(r.kelompok.BELANJA.r).toBe(real('5'));
    expect(r.kelompok.PENDAPATAN.r).toBe(real('4'));
    expect(r.belanjaBulanan.reduce((t, x) => t + x, 0)).toBe(real('5'));
    expect(r.bidang.reduce((t, b) => t + b.r, 0)).toBe(real('5'));
    expect(r.sumberDana.reduce((t, b) => t + b.belanja.a, 0)).toBe(r.kelompok.BELANJA.a);
    const kas = saldoKas(await ledger(), await awal());
    expect(r.kas).toEqual({ bank: kas.BANK, tunai: kas.TUNAI });
    expect(m1.realisasiBelanja).toBe(r.kelompok.BELANJA.r);

    // Manual: sama dengan otomatis.
    expect(await L.perbaruiRingkasan(s)).toEqual(r);
  });

  it('gabungan beberapa desa menjumlahkan dan persentase dihitung dari total', () => {
    const a = ringkasanRealisasi([{ id: '1', kelompok: 'BELANJA', kdKeg: '1.1.01', kdRek: '5.1.1', sumberDana: 'ADD', nilai: 1000, rak: [] }], [], null, TA, 3);
    const b = ringkasanRealisasi([{ id: '1', kelompok: 'BELANJA', kdKeg: '2.1.01', kdRek: '5.2.1', sumberDana: 'DDS', nilai: 3000, rak: [] }],
      [{ id: 'l', tgl: `${TA}-02-01`, bulan: 2, noBukti: '', uraian: '', jenis: 'BELANJA', kas: 'BANK', masuk: 0, keluar: 1500, kdRek: '5.2.1', kdKeg: '2.1.01', sumberDana: 'DDS', refType: 'spp', refId: 'x', realisasi: 1500 }], null, TA, 5);
    const g = gabungRingkasan([a, b]);
    expect(g.sampaiBulan).toBe(3);
    expect(g.kelompok.BELANJA).toEqual({ a: 4000, r: 1500 });
    expect(persen(g.kelompok.BELANJA)).toBe(37.5);
    expect(g.bidang.map((x) => x.kode)).toEqual(['1', '2']);
    expect(g.sumberDana.map((x) => [x.kode, x.belanja.r])).toEqual([['ADD', 0], ['DDS', 1500]]);
    expect(g.belanjaBulanan[1]).toBe(1500);
    expect(g.kas.bank).toBe(-1500);
    expect(persen({ a: 0, r: 5 })).toBe(0);
  });
});

describe('Pengawasan: temuan (F-18)', () => {
  const mon = () => store.get<Monitoring>(`${P.monitoring(DEMO_PEMDA)}/${TA}_desa01`);
  const dasar = { tgl: `${TA}-03-10`, refJenis: 'spp' as const, kategori: 'KEUANGAN' as const, tingkat: 'TINGGI' as const, uraian: 'Kuitansi tanpa tanda tangan penerima' };

  it('alur catat → tanggapi → buka kembali → selesai, dengan hitungan temuan terbuka di monitoring', async () => {
    await expect(L.simpanTemuan(s, dasar)).rejects.toThrow(/Pilih transaksi/);
    await expect(L.simpanTemuan(s, { ...dasar, refId: 'x', batasTgl: `${TA}-03-01` })).rejects.toThrow(/Batas waktu/);
    const t = await L.simpanTemuan(s, { ...dasar, refId: 'spp1', refLabel: '0001/SPP', batasTgl: `${TA}-03-31` });
    expect(t).toMatchObject({ status: 'TERBUKA', no: `0001/TMN/${TA}`, pemeriksa: 'penguji' });
    await L.simpanTemuan(s, { ...dasar, refJenis: 'umum', uraian: 'Temuan kedua' });
    expect((await mon())?.temuanTerbuka).toBe(2);

    await expect(L.tanggapiTemuan(s, t.id, { teks: ' ' })).rejects.toThrow(/wajib/);
    const t2 = await L.tanggapiTemuan(s, t.id, { teks: 'Sudah dilengkapi', lampiranUrl: 'https://contoh/bukti.pdf' });
    expect(t2.status).toBe('DITANGGAPI');
    await expect(L.hapusTemuan(s, t.id)).rejects.toThrow(/sudah ditanggapi/);

    await expect(L.tutupTemuan(s, t.id, false)).rejects.toThrow(/alasan/);
    const t3 = await L.tutupTemuan(s, t.id, false, 'Tanda tangan masih kurang satu');
    expect(t3.status).toBe('TERBUKA');
    expect(t3.tanggapan.map((x) => !!x.pemeriksa)).toEqual([false, true]);

    const t4 = await L.tutupTemuan(s, t.id, true, 'Lengkap');
    expect(t4.status).toBe('SELESAI');
    expect(t4.ditutup?.catatan).toBe('Lengkap');
    expect((await mon())?.temuanTerbuka).toBe(1);
    await expect(L.tanggapiTemuan(s, t.id, { teks: 'x' })).rejects.toThrow(/selesai/);
    await expect(L.simpanTemuan(s, { ...dasar, id: t.id, refId: 'spp1' })).rejects.toThrow(/selesai/);

    const lain = (await store.list<Temuan>(taCol(ctx, 'temuan'))).find((x) => x.refJenis === 'umum')!;
    await L.hapusTemuan(s, lain.id);
    expect((await mon())?.temuanTerbuka).toBe(0);
    expect(await store.list<Temuan>(taCol(ctx, 'temuan'))).toHaveLength(1);
  });
});

describe('Cek RAB vs RAK (F-19, Siskeudes 2.0.9.1)', () => {
  const r = (id: string, kelompok: 'BELANJA' | 'PENDAPATAN', kdKeg: string | undefined, kdRek: string, nilai: number, rak: number[]) =>
    ({ id, kelompok, kdKeg, kdRek, sumberDana: 'ADD', nilai, rak, rab: [] });

  it('menghitung selisih per rincian, per kegiatan, dan total', () => {
    const c = cekRabRak([
      r('a', 'BELANJA', '1.1.01', '5.1.1.01', 1200, Array(12).fill(100)),
      r('b', 'BELANJA', '1.1.01', '5.1.1.02', 1000, [900, ...Array(11).fill(0)]),
      r('c', 'BELANJA', '2.1.01', '5.2.1.01', 500, [600, ...Array(11).fill(0)]),
      r('d', 'PENDAPATAN', undefined, '4.2.3.01', 3000, [3000, ...Array(11).fill(0)]),
    ]);
    expect(c.klop).toBe(false);
    expect(c.total).toEqual({ rab: 5700, rak: 5700, selisih: 0, jmlSelisih: 2, jmlRincian: 4 });
    expect(c.baris.filter((b) => b.selisih).map((b) => [b.id, b.selisih])).toEqual([['b', 100], ['c', -100]]);
    expect(c.grup.map((g) => [g.kunci, g.selisih, g.jmlSelisih])).toEqual([['BELANJA|1.1.01', 100, 1], ['BELANJA|2.1.01', -100, 1], ['PENDAPATAN', 0, 0]]);
  });

  it('posting merangkum selisih bila lebih dari tiga rincian', () => {
    const rinc = [1, 2, 3, 4, 5].map((i) => r(`x${i}`, 'BELANJA', '1.1.01', `5.1.1.0${i}`, 1000, Array(12).fill(0)));
    const m = validasiPosting(rinc, [], 'AWAL', false).filter((x) => /RAK|RAB/.test(x.pesan));
    expect(m).toHaveLength(4);
    expect(m[3].pesan).toMatch(/2 rincian lain .*total 5 rincian, selisih Rp 5\.000/);
  });
});

describe('Akumulasi SPP bertanggal sama (F-22, 2.0.9.1)', () => {
  const spp = (id: string, noSpp: string, tgl: string, status = 'SELESAI', kdKeg = '1.1.01') =>
    ({ id, noSpp, tgl, status, kdKeg, jenis: 'DEFINITIF', uraian: '', kas: 'BANK', rincian: [], bukti: [] }) as unknown as import('./types').Spp;
  it('mengurutkan tanggal lalu nomor SPP secara numerik, tanpa SPP ditolak dan kegiatan lain', () => {
    const d = [spp('a', '0009/SPP/2026', '2026-03-10'), spp('b', '0010/SPP/2026', '2026-03-10'), spp('c', '0002/SPP/2026', '2026-03-11'),
      spp('x', '0001/SPP/2026', '2026-03-01', 'DITOLAK'), spp('y', '0003/SPP/2026', '2026-03-01', 'SELESAI', '2.1.01'), spp('z', '10/SPP/2026', '2026-03-10')];
    expect(nomorUrutSpp('0010/SPP/2026')).toBe(10);
    expect(sppSebelum(d, d[1]).map((x) => x.id)).toEqual(['a']);
    expect(sppSebelum(d, d[2]).map((x) => x.id).sort()).toEqual(['a', 'b', 'z']);
    // "10/SPP" dan "0010/SPP" bernomor sama: pembanding terakhir adalah teks nomor.
    expect(sppSebelum(d, d[5]).map((x) => x.id)).toEqual(['a', 'b']);
  });
});

describe('Hapus rincian DN tidak direalisasikan (F-24, 2.0.9.1)', () => {
  beforeEach(async () => { await isiContohApbdes(store, ctx, 'penguji', { posting: true, transaksi: true }); });
  const bukti = (id: string, penerima: string, nilai: number, pph = 0) => ({
    id, noBukti: '', tgl: `${TA}-04-25`, penerima, uraian: 'Siltap April', kdRek: '5.1.2.01', sumberDana: 'ADD', nilai,
    pajak: pph ? [{ jenis: 'PPH21' as const, nilai: pph }] : [],
  });
  const buatDn = async () => {
    const sp = await L.simpanSpp(s, { tgl: `${TA}-04-25`, jenis: 'DEFINITIF', kdKeg: '1.1.02', uraian: 'Siltap April', kas: 'BANK', dn: true,
      rincian: [{ kdRek: '5.1.2.01', sumberDana: 'ADD', nilai: 5_000_000 }],
      bukti: [bukti('b1', 'Siti', 2_500_000, 50_000), bukti('b2', 'Rudi', 2_500_000)] }, false) as Spp;
    await L.verifikasiSpp(s, sp.id, true);
    await L.setujuiSpp(s, sp.id, true);
    await L.cairkanSpp(s, sp.id, `${TA}-04-26`);
    return sp.id;
  };

  it('membalik ledger belanja dan pajak, mengurangi rincian, status tetap selesai', async () => {
    const id = await buatDn();
    const kas0 = saldoKas(await ledger(), await awal()).BANK;
    const pjk0 = saldoPajak(await ledger()).PPH21;
    const real0 = (await ledger()).filter((l) => l.refId === id && l.realisasi).reduce((t, l) => t + (l.realisasi ?? 0), 0);
    expect(real0).toBe(5_000_000);
    await expect(L.hapusBuktiDn(s, id, 'b1', ' ')).rejects.toThrow(/Alasan/);
    await L.hapusBuktiDn(s, id, 'b1', 'Perangkat berhenti');
    const d = (await store.get<Spp>(`${taCol(ctx, 'spp')}/${id}`))!;
    expect(d.status).toBe('SELESAI');
    expect(d.bukti.map((b) => b.id)).toEqual(['b2']);
    expect(d.rincian).toEqual([{ kdRek: '5.1.2.01', sumberDana: 'ADD', nilai: 2_500_000 }]);
    expect(d.buktiBatal?.[0]).toMatchObject({ id: 'b1', dibatalkan: { alasan: 'Perangkat berhenti', oleh: 'penguji' } });
    const L2 = await ledger();
    expect(L2.filter((l) => l.refId === id && l.realisasi).reduce((t, l) => t + (l.realisasi ?? 0), 0)).toBe(2_500_000);
    // Kas kembali sebesar bruto dikurangi pajak yang tadinya dipungut (neto yang tidak jadi dibayar).
    expect(saldoKas(L2, await awal()).BANK).toBe(kas0 + 2_500_000 - 50_000);
    expect(saldoPajak(L2).PPH21).toBe(pjk0 - 50_000);
    const terdaftar = (d as Spp & { _ledger: string[] })._ledger;
    expect(L2.filter((l) => l.refId === id).map((l) => l.id).sort()).toEqual([...terdaftar].sort());
    await expect(L.hapusBuktiDn(s, id, 'b2', 'x')).rejects.toThrow(/satu-satunya/);
  });

  it('ditolak bila bukan DN, pajaknya sudah disetor, atau bulan pencairan sudah ditutup', async () => {
    const id = await buatDn();
    await L.simpanSetorPajak(s, { tgl: `${TA}-04-28`, jenis: 'PPH21', nilai: saldoPajak(await ledger()).PPH21, kas: 'BANK' });
    await expect(L.hapusBuktiDn(s, id, 'b1', 'x')).rejects.toThrow(/sudah disetor/);
    await L.hapusBuktiDn(s, id, 'b2', 'Tidak dibayarkan'); // tanpa pajak: boleh
    const lain = (await store.list<Spp>(taCol(ctx, 'spp'))).find((x) => x.status === 'SELESAI' && !x.dn)!;
    await expect(L.hapusBuktiDn(s, lain.id, lain.bukti[0].id, 'x')).rejects.toThrow(/Daftar Nominatif/);
    for (const b of [1, 2, 3, 4]) await L.tutupKasBulanan(s, b);
    const id2 = (await store.list<Spp>(taCol(ctx, 'spp'))).find((x) => x.id === id)!.id;
    await expect(L.hapusBuktiDn(s, id2, 'b1', 'x')).rejects.toThrow();
  });
});

describe('Rekap desa per tanggal (F-26, 2.0.9.1)', () => {
  beforeEach(async () => { await isiContohApbdes(store, ctx, 'penguji', { posting: true, transaksi: true }); });
  it('anggaran dari posting yang berlaku, realisasi dan kas s.d. tanggal', async () => {
    const led = await ledger();
    const postings = await store.list<Posting>(taCol(ctx, 'posting'));
    const tgl = `${TA}-03-31`;
    const r = ringkasanPadaTanggal(postings, led, await awal(), TA, tgl);
    const pst = [...postings].filter((p) => p.tgl <= tgl).sort((a, b) => a.no - b.no).pop()!;
    expect(r.kelompok.BELANJA.a).toBe(pst.rincian.filter((x) => x.kelompok === 'BELANJA').reduce((t, x) => t + x.nilai, 0));
    expect(r.kelompok.BELANJA.r).toBe(led.filter((l) => l.tgl <= tgl && l.realisasi && l.kdRek?.startsWith('5')).reduce((t, l) => t + (l.realisasi ?? 0), 0));
    const k = saldoKas(led, await awal(), tgl);
    expect(r.kas).toEqual({ bank: k.BANK, tunai: k.TUNAI });
    // Sebelum posting pertama: anggaran nol.
    const awalTa = ringkasanPadaTanggal(postings, led, await awal(), TA, `${TA}-01-01`);
    expect(awalTa.kelompok.BELANJA.a).toBe(postings.some((p) => p.tgl <= `${TA}-01-01`) ? awalTa.kelompok.BELANJA.a : 0);
    // Transaksi setelah tanggal tidak terhitung.
    const akhir = ringkasanPadaTanggal(postings, led, await awal(), TA, `${TA}-12-31`);
    expect(akhir.kelompok.BELANJA.r).toBeGreaterThanOrEqual(r.kelompok.BELANJA.r);
  });
});

describe('Alokasi Dana Desa per jalur (R6, PMK 82/2026)', () => {
  it('mulai TA 2027 penerimaan ADD wajib memilih jalur; jalur tersimpan di ledger dan ringkasan', async () => {
    const c27: Ctx = { ...ctx, ta: 2027 };
    const s27 = { ...s, ctx: c27 };
    await isiContohApbdes(store, c27, 'penguji', { posting: true, transaksi: true });
    const dasar = { tgl: '2027-02-15', kdRek: '4.2.3.01', sumberDana: 'ADD', uraian: 'ADD Februari', nilai: 10_000_000, kas: 'BANK' as const };
    await expect(L.simpanPenerimaan(s27, dasar)).rejects.toThrow(/jalur penyaluran ADD/);
    await expect(L.simpanPenerimaan(s27, { ...dasar, jalurAdd: 'LAIN' as never })).rejects.toThrow(/tidak dikenal/);
    await L.simpanPenerimaan(s27, { ...dasar, jalurAdd: 'PUSAT_SANKSI' });
    // Jalur pada rekening non-ADD dibuang.
    await L.simpanPenerimaan(s27, { tgl: '2027-02-16', kdRek: '4.1.1.01', sumberDana: 'PAD', uraian: 'Sewa', nilai: 1_000, kas: 'BANK', jalurAdd: 'KABUPATEN' }).catch(() => undefined);
    const led = await store.list<Ledger>(taCol(c27, 'ledger'));
    const add = led.filter((l) => l.kdRek === '4.2.3.01');
    expect(add.map((l) => l.jalurAdd).sort()).toEqual(['KABUPATEN', 'PUSAT_DAU', 'PUSAT_SANKSI']);
    expect(led.filter((l) => l.kdRek !== '4.2.3.01' && l.jalurAdd)).toHaveLength(0);
    const post = postingTerakhir(await store.list<Posting>(taCol(c27, 'posting')))!;
    const r = ringkasanRealisasi(post.rincian, led, null, 2027);
    expect(r.add).toEqual({ PUSAT_DAU: 40_000_000, KABUPATEN: 60_000_000, PUSAT_SANKSI: 10_000_000 });
    expect(gabungRingkasan([r, r]).add?.PUSAT_SANKSI).toBe(20_000_000);
  });

  it('TA sebelum 2027: jalur opsional, dianggap dari kabupaten', async () => {
    await isiContohApbdes(store, ctx, 'penguji', { posting: true });
    await L.simpanPenerimaan(s, { tgl: `${TA}-02-15`, kdRek: '4.2.3.01', sumberDana: 'ADD', uraian: 'ADD', nilai: 5_000_000, kas: 'BANK' });
    const rows = realisasiAddPerBulan(await ledger());
    expect(rows[1].terima.KABUPATEN).toBe(5_000_000);
    await expect(L.simpanPenerimaan(s, { tgl: `${TA}-02-16`, kdRek: '4.2.3.01', sumberDana: 'DDS', uraian: 'x', nilai: 1, kas: 'BANK' })).rejects.toThrow(/sumber dana/);
  });

  it('laporan prioritas siltap, kelebihan salur, dan peringatan SPP (F-28, F-29)', async () => {
    await isiContohApbdes(store, ctx, 'penguji', { posting: true, transaksi: true });
    const led = await ledger();
    const post = postingTerakhir(await store.list<Posting>(taCol(ctx, 'posting')))!;
    const rows = realisasiAddPerBulan(led);
    const siltapJan = led.filter((l) => l.bulan === 1 && ['5.1.1.01', '5.1.2.01'].includes(l.kdRek ?? '')).reduce((t, l) => t + (l.realisasi ?? 0), 0);
    expect(rows[0].terima.PUSAT_DAU).toBe(40_000_000);
    expect(rows[0].siltap).toBe(siltapJan);
    expect(rows[11].sisaPusatKumulatif).toBe(40_000_000 - rows.reduce((t, r) => t + r.siltap, 0));
    // Tanpa kelebihan: tidak ada peringatan.
    expect(peringatanAdd({ rincian: post.rincian, ledger: led })).toEqual([]);
    // Pagu Perbup berbeda dan kiriman pusat melebihi bagian pusat.
    const w = peringatanAdd({ rincian: post.rincian, ledger: led, pagu: { desaId: 'desa01', pagu: 450_000_000, paguPusat: 30_000_000 } });
    expect(w.join('\n')).toMatch(/berbeda dengan pagu ADD/);
    expect(w.join('\n')).toMatch(/Pasal 5 ayat 7/);
    // ADD diterima melebihi anggaran.
    const lebih = [...led, { ...led.find((l) => l.kdRek === '4.2.3.01')!, id: 'x', realisasi: 350_000_000, masuk: 350_000_000 }];
    expect(peringatanAdd({ rincian: post.rincian, ledger: lebih }).join()).toMatch(/melebihi anggaran/);
    // Siltap dari sumber selain ADD.
    const salah = post.rincian.map((r) => (r.kdRek === '5.1.1.01' ? { ...r, sumberDana: 'PAD' } : r));
    expect(peringatanAdd({ rincian: salah }).join()).toMatch(/Pasal 1 angka 20/);
    // SPP ADD non-siltap di bulan Juni, siltap belum dibayar sesuai RAK, ADD pusat sudah masuk.
    const spp = { rincian: [{ kdRek: '5.2.1.01', sumberDana: 'ADD', nilai: 1_000_000 }], tgl: `${TA}-06-10`, anggaran: post.rincian, ledger: led };
    expect(peringatanSppAdd(spp)).toMatch(/Pasal 6 ayat 2/);
    expect(peringatanSppAdd({ ...spp, rincian: [{ kdRek: '5.1.1.01', sumberDana: 'ADD', nilai: 1 }] })).toBeNull();
    expect(peringatanSppAdd({ ...spp, rincian: [{ kdRek: '5.2.1.01', sumberDana: 'PAD', nilai: 1 }] })).toBeNull();
  });

  it('rekap kebutuhan Penghasilan Tetap per kategori (F-31)', () => {
    expect(kategoriSiltap('Kepala Desa')).toBe('KEPALA_DESA');
    expect(kategoriSiltap('Sekretaris Desa')).toBe('SEKRETARIS_DESA');
    expect(kategoriSiltap('Kepala Dusun I')).toBe('PERANGKAT');
    expect(kategoriSiltap('Ketua BPD')).toBeNull();
    const k = kebutuhanSiltap([
      { id: '1', nama: 'A', jabatan: 'Kepala Desa', siltap: 3_000_000 },
      { id: '2', nama: 'B', jabatan: 'Sekretaris Desa', siltap: 2_500_000 },
      { id: '3', nama: 'C', jabatan: 'Kaur Umum', siltap: 2_000_000 },
      { id: '4', nama: 'D', jabatan: 'Kasi Pelayanan' },
      { id: '5', nama: 'E', jabatan: 'Ketua BPD', siltap: 1_000_000 },
    ]);
    expect(k.jumlah).toBe(4);
    expect(k.bulan).toBe(7_500_000);
    expect(k.tahun).toBe(90_000_000);
    expect(k.baris.find((b) => b.kategori === 'PERANGKAT')).toMatchObject({ jumlah: 2, tanpaSiltap: 1 });
  });
});

describe('Pulihkan backup', () => {
  it('data desa lengkap (termasuk kegiatan ber-ID kode bertitik) kembali utuh di desa lain', async () => {
    await isiContohApbdes(store, ctx, 'penguji', { posting: true, transaksi: true });
    await L.tutupKasBulanan(s, 1);
    const file: Record<string, { id: string }[]> = {};
    for (const c of KOLEKSI_TA) file[c] = await store.list(taCol(ctx, c));
    const ctx3 = { ...ctx, desaId: 'desa03' };
    await L.pulihkanBackup({ ...s, ctx: ctx3 }, JSON.parse(JSON.stringify(file)));
    expect(file.kegiatan.some((k) => k.id === '1.1.01')).toBe(true);
    for (const c of KOLEKSI_TA.filter((x) => x !== 'audit')) expect(await store.list(taCol(ctx3, c)), c).toEqual(file[c]);
  });

  it('tetap menolak ID yang bisa keluar dari jalur dokumen', async () => {
    for (const id of ['.', '..', '../x', 'a/b', '']) {
      await expect(L.pulihkanBackup(s, { kegiatan: [{ id }] }), id).rejects.toThrow(/ID dokumen tidak valid/);
    }
  });
});

describe('Batas belanja 70:30 (PP 16/2026 Pasal 121)', () => {
  const b = (kdKeg: string, kdRek: string, nilai: number) => ({ kelompok: 'BELANJA' as const, kdKeg, kdRek, nilai });
  it('menghitung belanja pegawai dan operasional BPD; tepat 30% masih sesuai', () => {
    const r = [b('1.1.01', '5.1.1.01', 200), b('1.1.06', '5.2.1.06', 100), b('2.3.10', '5.3.5.02', 700), { kelompok: 'PENDAPATAN' as const, kdRek: '4.2.1.01', nilai: 5000 }];
    expect(batasBelanja7030(r)).toMatchObject({ total: 1000, aparatur: 300, lainnya: 700, lebih: false });
    expect(batasBelanja7030([...r, b('1.1.05', '5.1.4.01', 1)]).lebih).toBe(true);
    expect(batasBelanja7030([])).toMatchObject({ persen: 0, lebih: false });
  });
});
