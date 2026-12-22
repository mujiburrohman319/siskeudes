// Adapter Firebase (Auth + Firestore + Functions).
import { deleteApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  connectAuthEmulator, createUserWithEmailAndPassword, getAuth, onAuthStateChanged, sendPasswordResetEmail,
  signInWithEmailAndPassword, signOut,
} from 'firebase/auth';
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, initializeFirestore,
  onSnapshot, persistentLocalCache, persistentMultipleTabManager, query, runTransaction, setDoc, where as fsWhere, writeBatch,
} from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';
import type { DataStore, NewUserInput } from './types';
import { clean } from './types';

/** Ubah galat Cloud Function menjadi kalimat untuk pengguna. */
function pesanFungsi(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  const msg = err instanceof Error ? err.message : String(err);
  if (code === 'functions/not-found' || (code === 'functions/internal' && msg === 'internal') || msg.includes('Failed to fetch') || msg.includes('CORS')) {
    return 'Layanan server belum siap (Cloud Functions belum dideploy atau sedang gangguan). Hubungi admin: jalankan "firebase deploy --only functions".';
  }
  if (code === 'functions/unauthenticated') return 'Sesi login berakhir. Silakan masuk lagi.';
  if (code === 'functions/deadline-exceeded') return 'Server terlalu lama merespons. Periksa koneksi lalu coba lagi.';
  return msg.replace(/^FirebaseError: /, '');
}

export function createFirebaseStore(): DataStore {
  const env = import.meta.env;
  const firebaseConfig = {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  };
  const app = initializeApp(firebaseConfig);
  // Persistensi offline: entri tetap bisa dilakukan saat sinyal lemah.
  // Database bernama (mis. "siskeudes") bila bukan "(default)".
  const databaseId = env.VITE_FIREBASE_DATABASE_ID?.trim() || '(default)';
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  }, databaseId);
  const fbAuth = getAuth(app);
  const fns = getFunctions(app, 'asia-southeast2');
  const useEmulator = env.VITE_USE_EMULATOR === 'true';
  if (useEmulator) {
    connectFirestoreEmulator(db, 'localhost', 8080);
    connectAuthEmulator(fbAuth, 'http://localhost:9099');
    connectFunctionsEmulator(fns, 'localhost', 5001);
  }

  const withId = (id: string, d: Record<string, unknown>) => ({ ...d, id });

  async function createUsersClientSide(items: NewUserInput[]): Promise<string[]> {
    const appName = '__siskeudes_create_user__';
    const existing = getApps().find((a) => a.name === appName);
    const secApp: FirebaseApp = existing ?? initializeApp(firebaseConfig, appName);
    const secAuth = getAuth(secApp);
    if (useEmulator && !existing) {
      connectAuthEmulator(secAuth, 'http://localhost:9099');
    }
    const uids: string[] = [];
    const gagal: string[] = [];
    try {
      for (const it of items) {
        const email = it.email.trim().toLowerCase();
        try {
          const cred = await createUserWithEmailAndPassword(secAuth, email, it.password);
          const uid = cred.user.uid;
          const profileData = clean({
            ...it.profile,
            uid,
            email,
            aktif: it.profile.aktif ?? true,
          } as Record<string, unknown>);
          await setDoc(doc(db, `users/${uid}`), profileData);
          uids.push(uid);
        } catch (e) {
          gagal.push(`${email}: ${e instanceof Error ? e.message.replace('Firebase: ', '') : String(e)}`);
        } finally {
          await signOut(secAuth).catch(() => undefined);
        }
      }
    } finally {
      await deleteApp(secApp).catch(() => undefined);
    }
    if (gagal.length && !uids.length) throw new Error(gagal.join('\n'));
    return uids;
  }

  return {
    kind: 'firebase',
    async list<T>(col: string, where?: [string, string]) {
      const ref = where ? query(collection(db, col), fsWhere(where[0], '==', where[1])) : collection(db, col);
      const s = await getDocs(ref);
      return s.docs.map((d) => withId(d.id, d.data())) as T[];
    },
    async get<T>(path: string) {
      const s = await getDoc(doc(db, path));
      return (s.exists() ? withId(s.id, s.data()) : null) as T | null;
    },
    async set(path, data, merge) {
      const d = clean({ ...(data as Record<string, unknown>) });
      delete d.id;
      await setDoc(doc(db, path), d, { merge: !!merge });
    },
    async remove(path) {
      await deleteDoc(doc(db, path));
    },
    async write(ops) {
      // Firestore membatasi 500 operasi per batch.
      for (let i = 0; i < ops.length; i += 450) {
        const b = writeBatch(db);
        for (const op of ops.slice(i, i + 450)) {
          if (op.type === 'delete') b.delete(doc(db, op.path));
          else {
            const d = clean({ ...(op.data as Record<string, unknown>) });
            delete d.id;
            b.set(doc(db, op.path), d, { merge: !!op.merge });
          }
        }
        await b.commit();
      }
    },
    subscribe<T>(col: string, cb: (rows: T[]) => void, where?: [string, string]) {
      const ref = where ? query(collection(db, col), fsWhere(where[0], '==', where[1])) : collection(db, col);
      return onSnapshot(ref, (s) => cb(s.docs.map((d) => withId(d.id, d.data())) as T[]),
        (e) => { console.error(col, e); cb([]); });
    },
    subscribeDoc<T>(path: string, cb: (d: T | null) => void) {
      return onSnapshot(doc(db, path), (s) => cb((s.exists() ? withId(s.id, s.data()) : null) as T | null),
        (e) => { console.error(path, e); cb(null); });
    },
    // VITE_LAYANAN_SERVER=0 hanya untuk darurat (functions belum dideploy DAN rules lama masih aktif).
    panggil: env.VITE_LAYANAN_SERVER === '0' ? undefined : async <T,>(nama: string, data: unknown) => {
      try {
        const res = await httpsCallable<unknown, T>(fns, nama, { timeout: 120_000 })(data);
        return res.data;
      } catch (err) {
        throw new Error(pesanFungsi(err));
      }
    },
    async nextNumber(counterPath) {
      return runTransaction(db, async (tx) => {
        const ref = doc(db, counterPath);
        const s = await tx.get(ref);
        const n = ((s.exists() ? (s.data().n as number) : 0) ?? 0) + 1;
        tx.set(ref, { n });
        return n;
      });
    },
    auth: {
      onChange(cb) {
        return onAuthStateChanged(fbAuth, (u) => cb(u ? { uid: u.uid, email: u.email ?? '' } : null));
      },
      async signIn(email, password) {
        await signInWithEmailAndPassword(fbAuth, email, password);
      },
      async signUp(email, password) {
        const c = await createUserWithEmailAndPassword(fbAuth, email, password);
        return { uid: c.user.uid, email: c.user.email ?? email };
      },
      async signOut() {
        await signOut(fbAuth);
      },
      async createUsers(items: NewUserInput[]) {
        try {
          const call = httpsCallable<{ items: NewUserInput[] }, { uids: string[] }>(fns, 'buatUser');
          const res = await call({ items });
          return res.data.uids;
        } catch (err) {
          const code = (err as { code?: string })?.code ?? '';
          const msg = err instanceof Error ? err.message : '';
          const fallbackCodes = ['functions/internal', 'functions/unavailable', 'functions/not-found', 'functions/unimplemented'];
          if (fallbackCodes.includes(code) || msg === 'internal' || msg.includes('CORS') || msg.includes('Failed to fetch')) {
            return createUsersClientSide(items);
          }
          throw err;
        }
      },
      async resetPassword(email) {
        await sendPasswordResetEmail(fbAuth, email);
      },
    },
  };
}
