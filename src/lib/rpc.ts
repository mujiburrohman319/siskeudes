// Pintu layanan di server: daftar aksi yang boleh dipanggil klien, izin per peran, dan pemeriksaan input.
// Dipakai Cloud Function `layanan` (functions/src/index.ts) dan diuji di rpc.test.ts dengan store lokal.
// Aturan bisnisnya tetap di layanan.ts; berkas ini hanya memutuskan SIAPA boleh memanggil APA,
// dan mengganti parameter yang seharusnya ditentukan kabupaten (kontrol RAK, kegiatan wajib) dari konfigurasi.
import * as L from './layanan';
import { P, type Ctx } from './paths';
import { AKSI_SPP, ROLE_ADMIN, ROLE_PENGAWAS, ROLE_TULIS_DESA } from './peran';
import type { KonfigurasiKab, Role, UserProfile } from './types';

/** Galat yang pesannya aman ditampilkan ke pengguna (diterjemahkan ke HttpsError di Cloud Function). */
export class GalatLayanan extends Error {
  constructor(public kode: 'permission-denied' | 'invalid-argument' | 'not-found', pesan: string) {
    super(pesan);
  }
}

/** 'awas' = pemeriksa (APIP, kecamatan untuk desanya, admin kab); tidak memerlukan hak tulis desa. */
type Izin = 'tulis' | 'admin' | 'awas' | Role[];
type Args = unknown[];
interface Def {
  izin: Izin;
  jalankan: (s: L.Sesi, a: Args, k: KonfigurasiKab) => Promise<unknown>;
}

// Parameter kedua dst. dari setiap fungsi layanan (tanpa Sesi), untuk casting argumen dari klien.
type P1<F> = F extends (s: L.Sesi, a: infer A, ...r: never[]) => unknown ? A : never;
type P2<F> = F extends (s: L.Sesi, a: never, b: infer B, ...r: never[]) => unknown ? B : never;
type P3<F> = F extends (s: L.Sesi, a: never, b: never, c: infer C, ...r: never[]) => unknown ? C : never;
const a1 = <F>(a: Args) => a[0] as P1<F>;
const a2 = <F>(a: Args) => a[1] as P2<F>;
const a3 = <F>(a: Args) => a[2] as P3<F>;

export const DAFTAR_AKSI = {
  simpanRincian: { izin: 'tulis', jalankan: (s, a) => L.simpanRincian(s, a1<typeof L.simpanRincian>(a)) },
  simpanRak: { izin: 'tulis', jalankan: (s, a) => L.simpanRak(s, a1<typeof L.simpanRak>(a), a2<typeof L.simpanRak>(a)) },
  ambilPembiayaanRkp: { izin: 'tulis', jalankan: (s) => L.ambilPembiayaanRkp(s) },
  buatSilpaOtomatis: { izin: 'tulis', jalankan: (s, a) => L.buatSilpaOtomatis(s, a1<typeof L.buatSilpaOtomatis>(a)) },
  // Kegiatan wajib diambil dari konfigurasi kabupaten, bukan dari klien.
  postingApbdes: { izin: 'tulis', jalankan: (s, a, k) => L.postingApbdes(s, a1<typeof L.postingApbdes>(a), k.kegiatanWajib ?? [], !!k.kontrolRkp) },
  batalPostingTerakhir: { izin: 'tulis', jalankan: (s) => L.batalPostingTerakhir(s) },
  simpanPenerimaan: { izin: 'tulis', jalankan: (s, a) => L.simpanPenerimaan(s, a1<typeof L.simpanPenerimaan>(a)) },
  hapusTransaksi: { izin: 'tulis', jalankan: (s, a) => L.hapusTransaksi(s, a1<typeof L.hapusTransaksi>(a), a2<typeof L.hapusTransaksi>(a)) },
  // Kontrol RAK diambil dari konfigurasi kabupaten, bukan dari klien.
  simpanSpp: { izin: AKSI_SPP.buat, jalankan: (s, a, k) => L.simpanSpp(s, a1<typeof L.simpanSpp>(a), k.kontrolRAK !== false) },
  hapusSpp: { izin: AKSI_SPP.buat, jalankan: (s, a) => L.hapusSpp(s, a1<typeof L.hapusSpp>(a)) },
  verifikasiSpp: { izin: AKSI_SPP.verifikasi, jalankan: (s, a) => L.verifikasiSpp(s, a1<typeof L.verifikasiSpp>(a), a2<typeof L.verifikasiSpp>(a), a3<typeof L.verifikasiSpp>(a)) },
  setujuiSpp: { izin: AKSI_SPP.setujui, jalankan: (s, a) => L.setujuiSpp(s, a1<typeof L.setujuiSpp>(a), a2<typeof L.setujuiSpp>(a), a3<typeof L.setujuiSpp>(a)) },
  cairkanSpp: { izin: AKSI_SPP.cairkan, jalankan: (s, a) => L.cairkanSpp(s, a1<typeof L.cairkanSpp>(a), a2<typeof L.cairkanSpp>(a)) },
  batalCairSpp: { izin: AKSI_SPP.cairkan, jalankan: (s, a) => L.batalCairSpp(s, a1<typeof L.batalCairSpp>(a)) },
  hapusBuktiDn: { izin: AKSI_SPP.cairkan, jalankan: (s, a) => L.hapusBuktiDn(s, a1<typeof L.hapusBuktiDn>(a), a2<typeof L.hapusBuktiDn>(a), a3<typeof L.hapusBuktiDn>(a)) },
  spjPanjar: { izin: AKSI_SPP.spj, jalankan: (s, a) => L.spjPanjar(s, a1<typeof L.spjPanjar>(a), a2<typeof L.spjPanjar>(a)) },
  simpanSetorPajak: { izin: 'tulis', jalankan: (s, a) => L.simpanSetorPajak(s, a1<typeof L.simpanSetorPajak>(a)) },
  simpanMutasi: { izin: 'tulis', jalankan: (s, a) => L.simpanMutasi(s, a1<typeof L.simpanMutasi>(a)) },
  simpanPengembalian: { izin: 'tulis', jalankan: (s, a) => L.simpanPengembalian(s, a1<typeof L.simpanPengembalian>(a)) },
  tutupKasBulanan: { izin: 'tulis', jalankan: (s, a) => L.tutupKasBulanan(s, a1<typeof L.tutupKasBulanan>(a)) },
  bukaTutupKas: { izin: 'tulis', jalankan: (s, a) => L.bukaTutupKas(s, a1<typeof L.bukaTutupKas>(a)) },
  kunciPenutupan: { izin: 'admin', jalankan: (s, a) => L.kunciPenutupan(s, a1<typeof L.kunciPenutupan>(a), a2<typeof L.kunciPenutupan>(a), a3<typeof L.kunciPenutupan>(a)) },
  simpanSaldoAwal: { izin: 'tulis', jalankan: (s, a) => L.simpanSaldoAwal(s, a1<typeof L.simpanSaldoAwal>(a)) },
  simpanJurnal: { izin: 'tulis', jalankan: (s, a) => L.simpanJurnal(s, a1<typeof L.simpanJurnal>(a)) },
  postingJurnal: { izin: 'tulis', jalankan: (s, a) => L.postingJurnal(s, a1<typeof L.postingJurnal>(a)) },
  hapusJurnal: { izin: 'tulis', jalankan: (s, a) => L.hapusJurnal(s, a1<typeof L.hapusJurnal>(a)) },
  perbaruiRingkasan: { izin: 'tulis', jalankan: (s) => L.perbaruiRingkasan(s) },
  cekTutupBuku: { izin: 'tulis', jalankan: (s) => L.cekTutupBuku(s) },
  tutupBuku: { izin: 'tulis', jalankan: (s) => L.tutupBuku(s) },
  batalTutupBuku: { izin: 'admin', jalankan: (s, a) => L.batalTutupBuku(s, a1<typeof L.batalTutupBuku>(a)) },
  simpanTemuan: { izin: 'awas', jalankan: (s, a) => L.simpanTemuan(s, a1<typeof L.simpanTemuan>(a)) },
  tutupTemuan: { izin: 'awas', jalankan: (s, a) => L.tutupTemuan(s, a1<typeof L.tutupTemuan>(a), a2<typeof L.tutupTemuan>(a), a3<typeof L.tutupTemuan>(a)) },
  hapusTemuan: { izin: 'awas', jalankan: (s, a) => L.hapusTemuan(s, a1<typeof L.hapusTemuan>(a)) },
  tanggapiTemuan: { izin: 'tulis', jalankan: (s, a) => L.tanggapiTemuan(s, a1<typeof L.tanggapiTemuan>(a), a2<typeof L.tanggapiTemuan>(a)) },
  pulihkanBackup: { izin: 'admin', jalankan: (s, a) => L.pulihkanBackup(s, a1<typeof L.pulihkanBackup>(a)) },
} satisfies Record<string, Def>;

export type NamaAksi = keyof typeof DAFTAR_AKSI;

const ID_AMAN = /^[A-Za-z0-9_-]{1,120}$/;
const TGL = /^\d{4}-\d{2}-\d{2}$/;

/** Periksa bentuk konteks desa-tahun dari klien. */
export function cekCtx(c: unknown): Ctx {
  const x = c as Partial<Ctx> | null;
  if (!x || typeof x.pemdaId !== 'string' || !ID_AMAN.test(x.pemdaId) || typeof x.desaId !== 'string' || !ID_AMAN.test(x.desaId)
    || !Number.isInteger(x.ta) || (x.ta as number) < 2000 || (x.ta as number) > 2100) {
    throw new GalatLayanan('invalid-argument', 'Konteks desa/tahun anggaran tidak valid.');
  }
  return { pemdaId: x.pemdaId, desaId: x.desaId, ta: x.ta as number };
}

/**
 * Pemeriksaan input umum untuk semua aksi: field internal (diawali "_") ditolak, ID dan tanggal
 * harus berformat benar, dan nilai uang harus bilangan bulat tidak negatif.
 */
export function cekInput(v: unknown, jalur = 'input', dalam = 0): void {
  if (dalam > 6) throw new GalatLayanan('invalid-argument', 'Struktur data terlalu dalam.');
  if (Array.isArray(v)) {
    if (v.length > 2000) throw new GalatLayanan('invalid-argument', `Daftar ${jalur} terlalu panjang.`);
    v.forEach((x, i) => cekInput(x, `${jalur}[${i}]`, dalam + 1));
    return;
  }
  if (!v || typeof v !== 'object') return;
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    if (k.startsWith('_')) throw new GalatLayanan('invalid-argument', `Field ${k} tidak boleh dikirim dari aplikasi.`);
    if (k === 'id' && x != null && (typeof x !== 'string' || !ID_AMAN.test(x))) throw new GalatLayanan('invalid-argument', `ID pada ${jalur} tidak valid.`);
    if (k === 'tgl' && x != null && (typeof x !== 'string' || !TGL.test(x))) throw new GalatLayanan('invalid-argument', `Tanggal pada ${jalur} harus berformat YYYY-MM-DD.`);
    if ((k === 'nilai' || k === 'harga') && x != null && (typeof x !== 'number' || !Number.isFinite(x) || x < 0 || (k === 'nilai' && !Number.isInteger(x)))) {
      throw new GalatLayanan('invalid-argument', `Nilai ${k} pada ${jalur} harus angka rupiah bulat tidak negatif.`);
    }
    cekInput(x, `${jalur}.${k}`, dalam + 1);
  }
}

/** Boleh menulis data desa ini? Sama dengan canWriteDesa() di firestore.rules. */
export function bolehTulisDesa(u: UserProfile, c: Ctx): boolean {
  if (u.aktif === false) return false;
  if (u.role === 'SUPERADMIN') return true;
  if (u.pemdaId !== c.pemdaId) return false;
  if (u.role === 'ADMIN_KAB' || u.role === 'DOSEN') return true;
  return u.desaId === c.desaId && ROLE_TULIS_DESA.includes(u.role);
}

/** Lempar GalatLayanan bila pengguna tidak boleh menjalankan aksi ini pada desa ini. */
export function periksaIzin(u: UserProfile | null | undefined, c: Ctx, aksi: string): Def {
  if (!u) throw new GalatLayanan('permission-denied', 'Akun Anda belum terhubung ke organisasi.');
  const def = (DAFTAR_AKSI as Record<string, Def>)[aksi];
  if (!def || !Object.prototype.hasOwnProperty.call(DAFTAR_AKSI, aksi)) throw new GalatLayanan('not-found', `Aksi "${aksi}" tidak dikenal.`);
  if (def.izin === 'awas') {
    if (u.aktif === false || !ROLE_PENGAWAS.includes(u.role) || (u.role !== 'SUPERADMIN' && u.pemdaId !== c.pemdaId)) {
      throw new GalatLayanan('permission-denied', 'Hanya pemeriksa (APIP, kecamatan, atau admin kabupaten) yang dapat mencatat temuan.');
    }
    return def;
  }
  if (!bolehTulisDesa(u, c)) throw new GalatLayanan('permission-denied', 'Anda tidak berhak mengubah data desa ini.');
  if (def.izin === 'admin' && !ROLE_ADMIN.includes(u.role)) throw new GalatLayanan('permission-denied', 'Hanya Admin Kabupaten yang dapat melakukan ini.');
  if (Array.isArray(def.izin) && !def.izin.includes(u.role)) throw new GalatLayanan('permission-denied', 'Peran Anda tidak berhak melakukan tahap ini.');
  return def;
}

/** Jalankan satu aksi layanan atas nama pengguna. Dipanggil Cloud Function setelah profil & konfigurasi dibaca. */
export async function jalankanAksi(
  inp: { store: L.Sesi['store']; profil: UserProfile | null | undefined; konfig: KonfigurasiKab; ctx: unknown; aksi: string; args: unknown },
): Promise<unknown> {
  const ctx = cekCtx(inp.ctx);
  const def = periksaIzin(inp.profil, ctx, inp.aksi);
  const args = Array.isArray(inp.args) ? inp.args : [];
  if (inp.aksi !== 'pulihkanBackup') cekInput(args, 'argumen');
  // Kecamatan hanya memeriksa desa di kecamatannya (sama dengan canReadDesa di firestore.rules).
  if (def.izin === 'awas' && inp.profil!.role === 'KECAMATAN') {
    const desa = await inp.store.get<{ kecId?: string }>(P.desa(ctx));
    if (!desa || !inp.profil!.kecId || desa.kecId !== inp.profil!.kecId) throw new GalatLayanan('permission-denied', 'Desa ini bukan wilayah kecamatan Anda.');
  }
  const sesi: L.Sesi = { store: inp.store, ctx, oleh: inp.profil!.nama || inp.profil!.email };
  const hasil = await def.jalankan(sesi, args, inp.konfig);
  return hasil === undefined ? null : hasil;
}
