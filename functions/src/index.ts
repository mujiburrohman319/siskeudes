// Cloud Functions SISKEUDES-Web.
// - buatUser: membuat akun Firebase Auth + profil users/{uid} (dipakai "Tambah User" dan "Create All User").
// - layanan: menjalankan aksi keuangan dari src/lib/layanan.ts di server (validasi sisa pagu, saldo, kunci bulan).
//   Klien tidak berhak menulis ledger/SPP/penerimaan/jurnal langsung (lihat firestore.rules).
// - unggahLampiran: menyimpan bukti (PDF/JPG/PNG ≤ 5 MB) ke Cloud Storage dan mengembalikan tautan unduh.
// Kode src/lib dibundel ke lib/index.js oleh esbuild (npm run build).
import { randomUUID } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { P } from '../../src/lib/paths';
import { GalatLayanan, bolehTulisDesa, cekCtx, jalankanAksi } from '../../src/lib/rpc';
import { konfigurasiDefault } from '../../src/lib/seed';
import type { KonfigurasiKab, UserProfile } from '../../src/lib/types';
import { buatAdminStore, denganKunci } from './adminStore';

initializeApp();
// Database Firestore bernama: atur FIRESTORE_DB di functions/.env (repo ini memakai "siskeudes").
const db = getFirestore(process.env.FIRESTORE_DB || 'siskeudes');
db.settings({ ignoreUndefinedProperties: true });

interface Item {
  email: string;
  password: string;
  profile: { nama: string; role: string; grup?: string; pemdaId: string; desaId?: string; kecId?: string; aktif?: boolean };
}

const ROLE_ADMIN = ['SUPERADMIN', 'ADMIN_KAB', 'DOSEN'];

export const buatUser = onCall({ region: 'asia-southeast2', cors: true }, async (req) => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Harus login.');
  let caller: FirebaseFirestore.DocumentData | undefined;
  try {
    caller = (await db.doc(`users/${req.auth.uid}`).get()).data();
  } catch (e) {
    throw new HttpsError('failed-precondition', `Gagal membaca profil dari Firestore (${process.env.FIRESTORE_DB || 'siskeudes'}): ${(e as Error).message}`);
  }
  if (!caller || !ROLE_ADMIN.includes(caller.role)) throw new HttpsError('permission-denied', 'Hanya admin kabupaten yang dapat membuat user.');
  const items = (req.data?.items ?? []) as Item[];
  if (!Array.isArray(items) || !items.length || items.length > 500) throw new HttpsError('invalid-argument', 'Jumlah user 1–500 per permintaan.');
  const uids: string[] = [];
  const gagal: string[] = [];
  for (const it of items) {
    if (caller.role !== 'SUPERADMIN' && it.profile.pemdaId !== caller.pemdaId) throw new HttpsError('permission-denied', 'User harus di kabupaten yang sama.');
    if (it.profile.role === 'SUPERADMIN' && caller.role !== 'SUPERADMIN') throw new HttpsError('permission-denied', 'Tidak boleh membuat Super Admin.');
    try {
      const u = await getAuth().createUser({ email: it.email.toLowerCase(), password: it.password, displayName: it.profile.nama });
      await db.doc(`users/${u.uid}`).set({ ...it.profile, uid: u.uid, email: it.email.toLowerCase(), aktif: it.profile.aktif ?? true });
      uids.push(u.uid);
    } catch (e) {
      gagal.push(`${it.email}: ${(e as Error).message}`);
    }
  }
  if (gagal.length && !uids.length) throw new HttpsError('already-exists', gagal.join('\n'));
  return { uids, gagal };
});

const REGION = 'asia-southeast2';

async function profilPemanggil(uid: string | undefined): Promise<UserProfile> {
  if (!uid) throw new HttpsError('unauthenticated', 'Harus login.');
  const s = await db.doc(`users/${uid}`).get();
  if (!s.exists) throw new HttpsError('permission-denied', 'Akun Anda belum terhubung ke organisasi.');
  return { ...(s.data() as UserProfile), uid };
}

function keHttps(e: unknown): HttpsError {
  if (e instanceof HttpsError) return e;
  if (e instanceof GalatLayanan) return new HttpsError(e.kode, e.message);
  // Galat dari layanan.ts adalah kalimat untuk pengguna (aturan bisnis), dikirim apa adanya.
  const msg = e instanceof Error ? e.message : String(e);
  return new HttpsError('failed-precondition', msg);
}

export const layanan = onCall({ region: REGION, cors: true, memory: '512MiB', timeoutSeconds: 120 }, async (req) => {
  try {
    const profil = await profilPemanggil(req.auth?.uid);
    const { aksi, ctx: ctxMentah, args } = (req.data ?? {}) as { aksi?: string; ctx?: unknown; args?: unknown };
    const ctx = cekCtx(ctxMentah);
    if (!(await db.doc(P.desa(ctx)).get()).exists) throw new HttpsError('not-found', 'Desa tidak ditemukan.');
    const konfigDoc = (await db.doc(P.konfigurasi(ctx.pemdaId, ctx.ta)).get()).data() as Partial<KonfigurasiKab> | undefined;
    const konfig: KonfigurasiKab = { ...konfigurasiDefault(), ...(konfigDoc ?? {}) };
    const store = buatAdminStore(db);
    return await denganKunci(db, `${P.ta(ctx)}/counter/_kunci`, profil.uid, () =>
      jalankanAksi({ store, profil, konfig, ctx, aksi: String(aksi ?? ''), args }));
  } catch (e) {
    throw keHttps(e);
  }
});

const TIPE_LAMPIRAN: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };
const MAKS_LAMPIRAN = 5 * 1024 * 1024;

export const unggahLampiran = onCall({ region: REGION, cors: true, memory: '512MiB' }, async (req) => {
  try {
    const profil = await profilPemanggil(req.auth?.uid);
    const { ctx: ctxMentah, nama, tipe, isi } = (req.data ?? {}) as { ctx?: unknown; nama?: string; tipe?: string; isi?: string };
    const ctx = cekCtx(ctxMentah);
    if (!bolehTulisDesa(profil, ctx)) throw new HttpsError('permission-denied', 'Anda tidak berhak mengunggah bukti untuk desa ini.');
    const ext = TIPE_LAMPIRAN[String(tipe)];
    if (!ext) throw new HttpsError('invalid-argument', 'Jenis file harus PDF, JPG, atau PNG.');
    if (typeof isi !== 'string' || !isi) throw new HttpsError('invalid-argument', 'Isi file kosong.');
    const buf = Buffer.from(isi, 'base64');
    if (buf.length > MAKS_LAMPIRAN) throw new HttpsError('invalid-argument', 'Ukuran file maksimal 5 MB.');
    const dasar = String(nama ?? 'bukti').replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 60) || 'bukti';
    const path = `${P.ta(ctx)}/lampiran/${Date.now()}_${dasar}.${ext}`;
    const token = randomUUID();
    const bucket = getStorage().bucket();
    try {
      await bucket.file(path).save(buf, {
        resumable: false,
        contentType: String(tipe),
        metadata: { metadata: { firebaseStorageDownloadTokens: token, diunggahOleh: profil.uid } },
      });
    } catch (e) {
      throw new HttpsError('failed-precondition', `Cloud Storage belum siap (aktifkan Storage di Firebase Console): ${(e as Error).message}`);
    }
    const url = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
    return { url, path };
  } catch (e) {
    throw keHttps(e);
  }
});
