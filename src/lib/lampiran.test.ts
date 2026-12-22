import { describe, expect, it } from 'vitest';
import { cekFileLampiran } from './lampiran';

describe('lampiran bukti', () => {
  it('hanya PDF/JPG/PNG, maksimal 5 MB; mode lokal maksimal 500 KB', () => {
    expect(() => cekFileLampiran({ type: 'application/pdf', size: 4 * 1024 * 1024 }, false)).not.toThrow();
    expect(() => cekFileLampiran({ type: 'image/png', size: 6 * 1024 * 1024 }, false)).toThrow(/5 MB/);
    expect(() => cekFileLampiran({ type: 'application/zip', size: 10 }, false)).toThrow(/PDF, JPG, atau PNG/);
    expect(() => cekFileLampiran({ type: 'image/jpeg', size: 600 * 1024 }, true)).toThrow(/500 KB/);
    expect(() => cekFileLampiran({ type: 'image/jpeg', size: 400 * 1024 }, true)).not.toThrow();
  });
});
