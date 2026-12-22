// DataStore berbasis Admin SDK: menjalankan layanan.ts di server dengan antarmuka yang sama seperti di klien.
// Admin SDK melewati Security Rules, jadi semua pemeriksaan izin dilakukan di lib/rpc.ts sebelum store ini dipakai.
import type { Firestore } from 'firebase-admin/firestore';
import { clean, type DataStore, type WriteOp } from '../../src/lib/store/types';

const tanpaId = (data: object) => {
  const d = clean({ ...(data as Record<string, unknown>) });
  delete d.id;
  return d;
};

export function buatAdminStore(db: Firestore): DataStore {
  const tidakAda = () => { throw new Error('Tidak tersedia di server.'); };
  return {
    kind: 'firebase',
    async list<T>(col: string, where?: [string, string]) {
      const ref = db.collection(col);
      const s = await (where ? ref.where(where[0], '==', where[1]) : ref).get();
      return s.docs.map((d) => ({ ...d.data(), id: d.id })) as T[];
    },
    async get<T>(path: string) {
      const s = await db.doc(path).get();
      return (s.exists ? { ...s.data(), id: s.id } : null) as T | null;
    },
    async set(path, data, merge) {
      await db.doc(path).set(tanpaId(data), { merge: !!merge });
    },
    async remove(path) {
      await db.doc(path).delete();
    },
    async write(ops: WriteOp[]) {
      for (let i = 0; i < ops.length; i += 450) {
        const b = db.batch();
        for (const op of ops.slice(i, i + 450)) {
          if (op.type === 'delete') b.delete(db.doc(op.path));
          else b.set(db.doc(op.path), tanpaId(op.data), { merge: !!op.merge });
        }
        await b.commit();
      }
    },
    subscribe: tidakAda,
    subscribeDoc: tidakAda,
    async nextNumber(counterPath) {
      return db.runTransaction(async (tx) => {
        const ref = db.doc(counterPath);
        const s = await tx.get(ref);
        const n = ((s.exists ? (s.data()?.n as number) : 0) ?? 0) + 1;
        tx.set(ref, { n });
        return n;
      });
    },
    auth: {
      onChange: tidakAda, signIn: tidakAda, signUp: tidakAda, signOut: tidakAda, createUsers: tidakAda, resetPassword: tidakAda,
    },
  };
}

/**
 * Kunci sewa per desa-tahun: aksi keuangan pada satu desa dijalankan bergiliran, sehingga dua pencairan
 * yang bersamaan tidak bisa sama-sama lolos pemeriksaan saldo/sisa pagu.
 */
export async function denganKunci<T>(db: Firestore, path: string, oleh: string, kerja: () => Promise<T>): Promise<T> {
  const ref = db.doc(path);
  const token = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const batas = Date.now() + 20_000;
  for (;;) {
    const dapat = await db.runTransaction(async (tx) => {
      const s = await tx.get(ref);
      const d = s.data();
      if (s.exists && d && (d.sampai as number) > Date.now()) return false;
      tx.set(ref, { token, oleh, sampai: Date.now() + 60_000 });
      return true;
    });
    if (dapat) break;
    if (Date.now() > batas) throw new Error('Data desa sedang diproses pengguna lain. Coba lagi beberapa detik lagi.');
    await new Promise((r) => setTimeout(r, 400 + Math.random() * 400));
  }
  try {
    return await kerja();
  } finally {
    await db.runTransaction(async (tx) => {
      const s = await tx.get(ref);
      if (s.data()?.token === token) tx.delete(ref);
    }).catch(() => undefined);
  }
}
