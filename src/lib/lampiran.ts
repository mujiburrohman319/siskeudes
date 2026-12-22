// Unggah bukti transaksi (fitur 2.0.8 no. 17). Mode Firebase: lewat Cloud Function `unggahLampiran`
// (Cloud Storage, ≤ 5 MB). Mode lokal/simulasi: disimpan sebagai data URL kecil (≤ 500 KB) di browser.
import type { Ctx } from './paths';
import type { DataStore } from './store/types';

export const TIPE_LAMPIRAN = ['application/pdf', 'image/jpeg', 'image/png'];
export const MAKS_LAMPIRAN = 5 * 1024 * 1024;
export const MAKS_LAMPIRAN_LOKAL = 500 * 1024;

/** Lempar galat bila file tidak boleh diunggah. */
export function cekFileLampiran(f: { type: string; size: number }, lokal: boolean) {
  if (!TIPE_LAMPIRAN.includes(f.type)) throw new Error('Jenis file harus PDF, JPG, atau PNG.');
  if (f.size > MAKS_LAMPIRAN) throw new Error('Ukuran file maksimal 5 MB.');
  if (lokal && f.size > MAKS_LAMPIRAN_LOKAL) {
    throw new Error('Mode simulasi hanya menyimpan file ≤ 500 KB di browser. Kecilkan file atau isi tautan Drive.');
  }
}

const bacaDataUrl = (file: Blob) => new Promise<string>((ok, gagal) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result));
  r.onerror = () => gagal(new Error('File tidak dapat dibaca.'));
  r.readAsDataURL(file);
});

/** Unggah file bukti dan kembalikan tautannya. */
export async function unggahLampiran(store: DataStore, ctx: Ctx, file: File): Promise<string> {
  const lokal = !store.panggil;
  cekFileLampiran(file, lokal);
  const dataUrl = await bacaDataUrl(file);
  if (lokal) return dataUrl;
  const isi = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const r = await store.panggil!<{ url: string }>('unggahLampiran', { ctx, nama: file.name, tipe: file.type, isi });
  return r.url;
}

/** Buka tautan bukti di tab baru (data URL diubah ke blob karena browser memblokir navigasi data:). */
export async function bukaLampiran(url: string) {
  if (!url.startsWith('data:')) {
    window.open(url, '_blank', 'noopener');
    return;
  }
  const blob = await (await fetch(url)).blob();
  window.open(URL.createObjectURL(blob), '_blank', 'noopener');
}
