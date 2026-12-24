# CLAUDE.md — SISKEUDES-Web

Web clone of Siskeudes 2.0.8 (Indonesian village finance app). UI text, identifiers, and docs are in **Bahasa Indonesia**; keep it that way.

## Stack
React 18 + TypeScript (strict) + Vite 5 + Ant Design 5 + Firebase 11 (Auth, Firestore, Functions v2). Reports: pdfmake 0.2 + ExcelJS (lazy-loaded). Tests: Vitest.

## Commands
- `npm run dev` — dev server (local mode if no `.env`)
- `npm test` — business-logic + report tests (must stay green)
- `npm run test:rules` — Firestore/Storage rules tests in the emulator (`tests/rules/`, needs Java 11+)
- `npm run typecheck` / `npm run build`
- `cd functions && npm run build` — Cloud Functions (tsc typecheck + esbuild bundle of `functions/src` **and** the shared `src/lib` code into `lib/index.js`)
- `npm start` — serve `dist/` on `$PORT` (Firebase App Hosting entrypoint, `server.mjs`; config in `apphosting.yaml`). **Do not remove the `start` script** — App Hosting rollouts fail without it.

## Architecture (read these first)
- `src/lib/store/` — **DataStore abstraction**. `local.ts` (localStorage, used for simulation/classroom and tests) and `firebase.ts` (Firestore). `index.ts` picks Firebase when `VITE_FIREBASE_PROJECT_ID` is set. All app code goes through this interface (`list/get/set/remove/write(batch)/subscribe/nextNumber/auth`). Don't call Firestore SDK directly from pages.
- `src/lib/paths.ts` — Firestore layout: `pemda/{p}/desa/{d}/ta/{ta}/{koleksi}/{id}`; desa-level `perangkat, rekeningBank, rpjm, umum`; pemda-level `refAkun, refKegiatan, refSumberDana, konfigurasi/{ta}, pesan, monitoring, kecamatan, desa`; `users/{uid}`.
- `src/lib/types.ts` — all domain types. Money is **integer rupiah**.
- `src/lib/keuangan.ts` — pure functions (sisa pagu, saldo kas/pajak/panjar, LRA, jurnal otomatis, validasi posting, `hitungNeraca` Laporan Kekayaan Milik Desa on a cash basis, jurnal penutup, `pasanganPerubahan`). Unit-tested.
- `src/lib/layanan.ts` — **all write-side business rules** (posting, SPP flow, pencairan, SPJ, penerimaan, pajak, mutasi, penutupan kas, kunci, jurnal, pulihkan backup). They validate, then write the source doc + `ledger` rows + `audit` + `monitoring` in one batch.
- `src/lib/aksi.ts` — **what pages import** (same signatures as layanan). Firebase mode → `store.panggil('layanan', …)` runs it in the Cloud Function; local mode → calls layanan directly. New write action = function in layanan.ts + entry in `DAFTAR_AKSI` (`src/lib/rpc.ts`, with its role permission) + export in aksi.ts.
- `src/lib/rpc.ts` — server gate: `periksaIzin` (role/desa, mirrors `canWriteDesa` in rules), `cekInput` (no `_` fields, safe ids, ISO dates, integer rupiah), and server-side overrides (kontrolRAK, kegiatanWajib from konfigurasi). Tested in `rpc.test.ts`. Roles per SPP step live in `src/lib/peran.ts` (shared with UI).
- **Ledger model**: every cash/realisation event is a `ledger` doc (`jenis`, `kas` BANK/TUNAI/null, `masuk`, `keluar`, `realisasi`, `kdKeg`, `kdRek`, `sumberDana`, `pajak`). BKU, buku pembantu, LRA, jurnal all derive from ledger. Source docs store `_ledger: string[]` for deletion.
- `src/lib/laporan/` — `generator.ts` builds a format-neutral `Laporan` model; `pdf.ts`, `excel.ts`, and the preview in `pages/laporan/Laporan.tsx` render it. Add a report = add to `DAFTAR_LAPORAN` + a `case` in `buatLaporan`.
- `src/context/App.tsx` — session (profile, pemda, desa aktif, TA, konfigurasi, referensi), `hak(menu, aksi)` button permissions, `bisaSpp(aksi)` role checks, `useAksi()` error/success wrapper.
- `src/lib/organisasi.ts` — organisation onboarding: self-registration (`pendaftaran/{uid}`, status MENUNGGU/DISETUJUI/DITOLAK), Super Admin approval (creates pemda + referensi + ADMIN_KAB profile), and direct creation. Tested in `organisasi.test.ts`. Logged-in users without a profile see `pages/StatusAkun.tsx`.
- `src/components/CrudPage.tsx` — generic list+modal form used by most master/transaction pages.
- `src/menu.ts` — menu tree (keys double as hak-menu keys).
- `firestore.rules` — tenant isolation, read-only roles; financial collections (`koleksiServer()`) and `monitoring` are **server-write-only**. Profile fields may be missing: use `me().get('aktif', true)`, never `me().aktif`.
- `storage.rules` — closed; lampiran go through the `unggahLampiran` callable (tokenized download URL). Client helper `src/lib/lampiran.ts`, UI `components/LampiranInput.tsx`.
- `functions/src/index.ts` — callables `buatUser`, `layanan` (runs rpc → layanan with `adminStore.ts`, serialized per desa-TA by a lease lock in `counter/_kunci`), `unggahLampiran`. Deploy order: functions → rules → web.

## Conventions
- Business rule changes go in `layanan.ts`/`keuangan.ts` with a test in `layanan.test.ts` or `laporan/laporan.test.ts`.
- Error messages thrown from layanan are user-facing Indonesian sentences.
- Firestore rejects `undefined`; stores call `clean()` — keep it that way.
- Dates are ISO `YYYY-MM-DD` strings; month = `bulanDari(tgl)`.

## Status / known gaps (backlog, in priority order)
1. ~~Rules emulator tests~~ done (`tests/rules/`). ~~Move layanan writes to Cloud Functions~~ done (`layanan` callable). ~~Lampiran upload~~ done (`unggahLampiran`). Not yet enforced on the server: `konfigurasi.wajibLampiran`; rincian/kegiatan/RKP are still client-written (re-validated at posting).
3. Hak menu (`konfigurasi.hakMenu`) is enforced in UI only; add rules enforcement if needed.
4. ~~R3 PRD (F-07 DN, F-08 Coretax, F-09 pagu/DU-RKP, F-10 pembiayaan, F-12 DD per tahap, F-14 swadaya)~~ done: `src/lib/dn.ts` (DN Excel, `Spp.dn`), `src/lib/coretax.ts` (XML BPPU/BP21 — **tag names not verified against the current DJP template**; pajak.go.id unreachable from dev network, check before relying on it; kode objek pajak in `konfigurasi.kodeObjekPajak`, NPWP/NITKU in `umum/profil`), `ta/{ta}/paguIndikatif` + `ta/{ta}/usulan` (client-written), `konfigurasi.kontrolRkp` (also checks 6.2 pembiayaan vs RKP; `ambilPembiayaanRkp` pulls RKP PEMBIAYAAN rows into rincian), non-kas swadaya = ledger `kas: null` via akun 1.1.4.01.
5. ~~R4 PRD (F-15 impor desktop, F-16 OMSPAN, F-17 konsolidasi, F-18 pengawasan)~~ done:
   - F-17: `ringkasanRealisasi`/`gabungRingkasan` in keuangan.ts; `monitoring.ringkasan` (arrays, not maps — monitoring is written with merge) is refreshed at posting, tutup kas, tutup buku and by the `perbaruiRingkasan` action ("Hitung ulang" in `pages/tools/Konsolidasi.tsx`). It counts all recorded ledger rows; `bulanTutup` shows the closed month separately.
   - F-16: `src/lib/omspan.ts` (`VERSI_OMSPAN = 'draf-2026'`). **The column layout is a draft, not checked against the DJPb OMSPAN template**; figures are tested equal to LRA at the cut-off.
   - F-18: `ta/{ta}/temuan` (server-write-only). Actions `simpanTemuan/tutupTemuan/hapusTemuan` use izin `'awas'` (`ROLE_PENGAWAS`; KECAMATAN only for desa in its `kecId`, checked in `jalankanAksi`); `tanggapiTemuan` is izin `'tulis'`. Report `temuan`. Pesan `statis` + `sampai` = pengumuman tetap shown by `PengumumanTetap` in Layout.
   - F-15: `src/lib/desktop.ts` reads .mde/.mdb in the browser via `mdb-reader` (lazy; polyfills `buffer`/`process`, vite aliases `stream`/`events`). **Siskeudes table/column names (Ta_RABRinci, Ta_TBP, Ta_SPP, Ta_SPPBukti, Ta_SPPPot, Ta_Pencairan, Ta_SaldoAwal…) follow the commonly known 2.0.x schema and were only tested on a synthetic fixture, not on a real desktop file.** Import only into an empty desa-TA, through aksi (same validation as manual entry); per-row failures are reported, not fatal. Panjar (UM) imported as definitif at SPJ value; DD tahap assigned in receipt order.
   Still open: BigQuery, OMSPAN/Coretax template verification, real-file test of the desktop import.
7. Verify reference code lists (`src/lib/referensi.ts`) against the official Permendagri 20/2018 lampiran + SE Mendagri 100.3.2.3/4716/SJ (2026).
8. ~~Tutup buku tahunan + carry-forward SiLPA/saldo~~ done (`tutupBuku`/`batalTutupBuku` in layanan, `ta/{ta}/tutupBuku/main` server-write-only; next TA `saldoAwal.dariTutupBuku`, `buatSilpaOtomatis` reads previous `tutupBuku.silpa`). A TA with tutupBuku rejects posting, jurnal, saldo awal and buka kas.
9. ~~R5 = Siskeudes 2.0.9.1 gap (F-19..F-26)~~ done: `cekRabRak` (keuangan, UI in `Rak.tsx` `?cek=1`, report `cekRabRak`; `validasiPosting` summarises RAK errors); `postingPada`/`sppSebelum`/`nomorUrutSpp` in keuangan (SPP order = tgl, then numeric nomor); generator `dasarHukumSpp`/`pelaksanaKeg`/`nomorPeraturan` (kegiatan.pelaksana is "Jabatan - Nama", or a bare jabatan in seed data); action `hapusBuktiDn` (izin cairkan; removes the bukti's BELANJA + PUNGUT_PAJAK ledger rows, keeps `spp.buktiBatal`, refuses if that pajak was already disetor); report `kuitansi` takes `sppIds`; report `rakPerubahan`; `ringkasanPadaTanggal` for Konsolidasi per tanggal (computed client-side from each desa's posting + ledger, not from monitoring). Still open from the 2.0.9.1 note: none (PMK 82/2026 handled in R6).
10. ~~R6 = PMK 82/2026 ADD (F-27..F-31)~~ done: `Penerimaan.jalurAdd`/`Ledger.jalurAdd` (`PUSAT_DAU`/`KABUPATEN`/`PUSAT_SANKSI`; required for 4.2.3 from TA 2027 = `TA_PMK_82`, missing jalur counts as KABUPATEN); keuangan `realisasiAddPerBulan`, `peringatanAdd` (siltap not from ADD, anggaran ≠ pagu Perbup, siltap > ADD, kelebihan salur Pasal 5(7)) shown in Posting/Beranda/Penerimaan, `peringatanSppAdd` (SPP form, non-blocking), `kebutuhanSiltap`/`kategoriSiltap`; `RingkasanRealisasi.add` (optional; old monitoring docs lack it); `konfigurasi.paguAdd[]` + `perbupAdd` written by admin kab in `pages/parameter/PaguAdd.tsx`; reports `realisasiAdd`, `kebutuhanSiltap` (DataLap now has `perangkat`); Konsolidasi tab "ADD per jalur" + Excel "Kebutuhan Siltap". Penghasilan Tetap = 5.1.1.01 + 5.1.2.01 (`REK_SILTAP`). Not yet: the Dana Desa 2027 PMK (still a draft).
11. PP 16/2026 (replaces PP 43/2014 from 2026-03-27): `dasarHukumPerdes(daftar, tgl)` in referensi.ts picks the default "Mengingat" list by regulation date (a stored copy of the old default counts as not customised); report `lraBulanan` (Pasal 124; budget = `postingPada` end of month, DRAFT until that month's kas is closed; **column layout is ours, no official format yet**); `batasBelanja7030` in keuangan.ts (Pasal 121; warning only, tanah bengkok exception not computed). Backup restore accepts dotted IDs (kegiatan id = kode).
