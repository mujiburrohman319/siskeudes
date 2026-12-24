// Referensi awal kode rekening (Lampiran A.2), bidang/kegiatan (Lampiran A.1), dan sumber dana.
// PENTING: daftar ini adalah CONTOH yang disusun mengikuti pola Permendagri 20/2018.
// Sebelum dipakai untuk desa sungguhan, cocokkan dengan lampiran resmi beserta perubahannya
// (termasuk SE Mendagri 100.3.2.3/4716/SJ Tahun 2026). Admin Kabupaten dapat menambah/mengubah
// referensi di menu Parameter > Referensi.
import type { JenisAkun, JenisPajak, RefAkun, RefKegiatan, RefSumberDana } from './types';

const a = (kode: string, nama: string): RefAkun => {
  const n = kode.split('.').length;
  const level: JenisAkun = n === 1 ? 'AKUN' : n === 2 ? 'KELOMPOK' : n === 3 ? 'JENIS' : 'OBJEK';
  return { id: kode, kode, nama, level };
};

export const REF_AKUN: RefAkun[] = [
  a('4', 'PENDAPATAN'),
  a('4.1', 'Pendapatan Asli Desa'),
  a('4.1.1', 'Hasil Usaha Desa'),
  a('4.1.1.01', 'Bagi Hasil BUM Desa'),
  a('4.1.1.90', 'Lain-lain Hasil Usaha Desa'),
  a('4.1.2', 'Hasil Aset Desa'),
  a('4.1.2.01', 'Pengelolaan Tanah Kas Desa'),
  a('4.1.2.02', 'Tambatan Perahu'),
  a('4.1.2.03', 'Pasar Desa'),
  a('4.1.2.04', 'Tempat Pemandian Umum'),
  a('4.1.2.90', 'Lain-lain Hasil Aset Desa'),
  a('4.1.3', 'Swadaya, Partisipasi dan Gotong Royong'),
  a('4.1.3.01', 'Swadaya, Partisipasi dan Gotong Royong'),
  a('4.1.4', 'Lain-lain Pendapatan Asli Desa'),
  a('4.1.4.01', 'Hasil Pungutan Desa'),
  a('4.1.4.90', 'Lain-lain Pendapatan Asli Desa'),
  a('4.2', 'Pendapatan Transfer'),
  a('4.2.1', 'Dana Desa'),
  a('4.2.1.01', 'Dana Desa'),
  a('4.2.2', 'Bagian dari Hasil Pajak dan Retribusi Daerah'),
  a('4.2.2.01', 'Bagi Hasil Pajak dan Retribusi Daerah'),
  a('4.2.3', 'Alokasi Dana Desa'),
  a('4.2.3.01', 'Alokasi Dana Desa'),
  a('4.2.4', 'Bantuan Keuangan Provinsi'),
  a('4.2.4.01', 'Bantuan Keuangan dari APBD Provinsi'),
  a('4.2.5', 'Bantuan Keuangan Kabupaten/Kota'),
  a('4.2.5.01', 'Bantuan Keuangan dari APBD Kabupaten/Kota'),
  a('4.3', 'Pendapatan Lain-lain'),
  a('4.3.1', 'Penerimaan dari Hasil Kerja Sama Antar Desa'),
  a('4.3.1.01', 'Penerimaan dari Hasil Kerja Sama Antar Desa'),
  a('4.3.2', 'Penerimaan dari Hasil Kerja Sama dengan Pihak Ketiga'),
  a('4.3.2.01', 'Penerimaan dari Hasil Kerja Sama dengan Pihak Ketiga'),
  a('4.3.4', 'Hibah dan Sumbangan dari Pihak Ketiga'),
  a('4.3.4.01', 'Hibah dan Sumbangan dari Pihak Ketiga'),
  a('4.3.6', 'Bunga Bank'),
  a('4.3.6.01', 'Bunga Bank'),
  a('4.3.9', 'Lain-lain Pendapatan Desa yang Sah'),
  a('4.3.9.01', 'Lain-lain Pendapatan Desa yang Sah'),

  a('5', 'BELANJA'),
  a('5.1', 'Belanja Pegawai'),
  a('5.1.1', 'Penghasilan Tetap dan Tunjangan Kepala Desa'),
  a('5.1.1.01', 'Penghasilan Tetap Kepala Desa'),
  a('5.1.1.02', 'Tunjangan Kepala Desa'),
  a('5.1.2', 'Penghasilan Tetap dan Tunjangan Perangkat Desa'),
  a('5.1.2.01', 'Penghasilan Tetap Perangkat Desa'),
  a('5.1.2.02', 'Tunjangan Perangkat Desa'),
  a('5.1.3', 'Jaminan Sosial Kepala Desa dan Perangkat Desa'),
  a('5.1.3.01', 'Jaminan Kesehatan Kepala Desa'),
  a('5.1.3.02', 'Jaminan Kesehatan Perangkat Desa'),
  a('5.1.3.03', 'Jaminan Ketenagakerjaan Kepala Desa'),
  a('5.1.3.04', 'Jaminan Ketenagakerjaan Perangkat Desa'),
  a('5.1.4', 'Tunjangan BPD'),
  a('5.1.4.01', 'Tunjangan Kedudukan BPD'),
  a('5.1.4.02', 'Tunjangan Kinerja BPD'),
  a('5.2', 'Belanja Barang dan Jasa'),
  a('5.2.1', 'Belanja Barang Perlengkapan'),
  a('5.2.1.01', 'Belanja Perlengkapan Alat Tulis Kantor dan Benda Pos'),
  a('5.2.1.02', 'Belanja Perlengkapan Alat-alat Listrik'),
  a('5.2.1.03', 'Belanja Perlengkapan Alat Rumah Tangga dan Kebersihan'),
  a('5.2.1.04', 'Belanja Bahan Bakar Minyak/Gas'),
  a('5.2.1.05', 'Belanja Perlengkapan Cetak/Penggandaan'),
  a('5.2.1.06', 'Belanja Barang Konsumsi (Makan/Minum)'),
  a('5.2.1.07', 'Belanja Bahan/Bibit Tanaman'),
  a('5.2.1.99', 'Belanja Barang Perlengkapan Lainnya'),
  a('5.2.2', 'Belanja Jasa Honorarium'),
  a('5.2.2.01', 'Belanja Jasa Honorarium Tim Pelaksana Kegiatan'),
  a('5.2.2.02', 'Belanja Jasa Honorarium Pembantu Tugas Umum Desa/Operator'),
  a('5.2.2.03', 'Belanja Jasa Honorarium/Insentif Pelayanan Desa'),
  a('5.2.2.04', 'Belanja Jasa Honorarium Narasumber/Ahli'),
  a('5.2.3', 'Belanja Perjalanan Dinas'),
  a('5.2.3.01', 'Belanja Perjalanan Dinas Dalam Kabupaten/Kota'),
  a('5.2.3.02', 'Belanja Perjalanan Dinas Luar Kabupaten/Kota'),
  a('5.2.3.03', 'Belanja Kursus/Pelatihan'),
  a('5.2.4', 'Belanja Jasa Sewa'),
  a('5.2.4.01', 'Belanja Jasa Sewa Bangunan/Gedung/Ruang'),
  a('5.2.4.02', 'Belanja Jasa Sewa Peralatan/Perlengkapan'),
  a('5.2.4.03', 'Belanja Jasa Sewa Sarana Mobilitas'),
  a('5.2.5', 'Belanja Operasional Perkantoran'),
  a('5.2.5.01', 'Belanja Jasa Langganan Listrik'),
  a('5.2.5.02', 'Belanja Jasa Langganan Air Bersih'),
  a('5.2.5.04', 'Belanja Jasa Langganan Telepon'),
  a('5.2.5.05', 'Belanja Jasa Langganan Internet'),
  a('5.2.6', 'Belanja Pemeliharaan'),
  a('5.2.6.01', 'Belanja Pemeliharaan Mesin dan Suku Cadang'),
  a('5.2.6.02', 'Belanja Pemeliharaan Bangunan'),
  a('5.2.6.03', 'Belanja Pemeliharaan Jalan'),
  a('5.2.6.04', 'Belanja Pemeliharaan Jembatan'),
  a('5.2.6.05', 'Belanja Pemeliharaan Irigasi/Saluran/Air Bersih'),
  a('5.2.7', 'Belanja Barang dan Jasa yang Diserahkan kepada Masyarakat'),
  a('5.2.7.01', 'Belanja Barang dan Jasa yang Diserahkan kepada Masyarakat'),
  a('5.2.7.02', 'Belanja Barang dan Jasa yang Diserahkan kepada Kelompok Masyarakat'),
  a('5.3', 'Belanja Modal'),
  a('5.3.1', 'Belanja Modal Pengadaan Tanah'),
  a('5.3.1.01', 'Belanja Modal Pengadaan Tanah'),
  a('5.3.2', 'Belanja Modal Peralatan, Mesin dan Alat Berat'),
  a('5.3.2.01', 'Belanja Modal Peralatan Kantor'),
  a('5.3.2.02', 'Belanja Modal Mesin dan Alat Berat'),
  a('5.3.3', 'Belanja Modal Kendaraan'),
  a('5.3.3.01', 'Belanja Modal Kendaraan'),
  a('5.3.4', 'Belanja Modal Gedung, Bangunan dan Taman'),
  a('5.3.4.01', 'Belanja Modal Gedung, Bangunan dan Taman - Upah Tenaga Kerja'),
  a('5.3.4.02', 'Belanja Modal Gedung, Bangunan dan Taman - Bahan Baku'),
  a('5.3.4.03', 'Belanja Modal Gedung, Bangunan dan Taman - Sewa Peralatan'),
  a('5.3.5', 'Belanja Modal Jalan/Prasarana Jalan'),
  a('5.3.5.01', 'Belanja Modal Jalan/Prasarana Jalan - Upah Tenaga Kerja'),
  a('5.3.5.02', 'Belanja Modal Jalan/Prasarana Jalan - Bahan Baku'),
  a('5.3.5.03', 'Belanja Modal Jalan/Prasarana Jalan - Sewa Peralatan'),
  a('5.3.6', 'Belanja Modal Jembatan'),
  a('5.3.6.01', 'Belanja Modal Jembatan - Upah Tenaga Kerja'),
  a('5.3.6.02', 'Belanja Modal Jembatan - Bahan Baku'),
  a('5.3.7', 'Belanja Modal Irigasi/Embung/Drainase'),
  a('5.3.7.01', 'Belanja Modal Irigasi/Embung/Drainase - Upah Tenaga Kerja'),
  a('5.3.7.02', 'Belanja Modal Irigasi/Embung/Drainase - Bahan Baku'),
  a('5.3.9', 'Belanja Modal Lainnya'),
  a('5.3.9.01', 'Belanja Modal Lainnya'),
  a('5.4', 'Belanja Tidak Terduga'),
  a('5.4.1', 'Belanja Tidak Terduga'),
  a('5.4.1.01', 'Belanja Tidak Terduga'),

  a('6', 'PEMBIAYAAN'),
  a('6.1', 'Penerimaan Pembiayaan'),
  a('6.1.1', 'Sisa Lebih Perhitungan Anggaran (SiLPA) Tahun Sebelumnya'),
  a('6.1.1.01', 'SiLPA Tahun Sebelumnya'),
  a('6.1.2', 'Pencairan Dana Cadangan'),
  a('6.1.2.01', 'Pencairan Dana Cadangan'),
  a('6.1.3', 'Hasil Penjualan Kekayaan Desa yang Dipisahkan'),
  a('6.1.3.01', 'Hasil Penjualan Kekayaan Desa yang Dipisahkan'),
  a('6.1.9', 'Penerimaan Pembiayaan Lainnya'),
  a('6.1.9.01', 'Penerimaan Pembiayaan Lainnya'),
  a('6.2', 'Pengeluaran Pembiayaan'),
  a('6.2.1', 'Pembentukan Dana Cadangan'),
  a('6.2.1.01', 'Pembentukan Dana Cadangan'),
  a('6.2.2', 'Penyertaan Modal Desa'),
  a('6.2.2.01', 'Penyertaan Modal Desa'),
  a('6.2.9', 'Pengeluaran Pembiayaan Lainnya'),
  a('6.2.9.01', 'Pengeluaran Pembiayaan Lainnya'),
];

const k = (kode: string, nama: string): RefKegiatan => {
  const n = kode.split('.').length;
  return { id: kode, kode, nama, level: n === 1 ? 'BIDANG' : n === 2 ? 'SUBBIDANG' : 'KEGIATAN' };
};

export const REF_KEGIATAN: RefKegiatan[] = [
  k('1', 'Bidang Penyelenggaraan Pemerintahan Desa'),
  k('1.1', 'Penyelenggaraan Belanja Siltap, Tunjangan dan Operasional Pemerintahan Desa'),
  k('1.1.01', 'Penyediaan Penghasilan Tetap dan Tunjangan Kepala Desa'),
  k('1.1.02', 'Penyediaan Penghasilan Tetap dan Tunjangan Perangkat Desa'),
  k('1.1.03', 'Penyediaan Jaminan Sosial bagi Kepala Desa dan Perangkat Desa'),
  k('1.1.04', 'Penyediaan Operasional Pemerintah Desa'),
  k('1.1.05', 'Penyediaan Tunjangan BPD'),
  k('1.1.06', 'Penyediaan Operasional BPD'),
  k('1.1.07', 'Penyediaan Insentif/Operasional RT/RW'),
  k('1.2', 'Sarana dan Prasarana Pemerintahan Desa'),
  k('1.2.01', 'Penyediaan Sarana (Aset Tetap) Perkantoran/Pemerintahan'),
  k('1.2.02', 'Pemeliharaan Gedung/Prasarana Kantor Desa'),
  k('1.2.03', 'Pembangunan/Rehabilitasi/Peningkatan Gedung/Prasarana Kantor Desa'),
  k('1.3', 'Administrasi Kependudukan, Pencatatan Sipil, Statistik dan Kearsipan'),
  k('1.3.01', 'Pelayanan Administrasi Umum dan Kependudukan'),
  k('1.3.02', 'Penyusunan/Pendataan/Pemutakhiran Profil Desa'),
  k('1.4', 'Tata Praja Pemerintahan, Perencanaan, Keuangan dan Pelaporan'),
  k('1.4.01', 'Penyelenggaraan Musyawarah Perencanaan Desa/Pembahasan APBDes'),
  k('1.4.02', 'Penyelenggaraan Musyawarah Desa Lainnya'),
  k('1.4.03', 'Penyusunan Dokumen Perencanaan Desa (RPJMDes/RKPDes)'),
  k('1.4.04', 'Penyusunan Dokumen Keuangan Desa (APBDes, APBDes Perubahan, LPJ)'),
  k('1.4.05', 'Pengelolaan/Administrasi/Inventarisasi Aset Desa'),
  k('1.4.06', 'Penyusunan Kebijakan Desa (Perdes/Perkades)'),
  k('1.4.07', 'Penyusunan Laporan Kepala Desa dan Informasi kepada Masyarakat'),
  k('2', 'Bidang Pelaksanaan Pembangunan Desa'),
  k('2.1', 'Pendidikan'),
  k('2.1.01', 'Penyelenggaraan PAUD/TK/TPA/TPQ Milik Desa'),
  k('2.1.02', 'Dukungan Penyelenggaraan PAUD'),
  k('2.2', 'Kesehatan'),
  k('2.2.01', 'Penyelenggaraan Pos Kesehatan Desa/Polindes Milik Desa'),
  k('2.2.02', 'Penyelenggaraan Posyandu (PMT, Kelas Ibu Hamil, Lansia, Insentif Kader)'),
  k('2.2.03', 'Penyuluhan dan Pelatihan Bidang Kesehatan'),
  k('2.3', 'Pekerjaan Umum dan Penataan Ruang'),
  k('2.3.01', 'Pemeliharaan Jalan Desa'),
  k('2.3.02', 'Pemeliharaan Jalan Lingkungan Permukiman/Gang'),
  k('2.3.10', 'Pembangunan/Rehabilitasi/Peningkatan/Pengerasan Jalan Desa'),
  k('2.3.11', 'Pembangunan/Rehabilitasi/Peningkatan Jalan Lingkungan Permukiman/Gang'),
  k('2.3.13', 'Pembangunan/Rehabilitasi/Peningkatan Jembatan Milik Desa'),
  k('2.4', 'Kawasan Permukiman'),
  k('2.4.01', 'Rehabilitasi/Peningkatan/Pembangunan Rumah Tidak Layak Huni Keluarga Miskin'),
  k('2.4.02', 'Pemeliharaan Sumur Resapan Milik Desa'),
  k('2.5', 'Lingkungan Hidup'),
  k('2.5.01', 'Pengelolaan Lingkungan Hidup Desa'),
  k('3', 'Bidang Pembinaan Kemasyarakatan'),
  k('3.1', 'Ketenteraman, Ketertiban Umum dan Pelindungan Masyarakat'),
  k('3.1.01', 'Pengadaan/Penyelenggaraan Pos Keamanan Desa'),
  k('3.2', 'Kebudayaan dan Keagamaan'),
  k('3.2.01', 'Pembinaan Grup Kesenian dan Kebudayaan Tingkat Desa'),
  k('3.2.03', 'Penyelenggaraan Festival Kesenian, Adat dan Keagamaan'),
  k('3.3', 'Kepemudaan dan Olah Raga'),
  k('3.3.01', 'Pengiriman Kontingen Kepemudaan dan Olahraga'),
  k('3.4', 'Kelembagaan Masyarakat'),
  k('3.4.01', 'Pembinaan Lembaga Adat'),
  k('3.4.02', 'Pembinaan LKMD/LPM/LPMD'),
  k('3.4.03', 'Pembinaan PKK'),
  k('4', 'Bidang Pemberdayaan Masyarakat Desa'),
  k('4.2', 'Pertanian dan Peternakan'),
  k('4.2.01', 'Peningkatan Produksi Tanaman Pangan'),
  k('4.3', 'Peningkatan Kapasitas Aparatur Desa'),
  k('4.3.01', 'Peningkatan Kapasitas Kepala Desa'),
  k('4.3.02', 'Peningkatan Kapasitas Perangkat Desa'),
  k('4.3.03', 'Peningkatan Kapasitas BPD'),
  k('4.4', 'Pemberdayaan Perempuan, Perlindungan Anak dan Keluarga'),
  k('4.4.01', 'Pelatihan/Penyuluhan Pemberdayaan Perempuan'),
  k('4.7', 'Perdagangan dan Perindustrian'),
  k('4.7.01', 'Pelatihan dan Pengembangan Usaha Ekonomi Masyarakat'),
  k('5', 'Bidang Penanggulangan Bencana, Keadaan Darurat dan Mendesak Desa'),
  k('5.1', 'Penanggulangan Bencana'),
  k('5.1.00', 'Penanggulangan Bencana'),
  k('5.2', 'Keadaan Darurat'),
  k('5.2.00', 'Keadaan Darurat'),
  k('5.3', 'Keadaan Mendesak'),
  k('5.3.00', 'Keadaan Mendesak (BLT Dana Desa)'),
];

export const REF_SUMBER_DANA: RefSumberDana[] = [
  { id: 'DDS', kode: 'DDS', nama: 'Dana Desa', kdRekPendapatan: '4.2.1.01' },
  { id: 'ADD', kode: 'ADD', nama: 'Alokasi Dana Desa', kdRekPendapatan: '4.2.3.01' },
  { id: 'PBH', kode: 'PBH', nama: 'Bagi Hasil Pajak dan Retribusi', kdRekPendapatan: '4.2.2.01' },
  { id: 'PBP', kode: 'PBP', nama: 'Bantuan Keuangan Provinsi', kdRekPendapatan: '4.2.4.01' },
  { id: 'PBK', kode: 'PBK', nama: 'Bantuan Keuangan Kabupaten/Kota', kdRekPendapatan: '4.2.5.01' },
  { id: 'PAD', kode: 'PAD', nama: 'Pendapatan Asli Desa' },
  { id: 'SWD', kode: 'SWD', nama: 'Swadaya Masyarakat', kdRekPendapatan: '4.1.3.01' },
  { id: 'DLL', kode: 'DLL', nama: 'Pendapatan Lain-lain' },
  { id: 'PBY', kode: 'PBY', nama: 'Penerimaan Pembiayaan' },
];

export const PAJAK_LABEL: Record<JenisPajak, string> = {
  PPN: 'PPN',
  PPH21: 'PPh Pasal 21',
  PPH22: 'PPh Pasal 22',
  PPH23: 'PPh Pasal 23',
  PPH4_2: 'PPh Final Pasal 4 ayat (2)',
  PAJAK_DAERAH: 'Pajak Daerah',
};

/** Akun non-anggaran (neraca dan perhitungan fihak ketiga) untuk jurnal. */
export const AKUN_NERACA: Record<string, string> = {
  '1.1.1.01': 'Kas di Bank',
  '1.1.1.02': 'Kas Tunai',
  '1.1.3.01': 'Uang Muka/Panjar Kegiatan',
  '1.1.4.01': 'Persediaan Swadaya Non-kas',
  '3.1.1.01': 'Ekuitas Saldo Awal',
  '3.1.2.01': 'Surplus/Defisit Tahun Berjalan',
  '7.1.1.01': 'Utang PPN',
  '7.1.1.02': 'Utang PPh Pasal 21',
  '7.1.1.03': 'Utang PPh Pasal 22',
  '7.1.1.04': 'Utang PPh Pasal 23',
  '7.1.1.05': 'Utang PPh Final Pasal 4(2)',
  '7.1.1.06': 'Utang Pajak Daerah',
};

export const AKUN_PAJAK: Record<JenisPajak, string> = {
  PPN: '7.1.1.01',
  PPH21: '7.1.1.02',
  PPH22: '7.1.1.03',
  PPH23: '7.1.1.04',
  PPH4_2: '7.1.1.05',
  PAJAK_DAERAH: '7.1.1.06',
};

export const AKUN_KAS = { BANK: '1.1.1.01', TUNAI: '1.1.1.02' } as const;
export const AKUN_PANJAR = '1.1.3.01';
/** Penampung swadaya non-kas (barang/tenaga) yang sudah diterima tetapi belum dibelanjakan. */
export const AKUN_SWADAYA = '1.1.4.01';
/** Rekening pendapatan swadaya yang boleh dicatat non-kas. */
export const REK_SWADAYA = '4.1.3';
export const KD_SILPA = '6.1.1.01';
/** Rekening pendapatan Dana Desa (penerimaannya wajib diberi tahap penyaluran). */
export const REK_DANA_DESA = '4.2.1';
/** Pendapatan Alokasi Dana Desa (PMK 82/2026 Pasal 20: semua jalur dicatat di sini). */
export const REK_ADD = '4.2.3';
/** Penghasilan Tetap kepala desa dan perangkat desa (termasuk sekretaris desa), PMK 82/2026 Pasal 1 angka 20. */
export const REK_SILTAP = ['5.1.1.01', '5.1.2.01'];
/** Tahun anggaran pertama yang memakai PMK 82/2026 (Pasal 22). */
export const TA_PMK_82 = 2027;
/** Kode sumber dana Dana Desa. */
export const SD_DANA_DESA = 'DDS';
export const AKUN_SURPLUS = '3.1.2.01';

/** Operasional BPD: ikut batas 30% belanja (PP 16/2026 Pasal 121 ayat 1 huruf b). */
export const KEG_OPERASIONAL_BPD = '1.1.06';

/** Kegiatan yang wajib dianggarkan sebelum posting (dapat diubah di Konfigurasi). */
export const KEGIATAN_WAJIB_DEFAULT = ['1.1.01', '1.1.02', '1.1.05'];

/** PP 16/2026 berlaku dan mencabut PP 43/2014 pada tanggal ini (Pasal 187–188). */
export const TGL_PP_16_2026 = '2026-03-27';
const PP_16_2026 = 'Peraturan Pemerintah Nomor 16 Tahun 2026 tentang Peraturan Pelaksanaan Undang-Undang Nomor 6 Tahun 2014 tentang Desa';

/** Daftar "Mengingat" bawaan untuk Perdes/Perkades yang ditetapkan sebelum PP 16/2026 berlaku. */
export const DASAR_HUKUM_PERDES_LAMA = [
  'Undang-Undang Nomor 6 Tahun 2014 tentang Desa sebagaimana telah diubah terakhir dengan Undang-Undang Nomor 3 Tahun 2024',
  'Peraturan Pemerintah Nomor 43 Tahun 2014 tentang Peraturan Pelaksanaan Undang-Undang Nomor 6 Tahun 2014 tentang Desa sebagaimana telah diubah terakhir dengan Peraturan Pemerintah Nomor 11 Tahun 2019',
  'Peraturan Pemerintah Nomor 60 Tahun 2014 tentang Dana Desa yang Bersumber dari Anggaran Pendapatan dan Belanja Negara sebagaimana telah diubah terakhir dengan Peraturan Pemerintah Nomor 8 Tahun 2016',
  'Peraturan Menteri Dalam Negeri Nomor 111 Tahun 2014 tentang Pedoman Teknis Peraturan di Desa',
  'Peraturan Menteri Dalam Negeri Nomor 20 Tahun 2018 tentang Pengelolaan Keuangan Desa',
  'Peraturan Bupati/Wali Kota tentang Pengelolaan Keuangan Desa (sesuaikan nomor dan tahun)',
];

/** Daftar "Mengingat" bawaan sejak PP 16/2026 berlaku. */
export const DASAR_HUKUM_PERDES = DASAR_HUKUM_PERDES_LAMA.map((x) => (x.startsWith('Peraturan Pemerintah Nomor 43 Tahun 2014') ? PP_16_2026 : x));

/** Daftar dari kabupaten bila sudah disesuaikan. Salinan daftar bawaan lama yang tersimpan di konfigurasi dianggap belum disesuaikan. */
export function dasarHukumKhusus(daftar: string[] | undefined): string[] | null {
  if (!daftar?.length || daftar.join('\n') === DASAR_HUKUM_PERDES_LAMA.join('\n')) return null;
  return daftar;
}

/** Dasar hukum yang dicetak: daftar kabupaten, atau daftar bawaan menurut tanggal penetapan peraturan. */
export function dasarHukumPerdes(daftar: string[] | undefined, tgl: string): string[] {
  return dasarHukumKhusus(daftar) ?? (tgl < TGL_PP_16_2026 ? DASAR_HUKUM_PERDES_LAMA : DASAR_HUKUM_PERDES);
}
