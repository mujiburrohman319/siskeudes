// Tipe data inti SISKEUDES-Web.
// Semua nilai uang disimpan sebagai integer rupiah (tanpa desimal).

export type Role =
  | 'SUPERADMIN'
  | 'ADMIN_KAB'
  | 'KECAMATAN'
  | 'APIP'
  | 'OPERATOR_DESA'
  | 'KADES'
  | 'SEKDES'
  | 'KAUR_KEU'
  | 'PKA'
  | 'DOSEN'
  | 'MAHASISWA';

export const ROLE_LABEL: Record<Role, string> = {
  SUPERADMIN: 'Super Admin',
  ADMIN_KAB: 'Admin Kabupaten',
  KECAMATAN: 'Operator Kecamatan',
  APIP: 'Inspektorat / APIP',
  OPERATOR_DESA: 'Operator Desa',
  KADES: 'Kepala Desa',
  SEKDES: 'Sekretaris Desa',
  KAUR_KEU: 'Kaur Keuangan',
  PKA: 'Pelaksana Kegiatan (Kaur/Kasi)',
  DOSEN: 'Dosen (Simulasi)',
  MAHASISWA: 'Mahasiswa (Simulasi)',
};

/** Peran yang bekerja di tingkat kabupaten (bisa memilih desa mana saja). */
export const ROLE_KAB: Role[] = ['SUPERADMIN', 'ADMIN_KAB', 'KECAMATAN', 'APIP', 'DOSEN'];
/** Peran baca-saja. */
export const ROLE_READONLY: Role[] = ['KECAMATAN', 'APIP'];

export interface UserProfile {
  uid: string;
  email: string;
  nama: string;
  role: Role;
  grup?: string; // grup hak menu; default = role
  pemdaId: string;
  kecId?: string;
  desaId?: string;
  aktif?: boolean;
}

/** Pendaftaran organisasi (pemda/lembaga) mandiri dari halaman login; disetujui Super Admin. */
export type StatusPendaftaran = 'MENUNGGU' | 'DISETUJUI' | 'DITOLAK';
export type JenisInstansi = 'KABUPATEN' | 'KOTA' | 'LEMBAGA';

export const JENIS_INSTANSI_LABEL: Record<JenisInstansi, string> = {
  KABUPATEN: 'Pemerintah Kabupaten',
  KOTA: 'Pemerintah Kota',
  LEMBAGA: 'Kampus / Lembaga Pelatihan (simulasi)',
};

export interface Pendaftaran {
  uid: string;
  email: string;
  jenis: JenisInstansi;
  namaInstansi: string; // "Kabupaten Sambas"
  kodeWilayah?: string; // kode Kemendagri, mis. "61.01"
  provinsi: string;
  namaPj: string; // penanggung jawab
  jabatan: string;
  hp: string;
  catatan?: string;
  status: StatusPendaftaran;
  tglDaftar: string;
  pemdaId?: string;
  alasan?: string;
  diprosesOleh?: string;
  tglProses?: string;
}

export interface Pemda {
  id: string;
  nama: string; // "Kabupaten Sambas"
  kodeWilayah?: string; // kode Kemendagri, mis. "61.01"
  provinsi?: string;
  ibukota?: string;
  simulasi?: boolean;
  jenis?: JenisInstansi;
}

export interface Kecamatan {
  id: string;
  kode: string;
  nama: string;
}

export interface Desa {
  id: string;
  kode: string; // kode desa Kemendagri, mis. 61.01.01.2001
  nama: string;
  kecId: string;
}

export type JenisAkun = 'AKUN' | 'KELOMPOK' | 'JENIS' | 'OBJEK';

export interface RefAkun {
  id: string; // = kode
  kode: string; // 5.2.1.01
  nama: string;
  level: JenisAkun;
}

export interface RefKegiatan {
  id: string; // = kode
  kode: string; // 1.1.01
  nama: string;
  level: 'BIDANG' | 'SUBBIDANG' | 'KEGIATAN';
}

export interface RefSumberDana {
  id: string; // = kode
  kode: string; // DDS
  nama: string;
  kdRekPendapatan?: string;
}

export interface Perangkat {
  id: string;
  nama: string;
  jabatan: string;
  nik?: string;
  npwp?: string;
  bank?: string;
  noRekening?: string;
  siltap?: number;
  tunjangan?: number;
  pelaksana?: boolean;
}

export interface RekeningBank {
  id: string;
  bank: string;
  noRekening: string;
  atasNama: string;
  utama?: boolean;
}

export interface ProfilDesa {
  alamat?: string;
  telepon?: string;
  email?: string;
  namaKades?: string;
  namaSekdes?: string;
  namaKaurKeu?: string;
  noPerdesApbdes?: string;
  tglPerdesApbdes?: string;
  noPerkadesPenjabaran?: string;
  tglPerkadesPenjabaran?: string;
  namaKetuaBpd?: string;
  /** NPWP desa sebagai pemotong pajak (16 digit). */
  npwp?: string;
  /** Nomor Identitas Tempat Kegiatan Usaha desa (22 digit), untuk bukti potong Coretax. */
  nitku?: string;
  noPerkadesPerubahan?: string;
  tglPerkadesPerubahan?: string;
}

export interface KonfigurasiKab {
  kontrolRAK: boolean;
  kertas: 'A4' | 'F4';
  kegiatanWajib: string[]; // kode kegiatan yang wajib dianggarkan sebelum posting
  wajibLampiran: boolean;
  /** Bila aktif: posting Awal Tahun ditolak bila kegiatan belanja tidak ada di RKP atau pendapatan melebihi pagu indikatif. */
  kontrolRkp?: boolean;
  /** Kode Objek Pajak Coretax per jenis PPh, dipakai saat membuat XML bukti potong. */
  kodeObjekPajak?: Partial<Record<'PPH21' | 'PPH22' | 'PPH23' | 'PPH4_2', string>>;
  /** Dasar hukum "Mengingat" pada batang tubuh Perdes/Perkades APBDes, satu per baris. Kosong = daftar bawaan menurut tanggal peraturan. */
  dasarHukumPerdes?: string[];
  /** Pagu ADD per desa (PMK 82/2026), diisi admin kabupaten. */
  paguAdd?: PaguAddDesa[];
  /** Nomor Perbup/Perwali pembagian ADD. */
  perbupAdd?: string;
  /** hakMenu[grup][menuKey][aksi] = false berarti tombol disembunyikan */
  hakMenu: Record<string, Record<string, Partial<Record<AksiMenu, boolean>>>>;
}

export type AksiMenu = 'tambah' | 'ubah' | 'hapus' | 'cetak';

// ---------------- Perencanaan ----------------
export interface RpjmKegiatan {
  id: string;
  jenis: 'KEGIATAN' | 'PEMBIAYAAN';
  kdKeg?: string; // untuk kegiatan
  kdRek?: string; // untuk pembiayaan
  uraian: string;
  lokasi?: string;
  sasaran?: string;
  volume?: string;
  tahun: number[]; // tahun pelaksanaan
  biaya: number; // perkiraan biaya per tahun
  sumberDana?: string;
}

export interface RpjmVisi {
  periodeAwal: number;
  periodeAkhir: number;
  visi: string;
  misi: string;
}

export interface RkpKegiatan {
  id: string;
  rpjmId?: string;
  jenis: 'KEGIATAN' | 'PEMBIAYAAN';
  kdKeg?: string;
  kdRek?: string;
  uraian: string;
  lokasi?: string;
  volume?: string;
  sasaran?: string;
  biaya: number;
  sumberDana?: string;
  pola?: 'SWAKELOLA' | 'KERJASAMA' | 'PIHAK_KETIGA';
  pelaksana?: string;
  prioritas?: number;
  /** Asal usulan DU-RKP, bila kegiatan ini berasal dari usulan. */
  usulanId?: string;
}

/** Pagu indikatif desa per sumber dana (dari surat pagu kabupaten), id = kode sumber dana. */
export interface PaguIndikatif {
  id: string;
  sumberDana: string;
  nilai: number;
  keterangan?: string;
}

export type AsalUsulan = 'MUSDUS' | 'MUSDES' | 'RPJM' | 'LAINNYA';
export type StatusUsulan = 'USULAN' | 'DITERIMA' | 'DITOLAK';

/** Daftar Usulan RKP Desa (DU-RKP) hasil musyawarah dusun/desa. */
export interface UsulanRkp {
  id: string;
  asal: AsalUsulan;
  pengusul: string;
  kdKeg?: string;
  uraian: string;
  lokasi?: string;
  volume?: string;
  sasaran?: string;
  biaya: number;
  sumberDana?: string;
  prioritas?: number;
  status: StatusUsulan;
  rkpId?: string;
  alasan?: string;
}

// ---------------- Penganggaran ----------------
export type KelompokAnggaran = 'PENDAPATAN' | 'BELANJA' | 'PEMBIAYAAN1' | 'PEMBIAYAAN2';

export interface KegiatanAnggaran {
  id: string; // = kdKeg
  kdKeg: string;
  nama: string;
  pelaksanaId?: string;
  pelaksana?: string;
  lokasi?: string;
  waktu?: string;
  keluaran?: string;
}

export interface RabItem {
  uraian: string;
  volume: number;
  satuan: string;
  harga: number;
}

export interface RincianAnggaran {
  id: string;
  kelompok: KelompokAnggaran;
  kdKeg?: string; // hanya untuk BELANJA
  kdRek: string;
  sumberDana: string;
  rab: RabItem[];
  nilai: number; // jumlah RAB
  rak: number[]; // 12 bulan
}

export type JenisPosting = 'AWAL' | 'PERGESERAN' | 'PERUBAHAN';

export interface SnapshotRincian {
  id: string;
  kelompok: KelompokAnggaran;
  kdKeg?: string;
  kdRek: string;
  sumberDana: string;
  nilai: number;
  rak: number[];
}

export interface Posting {
  id: string;
  no: number;
  jenis: JenisPosting;
  tgl: string;
  dasarHukum: string; // nomor Perdes/Perkades
  tglDasarHukum?: string;
  rincian: SnapshotRincian[];
  total: { pendapatan: number; belanja: number; pembiayaan1: number; pembiayaan2: number };
  oleh: string;
}

// ---------------- Penatausahaan ----------------
export type JenisKas = 'BANK' | 'TUNAI';
export type JenisSpp = 'PANJAR' | 'DEFINITIF' | 'PEMBIAYAAN';
export type StatusSpp = 'DRAFT' | 'DIVERIFIKASI' | 'DISETUJUI' | 'DICAIRKAN' | 'SELESAI' | 'DITOLAK';

export type JenisPajak = 'PPN' | 'PPH21' | 'PPH22' | 'PPH23' | 'PPH4_2' | 'PAJAK_DAERAH';

export interface PajakItem {
  jenis: JenisPajak;
  nilai: number;
}

export interface SppRincian {
  kdRek: string;
  sumberDana: string;
  nilai: number;
}

export interface BuktiPengeluaran {
  id: string;
  noBukti: string;
  tgl: string;
  penerima: string;
  alamat?: string;
  npwp?: string;
  bank?: string;
  noRekening?: string;
  uraian: string;
  kdRek: string;
  sumberDana: string;
  nilai: number; // bruto
  pajak: PajakItem[];
  lampiranUrl?: string;
}

export interface JejakStatus {
  oleh: string;
  tgl: string;
  catatan?: string;
}

export interface Spp {
  id: string;
  noSpp: string;
  tgl: string;
  jenis: JenisSpp;
  kdKeg?: string;
  uraian: string;
  status: StatusSpp;
  rincian: SppRincian[];
  bukti: BuktiPengeluaran[];
  kas: JenisKas;
  /** Belanja dari swadaya non-kas (barang/tenaga): realisasi tanpa mengurangi kas. Hanya SPP definitif. */
  nonKas?: boolean;
  /** SPP ber-Daftar Nominatif: bukti dibentuk dari daftar penerima (siltap, tunjangan, honor). */
  dn?: boolean;
  /** Rincian kuitansi DN yang dihapus setelah SPP final karena tidak direalisasikan (jejak, tidak dihitung). */
  buktiBatal?: (BuktiPengeluaran & { dibatalkan: { tgl: string; oleh: string; alasan: string } })[];
  verifikasi?: JejakStatus;
  persetujuan?: JejakStatus;
  pencairan?: JejakStatus & { noBukti: string };
  ditolak?: JejakStatus;
  spj?: {
    tgl: string;
    bukti: BuktiPengeluaran[];
    sisa: number;
    kasSisa: JenisKas;
    oleh: string;
  };
}

export interface Penerimaan {
  id: string;
  noBukti: string;
  tgl: string;
  kdRek: string;
  sumberDana: string;
  uraian: string;
  penyetor?: string;
  nilai: number;
  kas: JenisKas;
  /** Swadaya barang/tenaga: dicatat sebagai realisasi pendapatan tanpa menambah kas. */
  nonKas?: boolean;
  /** Tahap penyaluran Dana Desa (1/2/3). */
  tahap?: number;
  /** Jalur penyaluran ADD (PMK 82/2026 Pasal 5): wajib untuk rekening 4.2.3 mulai TA 2027. */
  jalurAdd?: JalurAdd;
  lampiranUrl?: string;
}

/**
 * Jalur penyaluran ADD menurut PMK 82/2026:
 * PUSAT_DAU = potongan DAU bulanan RKUN → RKD, diprioritaskan untuk Penghasilan Tetap (Pasal 5 ayat 4, Pasal 6);
 * KABUPATEN = sisa ADD bulanan RKUD → RKD (Pasal 5 ayat 5–6);
 * PUSAT_SANKSI = potongan DAU/DBH karena kabupaten tidak memenuhi ADD minimal, RKUN → RKD (Pasal 16, 19).
 */
export type JalurAdd = 'PUSAT_DAU' | 'KABUPATEN' | 'PUSAT_SANKSI';

/** Pagu ADD satu desa dari Perbup (Pasal 4) dan rincian potongan DAU dari keputusan DJPK (Pasal 6 ayat 7). */
export interface PaguAddDesa {
  desaId: string;
  /** Pagu ADD desa setahun menurut peraturan bupati/wali kota. */
  pagu: number;
  /** Bagian ADD yang disalurkan langsung dari pusat (potongan DAU) setahun. */
  paguPusat?: number;
}

export interface SetorPajak {
  id: string;
  noBukti: string;
  tgl: string;
  jenis: JenisPajak;
  nilai: number;
  kas: JenisKas;
  ntpn?: string;
  kodeBilling?: string;
  lampiranUrl?: string;
}

export interface Mutasi {
  id: string;
  noBukti: string;
  tgl: string;
  dari: JenisKas;
  ke: JenisKas;
  nilai: number;
  uraian: string;
  /** Nomor slip setoran bank (penyetoran tunai ke bank). */
  noSlip?: string;
  lampiranUrl?: string;
}

export interface Pengembalian {
  id: string;
  noBukti: string;
  tgl: string;
  kdKeg?: string;
  kdRek: string;
  sumberDana: string;
  nilai: number;
  kas: JenisKas;
  uraian: string;
  lampiranUrl?: string;
}

export interface PenutupanKas {
  id: string; // "01".."12"
  bulan: number;
  tgl: string;
  saldoBank: number;
  saldoTunai: number;
  oleh: string;
  dikunciKab?: boolean;
  dikunciOleh?: string;
}

export type JenisLedger =
  | 'PENDAPATAN'
  | 'SILPA'
  | 'PEMBIAYAAN_TERIMA'
  | 'BELANJA'
  | 'PANJAR'
  | 'SPJ_PANJAR'
  | 'KEMBALI_PANJAR'
  | 'PEMBIAYAAN_KELUAR'
  | 'PUNGUT_PAJAK'
  | 'SETOR_PAJAK'
  | 'MUTASI_MASUK'
  | 'MUTASI_KELUAR'
  | 'PENGEMBALIAN';

/** Satu baris buku. kas=null berarti transaksi non-kas (SPJ panjar, realisasi SILPA). */
export interface Ledger {
  id: string;
  tgl: string;
  bulan: number;
  noBukti: string;
  uraian: string;
  jenis: JenisLedger;
  kas: JenisKas | null;
  kasLawan?: JenisKas; // untuk mutasi
  masuk: number;
  keluar: number;
  kdRek?: string;
  kdKeg?: string;
  sumberDana?: string;
  pajak?: JenisPajak;
  refType: string;
  refId: string;
  /** realisasi anggaran (+) atau pengurang realisasi (-) untuk LRA */
  realisasi?: number;
  /** Jalur penyaluran ADD (penerimaan 4.2.3). */
  jalurAdd?: JalurAdd;
}

export interface SaldoAwal {
  kasBank: number;
  kasTunai: number;
  panjar: number;
  utangPajak: number;
  // Kekayaan non-kas per 1 Januari (Laporan Kekayaan Milik Desa tahun lalu). Opsional.
  piutang?: number;
  persediaan?: number;
  investasi?: number; // penyertaan modal desa (BUM Desa)
  asetTetap?: number;
  danaCadangan?: number;
  asetLain?: number;
  utangLain?: number;
  /** Diisi otomatis oleh Tutup Buku tahun sebelumnya. */
  dariTutupBuku?: number;
  keterangan?: string;
}

/** Hasil tutup buku tahunan: ta/{ta}/tutupBuku/main. */
export interface TutupBuku {
  id: string;
  tgl: string;
  oleh: string;
  /** Laporan Kekayaan Milik Desa per 31 Desember. */
  neraca: Neraca;
  /** SiLPA per sumber dana (dibawa ke rincian 6.1.1.01 tahun berikut). */
  silpa: Record<string, number>;
  jurnalPenutupId: string;
}

/** Laporan Kekayaan Milik Desa (neraca) dalam rupiah. */
export interface Neraca {
  kasBank: number;
  kasTunai: number;
  panjar: number;
  piutang: number;
  persediaan: number;
  investasi: number;
  asetTetap: number;
  danaCadangan: number;
  asetLain: number;
  utangPajak: number;
  utangLain: number;
  totalAset: number;
  totalKewajiban: number;
  kekayaanBersih: number;
}

/** Narasi CaLK yang diisi desa: ta/{ta}/calk/main. Bagian kosong diisi teks otomatis. */
export interface NarasiCalk {
  pendahuluan?: string;
  ekonomi?: string;
  kebijakan?: string;
  penjelasan?: string;
  penutup?: string;
}

export interface JurnalBaris {
  akun: string;
  debet: number;
  kredit: number;
}

export interface Jurnal {
  id: string;
  no: string;
  tgl: string;
  uraian: string;
  baris: JurnalBaris[];
  posted: boolean;
  /** UMUM (default), PENYESUAIAN, atau PENUTUP (dibuat Tutup Buku). */
  jenis?: 'UMUM' | 'PENYESUAIAN' | 'PENUTUP';
  lampiranUrl?: string;
}

export interface Pesan {
  id: string;
  tgl: string;
  judul: string;
  isi: string;
  untukDesa: string; // 'ALL' atau desaId
  oleh: string;
  /** Pesan statis: tampil sebagai pengumuman tetap di atas halaman desa sampai tanggal `sampai`. */
  statis?: boolean;
  sampai?: string;
}

// ---------------- Pengawasan (APIP) ----------------
export type StatusTemuan = 'TERBUKA' | 'DITANGGAPI' | 'SELESAI';
export type TingkatTemuan = 'RENDAH' | 'SEDANG' | 'TINGGI';
export type KategoriTemuan = 'ADMINISTRASI' | 'KEUANGAN' | 'PAJAK' | 'ASET' | 'LAINNYA';
export type RefTemuan = 'spp' | 'penerimaan' | 'setorPajak' | 'mutasi' | 'pengembalian' | 'jurnal' | 'anggaran' | 'umum';

export interface TanggapanTemuan { waktu: string; oleh: string; teks: string; lampiranUrl?: string; pemeriksa?: boolean }

/** Catatan temuan pemeriksaan APIP/kecamatan atas satu transaksi atau hal umum; desa menanggapi. */
export interface Temuan {
  id: string;
  no: string;
  tgl: string;
  refJenis: RefTemuan;
  refId?: string;
  /** Uraian singkat transaksi yang diperiksa (no. bukti, uraian), disimpan agar tetap terbaca bila transaksi berubah. */
  refLabel?: string;
  kategori: KategoriTemuan;
  tingkat: TingkatTemuan;
  uraian: string;
  rekomendasi?: string;
  /** Nilai temuan (mis. kelebihan bayar) dalam rupiah, opsional. */
  nilai?: number;
  batasTgl?: string;
  status: StatusTemuan;
  pemeriksa: string;
  tanggapan: TanggapanTemuan[];
  ditutup?: { tgl: string; oleh: string; catatan?: string };
}

export interface Monitoring {
  id: string; // `${ta}_${desaId}`
  ta: number;
  desaId: string;
  postingTerakhir?: JenisPosting;
  postingNo?: number;
  postingTgl?: string;
  bulanTutup?: number; // bulan terakhir yang sudah ditutup
  anggaranBelanja?: number;
  realisasiBelanja?: number;
  tutupBuku?: boolean;
  /** Jumlah temuan pengawasan yang belum selesai. */
  temuanTerbuka?: number;
  /** Ringkasan realisasi seluruh transaksi tercatat saat terakhir diperbarui (posting, tutup kas, tutup buku, hitung ulang). */
  ringkasan?: import('./keuangan').RingkasanRealisasi;
  diperbarui: string;
}

export interface Audit {
  id: string;
  waktu: string;
  oleh: string;
  aksi: string;
  ref: string;
  catatan?: string;
}
