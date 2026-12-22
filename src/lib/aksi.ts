// Pintu tulis untuk halaman: tanda tangan sama dengan layanan.ts.
// Mode Firebase → aksi dijalankan Cloud Function `layanan` (validasi sisa pagu/saldo/kunci di server,
// klien tidak berhak menulis ledger). Mode lokal & pengujian → layanan.ts dipanggil langsung.
import * as L from './layanan';
import type { NamaAksi } from './rpc';

export type { Sesi } from './layanan';

type Fn = (s: L.Sesi, ...args: never[]) => Promise<unknown>;

function lewat<K extends NamaAksi>(nama: K): (typeof L)[K] {
  const lokal = L[nama] as unknown as Fn;
  const f = async (s: L.Sesi, ...args: unknown[]) => {
    if (s.store.panggil) return s.store.panggil('layanan', { aksi: nama, ctx: s.ctx, args });
    return lokal(s, ...(args as never[]));
  };
  return f as unknown as (typeof L)[K];
}

export const simpanRincian = lewat('simpanRincian');
export const simpanRak = lewat('simpanRak');
export const buatSilpaOtomatis = lewat('buatSilpaOtomatis');
export const ambilPembiayaanRkp = lewat('ambilPembiayaanRkp');
export const postingApbdes = lewat('postingApbdes');
export const batalPostingTerakhir = lewat('batalPostingTerakhir');
export const simpanPenerimaan = lewat('simpanPenerimaan');
export const hapusTransaksi = lewat('hapusTransaksi');
export const simpanSpp = lewat('simpanSpp');
export const hapusSpp = lewat('hapusSpp');
export const verifikasiSpp = lewat('verifikasiSpp');
export const setujuiSpp = lewat('setujuiSpp');
export const cairkanSpp = lewat('cairkanSpp');
export const batalCairSpp = lewat('batalCairSpp');
export const hapusBuktiDn = lewat('hapusBuktiDn');
export const spjPanjar = lewat('spjPanjar');
export const simpanSetorPajak = lewat('simpanSetorPajak');
export const simpanMutasi = lewat('simpanMutasi');
export const simpanPengembalian = lewat('simpanPengembalian');
export const tutupKasBulanan = lewat('tutupKasBulanan');
export const bukaTutupKas = lewat('bukaTutupKas');
export const kunciPenutupan = lewat('kunciPenutupan');
export const simpanSaldoAwal = lewat('simpanSaldoAwal');
export const simpanJurnal = lewat('simpanJurnal');
export const postingJurnal = lewat('postingJurnal');
export const hapusJurnal = lewat('hapusJurnal');
export const pulihkanBackup = lewat('pulihkanBackup');
export const cekTutupBuku = lewat('cekTutupBuku');
export const perbaruiRingkasan = lewat('perbaruiRingkasan');
export const tutupBuku = lewat('tutupBuku');
export const batalTutupBuku = lewat('batalTutupBuku');
export const simpanTemuan = lewat('simpanTemuan');
export const tanggapiTemuan = lewat('tanggapiTemuan');
export const tutupTemuan = lewat('tutupTemuan');
export const hapusTemuan = lewat('hapusTemuan');
