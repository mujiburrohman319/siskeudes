// Uji storage.rules: bucket tertutup untuk klien; lampiran hanya lewat Cloud Function unggahLampiran.
import { assertFails, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { getBytes, ref, uploadString } from 'firebase/storage';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, it } from 'vitest';

let env: RulesTestEnvironment;

beforeAll(async () => {
  const [host, port] = (process.env.FIREBASE_STORAGE_EMULATOR_HOST ?? '127.0.0.1:9199').split(':');
  env = await initializeTestEnvironment({
    projectId: 'demo-siskeudes',
    storage: { rules: readFileSync('storage.rules', 'utf8'), host, port: Number(port) },
  });
});

afterAll(async () => { await env?.cleanup(); });

describe('storage lampiran', () => {
  it('klien tidak bisa mengunggah atau membaca langsung, walau sudah login', async () => {
    const s = env.authenticatedContext('opA').storage();
    await assertFails(uploadString(ref(s, 'pemda/kab1/desa/desaA/ta/2026/lampiran/a.pdf'), 'x'));
    await assertFails(getBytes(ref(s, 'pemda/kab1/desa/desaA/ta/2026/lampiran/a.pdf')));
    await assertFails(uploadString(ref(env.unauthenticatedContext().storage(), 'x.pdf'), 'x'));
  });
});
