import { describe, expect, it } from 'vitest';
import { cekBupot, kumpulkanBupot, xmlBp21, xmlBppu } from './coretax';
import { taCol, type Ctx } from './paths';
import { DEMO_PEMDA, isiContohApbdes, seedDemo } from './seed';
import { createLocalStore } from './store/local';
import type { Spp } from './types';

const ctx: Ctx = { pemdaId: DEMO_PEMDA, desaId: 'desa01', ta: 2026 };
const pemotong = { npwp: '0011223344556677', nitku: '0011223344556677000000' };
const kode = { PPH21: '21-100-99', PPH22: '22-100-99' }; // kode uji, bukan kode resmi

async function spps() {
  const store = createLocalStore({ persist: false });
  await seedDemo(store, 2026);
  await isiContohApbdes(store, ctx, 'uji', { posting: true, transaksi: true });
  return store.list<Spp>(taCol(ctx, 'spp'));
}

describe('Bukti potong Coretax (F-08)', () => {
  it('mengumpulkan PPh terpungut per masa dengan DPP tanpa PPN', async () => {
    const data = await spps();
    const jan = kumpulkanBupot(data, 2026, 1);
    expect(jan).toHaveLength(1);
    expect(jan[0]).toMatchObject({ jenis: 'PPH21', dpp: 1_000_000, pph: 50_000, tarif: 5, masa: 1, tglPotong: '2026-01-26' });
    const feb = kumpulkanBupot(data, 2026, 2);
    expect(feb).toHaveLength(1);
    expect(feb[0]).toMatchObject({ jenis: 'PPH22', dpp: 2_000_000, pph: 30_000, tarif: 1.5 });
    expect(kumpulkanBupot(data, 2026)).toHaveLength(2);
  });

  it('menolak bila identitas atau kode objek pajak tidak lengkap', async () => {
    const rows = kumpulkanBupot(await spps(), 2026);
    const m = cekBupot(rows, {}, {});
    expect(m.some((x) => /NPWP desa/.test(x))).toBe(true);
    expect(m.some((x) => /NITKU/.test(x))).toBe(true);
    expect(m.some((x) => /Kode Objek Pajak untuk PPh 22/.test(x))).toBe(true);
    expect(m.some((x) => /penerima harus 16 digit/.test(x))).toBe(true);
    const lengkap = rows.map((r) => ({ ...r, idPenerima: '3201010101010001' }));
    expect(cekBupot(lengkap, pemotong, kode)).toEqual([]);
  });

  it('XML BPPU dan BP21 memuat baris yang sesuai dan ter-escape', async () => {
    const rows = kumpulkanBupot(await spps(), 2026).map((r) => ({ ...r, idPenerima: '3201010101010001', noDokumen: `${r.noDokumen}&<x>` }));
    const bppu = xmlBppu(rows, pemotong, kode);
    expect(bppu.match(/<Bpu>/g)).toHaveLength(1);
    expect(bppu).toContain('<TaxObjectCode>22-100-99</TaxObjectCode>');
    expect(bppu).toContain('<TaxBase>2000000</TaxBase>');
    expect(bppu).toContain('<TIN>0011223344556677</TIN>');
    expect(bppu).toContain('&amp;&lt;x&gt;');
    const bp21 = xmlBp21(rows, pemotong, kode);
    expect(bp21.match(/<Bp21>/g)).toHaveLength(1);
    expect(bp21).toContain('<Gross>1000000</Gross>');
    // Setiap tag pembuka punya penutup.
    for (const x of [bppu, bp21]) {
      const buka = (x.match(/<([A-Za-z0-9]+)(\s[^>]*)?>/g) ?? []).length;
      const tutup = (x.match(/<\/[A-Za-z0-9]+>/g) ?? []).length;
      expect(buka).toBe(tutup);
    }
  });
});
