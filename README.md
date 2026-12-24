# SISKEUDES-Web

Tiruan aplikasi **Siskeudes 2.0** (Sistem Keuangan Desa, BPKP–Kemendagri; acuan fitur rilis **2.0.8**) berbasis web dengan **React + TypeScript + Ant Design + Firebase**. Dibuat untuk pembelajaran (praktikum Akuntansi Sektor Publik) dan uji coba. **Bukan aplikasi resmi BPKP/Kemendagri.**

Dokumen kebutuhan: PRD "Clone Siskeudes Web (Firebase)".

## Menjalankan cepat (mode lokal, tanpa Firebase)

```bash
npm install
npm run dev        # buka http://localhost:5173
```

Tanpa file `.env`, aplikasi berjalan di **mode lokal/simulasi**: data disimpan di browser (localStorage). Akun contoh dibuat otomatis:

| Email | Sandi | Peran |
| --- | --- | --- |
| admin@demo.id | admin123 | Admin Kabupaten |
| operator@demo.id | desa123 | Operator Desa Sungai Harapan |
| sekdes@demo.id / kades@demo.id / kaur@demo.id | desa123 | Verifikasi / Persetujuan / Pencairan SPP |
| kecamatan@demo.id | kec123 | Operator Kecamatan (baca saja) |
| mahasiswa@demo.id | mhs123 | Mahasiswa, desa kosong untuk latihan |

Isi data contoh: **Tools › Backup & Data Simulasi › Isi contoh lengkap** (APBDes seimbang Rp1,23 M + posting + transaksi).

## Menjalankan dengan Firebase

1. Buat proyek di Firebase Console. Aktifkan **Authentication (Email/Password)**, **Firestore** (region `asia-southeast2`), **Storage** (untuk lampiran bukti), dan paket **Blaze** (wajib: transaksi keuangan dijalankan Cloud Functions).
2. Salin `.env.example` → `.env`, isi konfigurasi aplikasi web.
   Bila database Firestore **bukan** `(default)` (mis. bernama `siskeudes`), isi `VITE_FIREBASE_DATABASE_ID`, `FIRESTORE_DB` di `functions/.env`, dan `"database"` di `firebase.json` dengan nama yang sama. Repo ini sudah diatur untuk database `siskeudes`.
3. Salin `.firebaserc.example` → `.firebaserc`, isi project id.
4. Deploy functions, lalu rules (urutan penting: rules baru menolak penulisan keuangan dari browser, jadi fungsi `layanan` harus sudah ada):
   ```bash
   npm i -g firebase-tools
   firebase login
   cd functions && npm install && cd ..
   firebase deploy --only functions
   firebase deploy --only firestore,storage
   ```
   Baru setelah itu rollout aplikasi web (merge ke `main` untuk App Hosting).
5. **Super Admin pertama**: buat user di Authentication, lalu buat dokumen `users/{uid}` di Firestore:
   ```json
   { "uid": "<uid>", "email": "superadmin@...", "nama": "Super Admin", "role": "SUPERADMIN", "pemdaId": "sambas", "aktif": true }
   ```
   Login → aplikasi menampilkan form **Penyiapan Pemda** (membuat dokumen pemda + referensi rekening/kegiatan/sumber dana).
6. Lanjutkan di aplikasi: Parameter › Data Wilayah (kecamatan & desa) → File › Pengaturan UserID (Tambah User / Create All User).
7. Hosting: `npm run build && firebase deploy --only hosting`.
   Alternatif **Firebase App Hosting** (deploy otomatis dari GitHub): buildpack menjalankan `npm run build` lalu `npm start` (`server.mjs`, menyajikan `dist/` di `$PORT`). Atur variabel `VITE_FIREBASE_*` di `apphosting.yaml` (availability `BUILD`); tanpa itu aplikasi berjalan dalam mode lokal.

### Keamanan transaksi (validasi di server)

- Di mode Firebase, semua aksi keuangan (posting, penerimaan, SPP → cair → SPJ, pajak, mutasi, pengembalian, penutupan kas, jurnal, saldo awal, pulihkan backup) dikirim ke Cloud Function `layanan`. Fungsi ini memeriksa peran (`src/lib/rpc.ts`), lalu menjalankan aturan yang sama dengan mode lokal (`src/lib/layanan.ts`): sisa pagu, kontrol RAK dari konfigurasi kabupaten, saldo kas, kunci bulan.
- `firestore.rules` menolak penulisan langsung ke `ledger`, `spp`, `penerimaan`, `setorPajak`, `mutasi`, `pengembalian`, `posting`, `jurnal`, `saldoAwal`, `penutupanKas`, `audit`, `counter`, dan `monitoring`.
- Lampiran bukti (PDF/JPG/PNG ≤ 5 MB) diunggah lewat fungsi `unggahLampiran` ke Cloud Storage; `storage.rules` menutup akses langsung. Mode lokal menyimpan file ≤ 500 KB di browser.
- Darurat saja: `VITE_LAYANAN_SERVER=0` membuat aplikasi menulis langsung seperti versi lama (hanya bekerja bila rules lama masih aktif).
- Uji rules di emulator (perlu Java 11+): `npm run test:rules`.

### Organisasi & akun

- **Super Admin pertama** dibuat manual (langkah 5 di atas). Super Admin mengelola menu *File › Organisasi & Pendaftaran*.
- **Daftar mandiri**: pemda/lembaga membuka halaman login › tab *Daftar Organisasi* → akun login dibuat dan data masuk ke `pendaftaran/{uid}` berstatus *Menunggu*. Super Admin **menyetujui** (membuat dokumen pemda + referensi + profil Admin Kabupaten) atau **menolak** dengan alasan (pendaftar bisa mengajukan ulang).
- **Dibuatkan**: Super Admin › *Buatkan Organisasi* membuat pemda + akun Admin Kabupaten langsung (Cloud Function `buatUser`).
- **Pengguna desa** tidak mendaftar sendiri: Admin Kabupaten membuatkan akun di *File › Pengaturan UserID*.
- Mode lokal: akun demo `superadmin@demo.id / super123`.

Emulator lokal: `firebase emulators:start` lalu set `VITE_USE_EMULATOR=true` di `.env`.

## Perintah

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run build` | Typecheck + build produksi ke `dist/` |
| `npm test` | Uji logika keuangan dan laporan (Vitest) |
| `npm run typecheck` | Pemeriksaan tipe |

## Cakupan

- **File**: Pengaturan UserID (sortir, cari, Create All User), Pengaturan Menu (sembunyikan tombol per grup).
- **Parameter**: Data wilayah, kode rekening (A.2), bidang/kegiatan (A.1), sumber dana, rekening bank & perangkat desa, Setting Konfigurasi (kontrol RAK, kegiatan wajib, kertas A4/F4).
- **Data Umum Desa** (menu tersendiri), pelaksana kegiatan dimuat dari perangkat desa.
- **Perencanaan**: RPJMDes (visi, misi, kegiatan & pembiayaan), RKPDes (tarik dari RPJMDes).
- **Penganggaran**: kegiatan, isian anggaran + RAB, SiLPA otomatis per sumber dana, RAK bulanan, posting Awal/Pergeseran/Perubahan dengan status kegiatan wajib.
- **Penatausahaan**: penerimaan, SPP Panjar/Definitif/Pembiayaan dengan alur verifikasi → persetujuan → pencairan → SPJ, kontrol sisa pagu & RAK, pajak (pungut/setor), mutasi kas, penutupan kas bulanan, pengembalian belanja, tautan bukti.
- **Pembukuan**: saldo awal, jurnal otomatis (basis kas), jurnal umum dengan posting.
- **Tutup Buku & CaLK** (Pembukuan): syarat 12 bulan kas ditutup, jurnal penutup otomatis, Laporan Kekayaan Milik Desa per 31 Desember, saldo awal + SiLPA per sumber dana dibawa ke TA berikut, tahun terkunci (batal hanya Admin Kabupaten). Narasi CaLK bisa diisi atau dibiarkan otomatis.
- **Laporan** (PDF & Excel, watermark DRAFT): 45 laporan, antara lain RPJM, Pagu Indikatif, DU-RKP, RKP, APBDes, Penjabaran, Perdes/Perkades APBDes (batang tubuh + lampiran), Perubahan APBDes semula/menjadi, Perdes/Perkades Perubahan, Laporan Kekayaan Milik Desa, CaLK, RAB, RAK, RAK Perubahan (kumulatif), Cek RAB vs RAK, DPA, SPP1/2/3, Kuitansi, Register SPP/Kuitansi, BKU, Buku Bank/Tunai/Pajak/Panjar/Kegiatan, Rekap Siltap, Jurnal, Buku Besar, Neraca Saldo, LRA Semester/Tahunan, Laporan Bulanan Pelaksanaan APBDes (PP 16/2026 Pasal 124), LRA per Sumber Dana, Realisasi Dana Desa per Tahap, Laporan Pembiayaan (dana cadangan & penyertaan modal), Daftar Nominatif SPP, Daftar Temuan dan Tindak Lanjut, LPJ.
- **R3**: SPP ber-Daftar Nominatif (muat dari perangkat / impor-ekspor Excel), Bukti Potong PPh Coretax (XML BPPU/BP21 + Excel — cocokkan dulu dengan templat DJP terbaru), Pagu Indikatif & DU-RKP (usulan → RKP → APBDes, opsi `kontrolRkp`), alur pembiayaan, Dana Desa per tahap, swadaya non-kas dan setor tunai ke bank.
- **R4**:
  - **Konsolidasi & Serapan** (kabupaten/kecamatan): LRA gabungan, % serapan per desa, per sumber dana, per bidang, dan per bulan, dengan filter kecamatan dan ekspor Excel.
  - **Ekspor OMSPAN**: Excel realisasi per kegiatan, per sumber dana, dan penyaluran DD per tanggal cut-off, untuk satu atau banyak desa. Susunan kolomnya masih draf; cocokkan dulu dengan templat OMSPAN yang berlaku.
  - **Pengawasan › Temuan Pemeriksaan**: APIP, kecamatan, dan admin kabupaten mencatat temuan per transaksi. Desa menanggapi dengan bukti, lalu pemeriksa menyatakan selesai atau membuka kembali. Tersedia juga laporan Daftar Temuan dan Tindak Lanjut.
  - **Pesan Teks** kini mendukung pengumuman tetap per desa dengan tanggal berakhir, yang tampil di atas setiap halaman desa.
  - **Impor Siskeudes Desktop**: file .mde/.mdb dibaca di browser tanpa diunggah, lalu tampil pratinjau dan rekonsiliasi total. Anggaran, saldo awal, penerimaan, dan SPP yang sudah cair diimpor ke desa-tahun yang masih kosong. Pemetaan tabelnya belum diuji dengan file desktop asli, jadi cocokkan totalnya dengan laporan desktop.
- **R5** (penyesuaian Siskeudes 2.0.9.1):
  - **Cek RAB vs RAK** di halaman Anggaran Kas: total RAB/RAK, selisih per kegiatan dan per rincian, filter "hanya yang selisih". Dibuka langsung dari Posting bila RAK belum klop. Tersedia juga sebagai laporan.
  - **SPP-1** mengutip nomor Perdes/Perkades dari posting APBDes yang berlaku pada tanggal SPP (awal, pergeseran, atau perubahan) dan memuat akumulasi pencairan. Akumulasi SPP-1/SPP-2 diurutkan menurut tanggal lalu nomor SPP, jadi SPP bertanggal sama terhitung benar. Jabatan dan nama pelaksana kegiatan tampil di SPP-1/2/3, kuitansi, dan Daftar Nominatif.
  - **SPP & Pencairan**: tampilan Semua/Dalam proses/Pencairan/SPJ panjar, pencarian, filter jenis dan bulan, urut kolom, serta cetak kuitansi beberapa SPP sekaligus dalam satu PDF.
  - **Daftar Nominatif**: pada SPP yang sudah selesai, rincian penerima yang tidak direalisasikan bisa dihapus dengan alasan. Realisasi, kas, dan pungutan pajaknya dibalik, status SPP tetap selesai, dan jejaknya tercatat.
  - **Mutasi & Penutupan Kas**: filter arah dan bulan, pencarian, urut kolom, kolom penerimaan/pengeluaran per bulan, dan filter status tutup.
  - **Konsolidasi per tanggal**: anggaran dari posting terakhir yang berlaku pada tanggal itu, realisasi dan saldo kas sampai tanggal itu.
- **R6** (PMK 82/2026, berlaku untuk ADD TA 2027):
  - Penerimaan ADD mencatat jalur penyaluran: pusat (potongan DAU bulanan untuk Penghasilan Tetap), kabupaten/kota, atau pusat (potongan sanksi). Mulai TA 2027 jalur wajib diisi. BKU dan buku pembantu menampilkan jalurnya.
  - Laporan Realisasi ADD per Jalur dan Penghasilan Tetap, dengan sisa ADD pusat kumulatif.
  - Peringatan (tidak memblokir) di Beranda, Posting, Penerimaan, dan form SPP: Penghasilan Tetap bukan dari ADD, anggaran ADD berbeda dengan pagu Perbup, ADD diterima melebihi anggaran atau bagian pusat, dan SPP ADD non-siltap saat siltap belum dibayar.
  - Parameter › Pagu ADD per Desa untuk admin kabupaten (pagu Perbup dan bagian pusat). Konsolidasi punya tab ADD per jalur dan ekspor Excel kebutuhan Penghasilan Tetap seluruh desa; desa punya laporan Rekap Kebutuhan Penghasilan Tetap.
- **PP 16/2026**: dasar hukum Perdes/Perkades bawaan mengikuti tanggal penetapan (PP 43/2014 sebelum 27 Maret 2026, PP 16/2026 sesudahnya); kartu dan peringatan batas belanja 70:30 di Posting (tidak memblokir).
- **Tools**: Monitoring (posting, penutupan kas, temuan terbuka per desa), Konsolidasi, Ekspor OMSPAN, Pesan Teks, Kunci Transaksi Desa, Impor Siskeudes Desktop, Backup/Restore JSON, data simulasi, jejak audit.

## Catatan penting

- Daftar kode rekening dan kegiatan bawaan adalah **contoh** yang mengikuti pola Permendagri 20/2018. Cocokkan dengan lampiran resmi beserta perubahannya sebelum dipakai untuk desa sungguhan.
- Mode lokal menyimpan kata sandi tanpa enkripsi di browser. Gunakan hanya untuk latihan.
