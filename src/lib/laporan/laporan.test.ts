import { pasanganPerubahan } from '../keuangan';
import { describe, expect, it } from 'vitest';
import { isiContohApbdes, konfigurasiDefault, seedDemo, DEMO_PEMDA } from '../seed';
import { createLocalStore } from '../store/local';
import type { Ctx } from '../paths';
import * as L from '../layanan';
import { hitungNeraca, neracaAwal, surplusKekayaan, totalAnggaran } from '../keuangan';
import type { Desa, RincianAnggaran, Spp } from '../types';
import { DAFTAR_LAPORAN, buatLaporan, dasarHukumSpp, nomorPeraturan, pelaksanaKeg } from './generator';
import type { DataLap } from './data';
import { DASAR_HUKUM_PERDES_LAMA } from '../referensi';
import { definisiPdf } from './pdf';

// ambilData memakai store global; di sini kita susun DataLap memakai store lokal pengujian.
async function data(): Promise<DataLap> {
  const store = createLocalStore({ persist: false });
  const ta = 2026;
  await seedDemo(store, ta);
  const ctx: Ctx = { pemdaId: DEMO_PEMDA, desaId: 'desa01', ta };
  await isiContohApbdes(store, ctx, 'uji', { posting: true, transaksi: true });
  // Perubahan APBDes: pendapatan dan belanja masing-masing bertambah 5 jt di bulan Desember.
  const s = { store, ctx, oleh: 'uji' };
  const rinc = await store.list<RincianAnggaran>(`pemda/${DEMO_PEMDA}/desa/desa01/ta/${ta}/rincian`);
  for (const kel of ['PENDAPATAN', 'BELANJA'] as const) {
    const r = rinc.find((x) => x.kelompok === kel)!;
    await L.simpanRincian(s, { ...r, rab: [...r.rab, { uraian: 'Tambahan perubahan', volume: 1, satuan: 'Ls', harga: 5_000_000 }], rak: r.rak.map((x, i) => (i === 11 ? x + 5_000_000 : x)) });
  }
  await L.postingApbdes(s, { jenis: 'PERUBAHAN', tgl: `${ta}-09-01`, dasarHukum: `2 Tahun ${ta}`, tglDasarHukum: `${ta}-08-30` }, []);
  const t = await L.simpanTemuan(s, { tgl: `${ta}-03-10`, refJenis: 'umum', kategori: 'PAJAK', tingkat: 'SEDANG', uraian: 'PPh 21 terlambat disetor', nilai: 150_000 });
  await L.tanggapiTemuan(s, t.id, { teks: 'Sudah disetor 15 Maret' });
  const { ambilDataDari } = await import('./data');
  const desa = (await store.get<Desa>(`pemda/${DEMO_PEMDA}/desa/desa01`))!;
  return ambilDataDari(store, ctx, desa, konfigurasiDefault());
}

describe('laporan', () => {
  it('realisasi ADD per jalur dan kebutuhan Penghasilan Tetap (R6, PMK 82/2026)', async () => {
    const d = await data();
    const l = buatLaporan('realisasiAdd', d, {});
    const t = l.blok.find((b) => b.jenis === 'tabel') as { baris: { sel: unknown[] }[] };
    expect(t.baris).toHaveLength(13);
    expect(t.baris[12].sel.slice(1, 5)).toEqual([40_000_000, 60_000_000, 0, 100_000_000]);
    const bku = buatLaporan('bku', d, { bulan: 1 });
    expect(JSON.stringify(bku.blok)).toMatch(/ADD Pusat – potongan DAU bulanan/);
    const k = buatLaporan('kebutuhanSiltap', d, {});
    const tk = k.blok.find((b) => b.jenis === 'tabel') as { baris: { sel: unknown[] }[] };
    expect(tk.baris.at(-1)!.sel).toEqual(['Jumlah', 6, 15_500_000, 186_000_000]);
  });

  it('kuitansi beberapa SPP sekaligus dalam satu dokumen (F-20)', async () => {
    const d = await data();
    const ss = d.spp.filter((x) => x.bukti?.length).slice(0, 3);
    const l = buatLaporan('kuitansi', d, { sppIds: ss.map((x) => x.id) });
    expect(l.blok.filter((b) => b.jenis === 'halaman')).toHaveLength(ss.length - 1);
    expect(l.namaFile).toBe(`Kuitansi_${ss.length}_SPP`);
  });

  it('RAK Perubahan: semula/menjadi per bulan, baris jumlah kumulatif dari Januari (F-25)', async () => {
    const d = await data();
    const pp = pasanganPerubahan(d.postings)!;
    const l = buatLaporan('rakPerubahan', d, {});
    const t = l.blok.find((b) => b.jenis === 'tabel' && b.judul === 'Belanja') as { baris: { sel: unknown[] }[] };
    expect(t.baris).toHaveLength(13);
    const jml = (rs: typeof pp.semula.rincian) => rs.filter((x) => x.kelompok === 'BELANJA').reduce((a, x) => a + x.rak.reduce((u, v) => u + v, 0), 0);
    expect(t.baris[12].sel.slice(4)).toEqual([jml(pp.semula.rincian), jml(pp.menjadi.rincian), jml(pp.menjadi.rincian) - jml(pp.semula.rincian)]);
    // Kumulatif Maret = Januari + Februari + Maret.
    expect(t.baris[2].sel[5]).toBe([0, 1, 2].reduce((a, i) => a + (t.baris[i].sel[2] as number), 0));
  });

  it('SPP-1 mengutip Perdes/Perkades yang berlaku pada tanggal SPP dan SPP-2 memuat jabatan pelaksana (F-21, F-22)', async () => {
    const d = await data();
    expect(nomorPeraturan('Perdes No. 1 Tahun 2026')).toBe('1 Tahun 2026');
    expect(nomorPeraturan('Nomor 3 Tahun 2026')).toBe('3 Tahun 2026');
    const awal = dasarHukumSpp(d, '2026-03-01');
    expect(awal.perdes).toMatchObject({ no: '1 Tahun 2026', perubahan: false });
    expect(awal.teks).toMatch(/^Peraturan Desa Nomor 1 Tahun 2026 tanggal 2 Januari 2026 tentang APBDes .* Peraturan Kepala Desa Nomor 1 Tahun 2026 .* Penjabaran APBDes/);
    const ubah = dasarHukumSpp(d, '2026-10-01');
    expect(ubah.perdes).toMatchObject({ no: '2 Tahun 2026', tgl: '2026-08-30', perubahan: true });
    expect(ubah.teks).toMatch(/tentang Perubahan APBDes/);
    expect(pelaksanaKeg(d, '1.1.01')).toMatchObject({ jabatan: 'Kaur Umum', ttd: 'Pelaksana Kegiatan (Kaur Umum)' });
    const s = d.spp.find((x) => x.kdKeg === '1.1.01')!;
    const l2 = buatLaporan('spp2', d, { sppId: s.id });
    const ttd = l2.blok.find((b) => b.jenis === 'ttd') as { kolom: { jabatan: string }[] };
    expect(ttd.kolom[0].jabatan).toBe('Pelaksana Kegiatan (Kaur Umum)');
    const l1 = buatLaporan('spp1', d, { sppId: s.id });
    expect(JSON.stringify(l1.blok)).toMatch(/Akumulasi SPP s\.d\. sebelumnya/);
  });

  it('daftar temuan memuat tanggapan desa dan status', async () => {
    const d = await data();
    const l = buatLaporan('temuan', d, {});
    const tabel = l.blok.find((b) => b.jenis === 'tabel') as { baris: { sel: unknown[] }[] };
    expect(tabel.baris).toHaveLength(1);
    expect(tabel.baris[0].sel[3]).toMatch(/PPh 21 terlambat/);
    expect(tabel.baris[0].sel[5]).toBe(150_000);
    expect(tabel.baris[0].sel[6]).toMatch(/Sudah disetor 15 Maret/);
    expect(tabel.baris[0].sel[7]).toBe('Ditanggapi');
  });

  it('semua laporan dapat disusun dan dibuat definisi PDF-nya', async () => {
    const d = await data();
    const spp = d.spp[0] as Spp;
    for (const def of DAFTAR_LAPORAN) {
      const l = buatLaporan(def.kode, d, { bulan: 12, semester: 2, sppId: spp.id, kdKeg: '1.1.01' });
      expect(l.blok.length, def.kode).toBeGreaterThan(0);
      const doc = definisiPdf(l, 'F4');
      expect(doc.content).toBeTruthy();
    }
  });

  it('LRA: baris SILPA tahun berjalan konsisten dengan saldo kas', async () => {
    const d = await data();
    const l = buatLaporan('lra', d, { semester: 2 });
    const tabel = l.blok.find((b) => b.jenis === 'tabel');
    if (tabel?.jenis !== 'tabel') throw new Error('tabel tidak ada');
    const silpa = tabel.baris.find((b) => b.sel[1] === 'SILPA/SiLPA TAHUN BERJALAN')!;
    expect(silpa.sel[2]).toBe(0); // anggaran seimbang
    // realisasi: pendapatan 100 jt − belanja 6,2 jt + SiLPA 20 jt = 113,8 jt
    expect(silpa.sel[3]).toBe(113_800_000);
    // = saldo kas akhir (112,88 jt bank + 1 jt tunai) − pajak belum disetor (80 rb)
    expect(113_880_000 - 80_000).toBe(silpa.sel[3]);
  });

  it('BKU: saldo akhir sama dengan saldo kas bank + tunai', async () => {
    const d = await data();
    const l = buatLaporan('bku', d, { bulan: 12 });
    const t = l.blok[0];
    if (t.jenis !== 'tabel') throw new Error();
    const akhir = t.baris[t.baris.length - 1].sel.at(-1);
    expect(akhir).toBe(113_880_000);
  });

  it('SPP belum dicairkan diberi watermark DRAFT', async () => {
    const d = await data();
    d.spp = d.spp.map((s) => ({ ...s, status: 'DISETUJUI' as const }));
    expect(buatLaporan('spp1', d, { sppId: d.spp[0].id }).draft).toBe(true);
  });

  it('neraca saldo seimbang', async () => {
    const d = await data();
    const l = buatLaporan('neracaSaldo', d, { bulan: 12 });
    const t = l.blok[0];
    if (t.jenis !== 'tabel') throw new Error();
    const j = t.baris[t.baris.length - 1].sel;
    expect(j[2]).toBe(j[3]);
  });

  it('Laporan Kekayaan Milik Desa: seimbang, kas = BKU, perubahan kekayaan = realisasi', async () => {
    const d = await data();
    const n = hitungNeraca(d.ledger, d.saldoAwal);
    expect(n.totalAset).toBe(n.totalKewajiban + n.kekayaanBersih);
    expect(n.kasBank + n.kasTunai).toBe(113_880_000); // sama dengan saldo akhir BKU
    expect(n.utangPajak).toBe(80_000);
    expect(n.kekayaanBersih - neracaAwal(d.saldoAwal).kekayaanBersih).toBe(surplusKekayaan(d.ledger).perubahan);
    const l = buatLaporan('neraca', d, { bulan: 12 });
    const t = l.blok[0];
    if (t.jenis !== 'tabel') throw new Error();
    const aset = t.baris.find((b) => b.sel[1] === 'JUMLAH ASET')!.sel[2];
    const pasiva = t.baris.find((b) => b.sel[1] === 'JUMLAH KEWAJIBAN DAN KEKAYAAN BERSIH')!.sel[2];
    expect(aset).toBe(pasiva);
  });

  it('Perubahan APBDes: kolom menjadi = posting perubahan, selisih = menjadi − semula', async () => {
    const d = await data();
    const l = buatLaporan('apbdesPerubahan', d);
    const t = l.blok.find((b) => b.jenis === 'tabel');
    if (t?.jenis !== 'tabel') throw new Error();
    const bel = t.baris.find((b) => b.sel[1] === 'JUMLAH BELANJA')!.sel;
    expect(bel[3]).toBe(totalAnggaran(d.posting!.rincian).belanja);
    expect(bel[4]).toBe(5_000_000);
    expect(Number(bel[3]) - Number(bel[2])).toBe(5_000_000);
  });

  it('Perdes APBDes memuat batang tubuh, dasar hukum, dan lampiran', async () => {
    const d = await data();
    const l = buatLaporan('perdesApbdes', d);
    const teks = l.blok.filter((b) => b.jenis === 'teks').map((b) => (b.jenis === 'teks' ? b.teks : ''));
    expect(teks).toContain('MEMUTUSKAN:');
    expect(teks.some((x) => x.startsWith('PERATURAN DESA'))).toBe(true);
    expect(l.blok.some((b) => b.jenis === 'kv' && b.pasangan[0][1].includes('Nomor 20 Tahun 2018'))).toBe(true);
    expect(l.blok.some((b) => b.jenis === 'halaman')).toBe(true);
    const pr = buatLaporan('perdesPerubahan', d);
    expect(pr.blok.some((b) => b.jenis === 'tabel' && b.kolom.some((k) => k.judul === 'Semula'))).toBe(true);
  });
});

describe('PP 16/2026', () => {
  type Tabel = { baris: { sel: (string | number | null)[] }[] };
  const tabel = (d: DataLap, bulan: number) => (buatLaporan('lraBulanan', d, { bulan }).blok.find((b) => b.jenis === 'tabel') as Tabel).baris;
  const baris = (d: DataLap, bulan: number, nama: string) => tabel(d, bulan).find((b) => b.sel[1] === nama)!.sel;

  it('laporan bulanan: s.d. bulan lalu + bulan ini = s.d. bulan ini, dan bersambung antarbulan', async () => {
    const d = await data();
    // Januari: SPP Kades 4 jt; Februari: ATK 2,2 jt.
    expect(baris(d, 1, 'JUMLAH BELANJA').slice(3, 6)).toEqual([0, 4_000_000, 4_000_000]);
    expect(baris(d, 2, 'JUMLAH BELANJA').slice(3, 6)).toEqual([4_000_000, 2_200_000, 6_200_000]);
    for (const b of tabel(d, 2)) if (b.sel.length > 2) expect((b.sel[3] as number) + (b.sel[4] as number)).toBe(b.sel[5]);
    const lra = (buatLaporan('lra', d, { semester: 2 }).blok[0] as Tabel).baris.find((b) => b.sel[1] === 'JUMLAH BELANJA')!.sel;
    expect(baris(d, 12, 'JUMLAH BELANJA')[5]).toBe(lra[3]);
  });

  it('laporan bulanan memakai anggaran yang berlaku pada bulan itu', async () => {
    const d = await data();
    const agustus = baris(d, 8, 'JUMLAH BELANJA')[2] as number;
    expect(baris(d, 9, 'JUMLAH BELANJA')[2]).toBe(agustus + 5_000_000);
  });

  it('realisasi di luar posting bulan itu tetap tampil, dan DRAFT sampai kas ditutup', async () => {
    const d = await data();
    const l0 = d.ledger.find((l) => l.jenis === 'BELANJA')!;
    d.ledger = [...d.ledger, { ...l0, id: 'x', kdRek: '5.2.4.01', keluar: 100, realisasi: 100 }];
    expect(tabel(d, 1).find((b) => b.sel[0] === '5.2.4.01')!.sel.slice(2, 6)).toEqual([0, 0, 100, 100]);
    expect(buatLaporan('lraBulanan', d, { bulan: 1 }).draft).toBe(true);
    d.penutupan = [{ id: '01', bulan: 1, tgl: '', saldoBank: 0, saldoTunai: 0, oleh: 'x' }];
    expect(buatLaporan('lraBulanan', d, { bulan: 1 }).draft).toBe(false);
  });

  it('dasar hukum Perdes mengikuti tanggal penetapan; daftar kabupaten diutamakan', async () => {
    const d = await data();
    const teks = (kode: string) => JSON.stringify(buatLaporan(kode, d).blok);
    // Perdes awal 2 Januari 2026 → PP 43/2014; Perdes Perubahan 30 Agustus 2026 → PP 16/2026.
    expect(teks('perdesApbdes')).toContain('Nomor 43 Tahun 2014');
    expect(teks('perdesPerubahan')).toContain('Peraturan Pemerintah Nomor 16 Tahun 2026');
    expect(teks('perdesPerubahan')).not.toContain('Nomor 43 Tahun 2014');
    // Salinan daftar bawaan lama yang tersimpan di konfigurasi ikut diperbarui; daftar khusus dipakai apa adanya.
    d.konfig = { ...d.konfig, dasarHukumPerdes: [...DASAR_HUKUM_PERDES_LAMA] };
    expect(teks('perdesPerubahan')).toContain('Nomor 16 Tahun 2026');
    d.konfig = { ...d.konfig, dasarHukumPerdes: ['Perbup Contoh Nomor 1'] };
    expect(teks('perdesPerubahan')).toContain('Perbup Contoh Nomor 1');
    expect(teks('perdesPerubahan')).not.toContain('Nomor 16 Tahun 2026');
  });
});
