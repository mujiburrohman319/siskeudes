// Uji pintu layanan server (Cloud Function `layanan`): izin per peran, isolasi desa,
// konfigurasi kabupaten mengalahkan parameter dari klien, dan penolakan input berbahaya.
import { beforeEach, describe, expect, it } from 'vitest';
import * as A from './aksi';
import { taCol, type Ctx } from './paths';
import { jalankanAksi } from './rpc';
import { DEMO_PEMDA, isiContohApbdes, konfigurasiDefault, seedDemo } from './seed';
import { createLocalStore } from './store/local';
import type { DataStore } from './store/types';
import type { KonfigurasiKab, Ledger, Role, Spp, UserProfile } from './types';

const TA = 2026;
const ctx: Ctx = { pemdaId: DEMO_PEMDA, desaId: 'desa01', ta: TA };
let store: DataStore;

const user = (role: Role, extra: Partial<UserProfile> = {}): UserProfile =>
  ({ uid: role, email: `${role}@uji.id`, nama: role, role, pemdaId: DEMO_PEMDA, desaId: 'desa01', ...extra });

const panggil = (profil: UserProfile, aksi: string, args: unknown[], konfig: Partial<KonfigurasiKab> = {}, c: unknown = ctx) =>
  jalankanAksi({ store, profil, konfig: { ...konfigurasiDefault(), ...konfig }, ctx: c, aksi, args });

const panjar = (tgl = `${TA}-03-01`) => ({
  tgl, jenis: 'PANJAR', kdKeg: '1.1.06', uraian: 'Rapat BPD', kas: 'BANK', bukti: [],
  rincian: [{ kdRek: '5.2.1.06', sumberDana: 'ADD', nilai: 1_000_000 }],
});

beforeEach(async () => {
  store = createLocalStore({ persist: false });
  await seedDemo(store, TA);
  await isiContohApbdes(store, ctx, 'penguji', { posting: true, transaksi: true });
});

describe('izin per peran', () => {
  it('alur SPP mengikuti peran: PKA buat, Sekdes verifikasi, Kades setujui, Kaur cairkan', async () => {
    const spp = await panggil(user('PKA'), 'simpanSpp', [panjar(), true]) as Spp;
    await expect(panggil(user('PKA'), 'verifikasiSpp', [spp.id, true])).rejects.toThrow(/Peran Anda/);
    await panggil(user('SEKDES'), 'verifikasiSpp', [spp.id, true]);
    await expect(panggil(user('SEKDES'), 'setujuiSpp', [spp.id, true])).rejects.toThrow(/Peran Anda/);
    await panggil(user('KADES'), 'setujuiSpp', [spp.id, true]);
    await expect(panggil(user('KADES'), 'cairkanSpp', [spp.id, `${TA}-03-02`])).rejects.toThrow(/Peran Anda/);
    await panggil(user('KAUR_KEU'), 'cairkanSpp', [spp.id, `${TA}-03-02`]);
    const l = await store.list<Ledger>(taCol(ctx, 'ledger'));
    expect(l.some((x) => x.refId === spp.id && x.jenis === 'PANJAR')).toBe(true);
  });

  it('peran baca-saja, desa lain, kabupaten lain, dan akun nonaktif ditolak', async () => {
    const arg = [{ tgl: `${TA}-02-20`, dari: 'BANK', ke: 'TUNAI', nilai: 1000, uraian: 'x' }];
    await expect(panggil(user('KECAMATAN', { desaId: undefined, kecId: 'kec01' }), 'simpanMutasi', arg)).rejects.toThrow(/tidak berhak/);
    await expect(panggil(user('APIP', { desaId: undefined }), 'simpanMutasi', arg)).rejects.toThrow(/tidak berhak/);
    await expect(panggil(user('OPERATOR_DESA', { desaId: 'desa02' }), 'simpanMutasi', arg)).rejects.toThrow(/tidak berhak/);
    await expect(panggil(user('ADMIN_KAB', { pemdaId: 'kab-lain' }), 'simpanMutasi', arg)).rejects.toThrow(/tidak berhak/);
    await expect(panggil(user('OPERATOR_DESA', { aktif: false }), 'simpanMutasi', arg)).rejects.toThrow(/tidak berhak/);
    await expect(panggil(user('ADMIN_KAB', { desaId: undefined }), 'simpanMutasi', arg)).resolves.toBeNull();
  });

  it('kunci penutupan dan pulihkan backup hanya untuk admin kabupaten', async () => {
    await panggil(user('OPERATOR_DESA'), 'tutupKasBulanan', [1]);
    await expect(panggil(user('OPERATOR_DESA'), 'kunciPenutupan', [1, true])).rejects.toThrow(/Admin Kabupaten/);
    await panggil(user('ADMIN_KAB', { desaId: undefined }), 'kunciPenutupan', [1, true]);
    await expect(panggil(user('OPERATOR_DESA'), 'pulihkanBackup', [{ ledger: [] }])).rejects.toThrow(/Admin Kabupaten/);
  });

  it('aksi yang tidak terdaftar ditolak', async () => {
    await expect(panggil(user('ADMIN_KAB'), 'constructor', [])).rejects.toThrow(/tidak dikenal/);
    await expect(panggil(user('ADMIN_KAB'), 'seedDemo', [])).rejects.toThrow(/tidak dikenal/);
  });
});

describe('aturan ditentukan server', () => {
  it('kontrol RAK dari konfigurasi kabupaten, bukan dari klien', async () => {
    const spp = { ...panjar(), kdKeg: '2.3.10', rincian: [{ kdRek: '5.3.5.02', sumberDana: 'DDS', nilai: 1_000_000 }] };
    // Klien mengirim kontrolRAK=false, tetapi kabupaten mewajibkan → tetap ditolak.
    await expect(panggil(user('OPERATOR_DESA'), 'simpanSpp', [spp, false], { kontrolRAK: true })).rejects.toThrow(/Anggaran Kas/);
    await expect(panggil(user('OPERATOR_DESA'), 'simpanSpp', [spp, true], { kontrolRAK: false })).resolves.toBeTruthy();
  });

  it('bulan yang sudah ditutup menolak transaksi lewat server', async () => {
    await panggil(user('OPERATOR_DESA'), 'tutupKasBulanan', [1]);
    await expect(panggil(user('OPERATOR_DESA'), 'simpanPenerimaan', [{ tgl: `${TA}-01-30`, kdRek: '4.2.3.01', sumberDana: 'ADD', uraian: 'x', nilai: 1, kas: 'BANK' }]))
      .rejects.toThrow(/ditutup/);
  });
});

describe('pemeriksaan input', () => {
  it('menolak field internal, ID berbahaya, tanggal & nilai tidak valid, konteks palsu', async () => {
    const op = user('OPERATOR_DESA');
    const pen = { tgl: `${TA}-02-03`, kdRek: '4.2.3.01', sumberDana: 'ADD', uraian: 'x', nilai: 1000, kas: 'BANK' };
    await expect(panggil(op, 'simpanPenerimaan', [{ ...pen, _ledger: ['x'] }])).rejects.toThrow(/_ledger/);
    await expect(panggil(op, 'simpanPenerimaan', [{ ...pen, id: '../../desa02/x' }])).rejects.toThrow(/ID/);
    await expect(panggil(op, 'simpanPenerimaan', [{ ...pen, tgl: '03/02/2026' }])).rejects.toThrow(/YYYY-MM-DD/);
    await expect(panggil(op, 'simpanPenerimaan', [{ ...pen, nilai: '1000' }])).rejects.toThrow(/rupiah bulat/);
    await expect(panggil(op, 'simpanPenerimaan', [{ ...pen, nilai: 10.5 }])).rejects.toThrow(/rupiah bulat/);
    await expect(panggil(op, 'simpanPenerimaan', [pen], {}, { ...ctx, desaId: 'desa01/ta' })).rejects.toThrow(/Konteks/);
    await expect(panggil(op, 'simpanPenerimaan', [pen])).resolves.toBeTruthy();
  });
});

describe('lib/aksi di mode lokal', () => {
  it('memanggil layanan langsung bila store tidak punya panggil()', async () => {
    const s = { store, ctx, oleh: 'penguji' };
    const spp = await A.simpanSpp(s, panjar() as Parameters<typeof A.simpanSpp>[1], true);
    expect(spp.status).toBe('DRAFT');
  });

  it('meneruskan ke server bila store punya panggil()', async () => {
    const dipanggil: unknown[] = [];
    const s = { store: { ...store, panggil: async (nama: string, data: unknown) => { dipanggil.push([nama, data]); return 'ok'; } } as DataStore, ctx, oleh: 'x' };
    await A.tutupKasBulanan(s, 1);
    expect(dipanggil).toEqual([['layanan', { aksi: 'tutupKasBulanan', ctx, args: [1] }]]);
  });
});

describe('pengawasan: izin pemeriksa (F-18)', () => {
  const temuan = { tgl: `${TA}-03-10`, refJenis: 'umum', kategori: 'ADMINISTRASI', tingkat: 'SEDANG', uraian: 'Buku kas belum ditandatangani' };

  it('APIP mencatat dan menutup, desa menanggapi, operator desa tidak bisa mencatat atau menutup', async () => {
    const apip = user('APIP', { desaId: undefined });
    const t = await panggil(apip, 'simpanTemuan', [temuan]) as { id: string };
    await expect(panggil(user('OPERATOR_DESA'), 'simpanTemuan', [temuan])).rejects.toThrow(/pemeriksa/);
    await expect(panggil(user('OPERATOR_DESA'), 'tutupTemuan', [t.id, true])).rejects.toThrow(/pemeriksa/);
    await expect(panggil(apip, 'tanggapiTemuan', [t.id, { teks: 'x' }])).rejects.toThrow(/tidak berhak/);
    await panggil(user('OPERATOR_DESA'), 'tanggapiTemuan', [t.id, { teks: 'Sudah ditandatangani' }]);
    await panggil(apip, 'tutupTemuan', [t.id, true]);
    await expect(panggil(user('APIP', { pemdaId: 'kab-lain', desaId: undefined }), 'simpanTemuan', [temuan])).rejects.toThrow(/pemeriksa/);
    await expect(panggil(user('APIP', { desaId: undefined, aktif: false }), 'simpanTemuan', [temuan])).rejects.toThrow(/pemeriksa/);
  });

  it('kecamatan hanya untuk desa di wilayahnya', async () => {
    await expect(panggil(user('KECAMATAN', { desaId: undefined, kecId: 'kec01' }), 'simpanTemuan', [temuan])).resolves.toBeTruthy();
    await expect(panggil(user('KECAMATAN', { desaId: undefined, kecId: 'kec02' }), 'simpanTemuan', [temuan])).rejects.toThrow(/bukan wilayah/);
    await expect(panggil(user('KECAMATAN', { desaId: undefined }), 'simpanTemuan', [temuan])).rejects.toThrow(/bukan wilayah/);
  });
});
