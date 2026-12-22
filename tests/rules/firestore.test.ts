// Uji firestore.rules di emulator Firestore (backlog CLAUDE.md no. 1):
// isolasi desa, KECAMATAN/APIP hanya baca, koleksi keuangan hanya ditulis server, jurnal terposting tak bisa diubah,
// profil & pendaftaran tidak bisa dipakai menaikkan peran.
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT = 'demo-siskeudes';
const TA = 'pemda/kab1/desa/desaA/ta/2026';
const TA_B = 'pemda/kab1/desa/desaB/ta/2026';
let env: RulesTestEnvironment;

const PROFIL: Record<string, Record<string, unknown>> = {
  super: { role: 'SUPERADMIN', pemdaId: '', nama: 'Super' },
  admin: { role: 'ADMIN_KAB', pemdaId: 'kab1', nama: 'Admin Kab' },
  adminLain: { role: 'ADMIN_KAB', pemdaId: 'kab2', nama: 'Admin Kab Lain' },
  opA: { role: 'OPERATOR_DESA', pemdaId: 'kab1', desaId: 'desaA', nama: 'Operator A' },
  sekdesA: { role: 'SEKDES', pemdaId: 'kab1', desaId: 'desaA', nama: 'Sekdes A' },
  nonaktif: { role: 'OPERATOR_DESA', pemdaId: 'kab1', desaId: 'desaA', nama: 'Nonaktif', aktif: false },
  kec1: { role: 'KECAMATAN', pemdaId: 'kab1', kecId: 'kec1', nama: 'Camat 1' },
  apip: { role: 'APIP', pemdaId: 'kab1', nama: 'Inspektorat' },
};

const db = (uid: string, email = `${uid}@contoh.id`) => env.authenticatedContext(uid, { email }).firestore();
const anon = () => env.unauthenticatedContext().firestore();

beforeAll(async () => {
  const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':');
  env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host, port: Number(port) },
  });
});

afterAll(async () => { await env?.cleanup(); });

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const f = c.firestore();
    for (const [uid, p] of Object.entries(PROFIL)) await setDoc(doc(f, `users/${uid}`), { ...p, uid, email: `${uid}@contoh.id` });
    await setDoc(doc(f, 'pemda/kab1'), { nama: 'Kab 1' });
    await setDoc(doc(f, 'pemda/kab2'), { nama: 'Kab 2' });
    await setDoc(doc(f, 'pemda/kab1/desa/desaA'), { nama: 'Desa A', kecId: 'kec1' });
    await setDoc(doc(f, 'pemda/kab1/desa/desaB'), { nama: 'Desa B', kecId: 'kec2' });
    await setDoc(doc(f, 'pemda/kab1/refAkun/4'), { kode: '4', nama: 'Pendapatan' });
    await setDoc(doc(f, 'pemda/kab1/monitoring/2026_desaA'), { desaId: 'desaA' });
    for (const t of [TA, TA_B]) {
      await setDoc(doc(f, `${t}/ledger/l1`), { tgl: '2026-01-05', bulan: 1, masuk: 100 });
      await setDoc(doc(f, `${t}/rincian/r1`), { kdRek: '5.1.1.01', nilai: 100 });
    }
    await setDoc(doc(f, `${TA}/jurnal/j1`), { tgl: '2026-01-10', posted: true, baris: [] });
    await setDoc(doc(f, `${TA}/audit/a1`), { aksi: 'X' });
    await setDoc(doc(f, `${TA}/temuan/t1`), { uraian: 'Temuan', status: 'TERBUKA', tanggapan: [] });
    await setDoc(doc(f, 'pendaftaran/calon'), { uid: 'calon', email: 'calon@contoh.id', status: 'MENUNGGU' });
  });
});

describe('isolasi desa', () => {
  it('operator membaca data desanya sendiri', async () => {
    await assertSucceeds(getDoc(doc(db('opA'), `${TA}/ledger/l1`)));
    await assertSucceeds(getDoc(doc(db('opA'), `${TA}/rincian/r1`)));
  });
  it('operator tidak bisa membaca atau menulis desa lain', async () => {
    await assertFails(getDoc(doc(db('opA'), `${TA_B}/ledger/l1`)));
    await assertFails(setDoc(doc(db('opA'), `${TA_B}/rincian/r2`), { nilai: 1 }));
  });
  it('admin kabupaten lain tidak bisa membaca desa kabupaten ini', async () => {
    await assertFails(getDoc(doc(db('adminLain'), `${TA}/ledger/l1`)));
  });
  it('pengguna nonaktif dan tamu ditolak', async () => {
    await assertFails(getDoc(doc(db('nonaktif'), `${TA}/ledger/l1`)));
    await assertFails(getDoc(doc(anon(), `${TA}/ledger/l1`)));
  });
  it('desa boleh menulis anggaran (rincian, kegiatan, RKP) miliknya', async () => {
    await assertSucceeds(setDoc(doc(db('opA'), `${TA}/rincian/r2`), { nilai: 5 }));
    await assertSucceeds(setDoc(doc(db('opA'), `${TA}/kegiatan/k1`), { nama: 'K' }));
    await assertSucceeds(setDoc(doc(db('opA'), `${TA}/calk/main`), { pendahuluan: 'x' }));
    await assertSucceeds(setDoc(doc(db('opA'), 'pemda/kab1/desa/desaA/perangkat/p1'), { nama: 'Kades' }));
  });
});

describe('peran baca-saja', () => {
  it('KECAMATAN membaca desa di kecamatannya saja', async () => {
    await assertSucceeds(getDoc(doc(db('kec1'), `${TA}/ledger/l1`)));
    await assertFails(getDoc(doc(db('kec1'), `${TA_B}/ledger/l1`)));
  });
  it('KECAMATAN dan APIP tidak bisa menulis', async () => {
    await assertFails(setDoc(doc(db('kec1'), `${TA}/rincian/r9`), { nilai: 1 }));
    await assertSucceeds(getDoc(doc(db('apip'), `${TA_B}/ledger/l1`)));
    await assertFails(setDoc(doc(db('apip'), `${TA_B}/rincian/r9`), { nilai: 1 }));
  });
});

describe('koleksi keuangan hanya ditulis server', () => {
  const koleksi = ['ledger', 'spp', 'penerimaan', 'setorPajak', 'mutasi', 'pengembalian', 'posting', 'jurnal', 'saldoAwal', 'penutupanKas', 'audit', 'counter', 'tutupBuku'];
  for (const c of koleksi) {
    it(`operator dan admin tidak bisa membuat ${c}`, async () => {
      await assertFails(setDoc(doc(db('opA'), `${TA}/${c}/baru`), { tgl: '2026-02-01', bulan: 2, nilai: 1 }));
      await assertFails(setDoc(doc(db('admin'), `${TA}/${c}/baru`), { tgl: '2026-02-01', bulan: 2, nilai: 1 }));
    });
  }
  it('ledger tidak bisa diubah atau dihapus dari aplikasi', async () => {
    await assertFails(updateDoc(doc(db('opA'), `${TA}/ledger/l1`), { masuk: 999 }));
    await assertFails(deleteDoc(doc(db('opA'), `${TA}/ledger/l1`)));
  });
  it('jurnal terposting dan audit tidak bisa diubah', async () => {
    await assertFails(updateDoc(doc(db('opA'), `${TA}/jurnal/j1`), { posted: false }));
    await assertFails(deleteDoc(doc(db('admin'), `${TA}/jurnal/j1`)));
    await assertFails(updateDoc(doc(db('admin'), `${TA}/audit/a1`), { aksi: 'Y' }));
  });
  it('monitoring hanya dibaca kabupaten dan tidak ditulis aplikasi', async () => {
    await assertSucceeds(getDoc(doc(db('admin'), 'pemda/kab1/monitoring/2026_desaA')));
    await assertFails(getDoc(doc(db('opA'), 'pemda/kab1/monitoring/2026_desaA')));
    await assertFails(setDoc(doc(db('opA'), 'pemda/kab1/monitoring/2026_desaA'), { desaId: 'desaA', x: 1 }));
  });
});

describe('pengawasan (temuan)', () => {
  it('dibaca desa, APIP, dan kecamatan wilayahnya; tidak ditulis dari aplikasi oleh siapa pun', async () => {
    await assertSucceeds(getDoc(doc(db('opA'), `${TA}/temuan/t1`)));
    await assertSucceeds(getDoc(doc(db('apip'), `${TA}/temuan/t1`)));
    await assertSucceeds(getDoc(doc(db('kec1'), `${TA}/temuan/t1`)));
    await assertFails(getDoc(doc(db('adminLain'), `${TA}/temuan/t1`)));
    await assertFails(updateDoc(doc(db('opA'), `${TA}/temuan/t1`), { status: 'SELESAI' }));
    await assertFails(deleteDoc(doc(db('opA'), `${TA}/temuan/t1`)));
    await assertFails(setDoc(doc(db('apip'), `${TA}/temuan/t2`), { uraian: 'x' }));
    await assertFails(setDoc(doc(db('admin'), `${TA}/temuan/t2`), { uraian: 'x' }));
  });
});

describe('referensi kabupaten', () => {
  it('dibaca pengguna pemda, diubah admin kabupaten saja', async () => {
    await assertSucceeds(getDoc(doc(db('opA'), 'pemda/kab1/refAkun/4')));
    await assertFails(setDoc(doc(db('opA'), 'pemda/kab1/refAkun/4'), { nama: 'Ubah' }));
    await assertSucceeds(setDoc(doc(db('admin'), 'pemda/kab1/refAkun/4'), { nama: 'Ubah' }));
    await assertFails(setDoc(doc(db('adminLain'), 'pemda/kab1/refAkun/4'), { nama: 'Ubah' }));
  });
});

describe('profil pengguna', () => {
  it('pengguna tidak bisa menaikkan perannya sendiri', async () => {
    await assertFails(updateDoc(doc(db('opA'), 'users/opA'), { role: 'ADMIN_KAB' }));
  });
  it('admin kabupaten membuat user di pemdanya saja, bukan Super Admin', async () => {
    await assertSucceeds(setDoc(doc(db('admin'), 'users/baru1'), { role: 'OPERATOR_DESA', pemdaId: 'kab1', desaId: 'desaA' }));
    await assertFails(setDoc(doc(db('admin'), 'users/baru2'), { role: 'OPERATOR_DESA', pemdaId: 'kab2' }));
    await assertFails(setDoc(doc(db('admin'), 'users/baru3'), { role: 'SUPERADMIN', pemdaId: 'kab1' }));
    await assertFails(updateDoc(doc(db('admin'), 'users/opA'), { role: 'SUPERADMIN' }));
  });
});

describe('pendaftaran organisasi', () => {
  it('pendaftar hanya membuat pengajuan MENUNGGU atas namanya', async () => {
    await assertSucceeds(setDoc(doc(db('baru', 'baru@contoh.id'), 'pendaftaran/baru'), { uid: 'baru', email: 'baru@contoh.id', status: 'MENUNGGU' }));
    await assertFails(setDoc(doc(db('baru2', 'baru2@contoh.id'), 'pendaftaran/baru2'), { uid: 'baru2', email: 'baru2@contoh.id', status: 'DISETUJUI' }));
    await assertFails(setDoc(doc(db('baru3', 'baru3@contoh.id'), 'pendaftaran/lain'), { uid: 'lain', email: 'baru3@contoh.id', status: 'MENUNGGU' }));
  });
  it('pendaftar tidak bisa menyetujui dirinya; Super Admin bisa', async () => {
    await assertFails(updateDoc(doc(db('calon', 'calon@contoh.id'), 'pendaftaran/calon'), { status: 'DISETUJUI' }));
    await assertFails(getDoc(doc(db('opA'), 'pendaftaran/calon')));
    await assertSucceeds(updateDoc(doc(db('super'), 'pendaftaran/calon'), { status: 'DISETUJUI' }));
  });
});
