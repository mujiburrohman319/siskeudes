// Aturan peran yang dipakai bersama oleh UI (context/App.tsx) dan server (functions → lib/rpc.ts).
import type { Role } from './types';

export type AksiSpp = 'buat' | 'verifikasi' | 'setujui' | 'cairkan' | 'spj';

/** Peran yang boleh menjalankan setiap tahap alur SPP. */
export const AKSI_SPP: Record<AksiSpp, Role[]> = {
  buat: ['OPERATOR_DESA', 'PKA', 'KAUR_KEU', 'MAHASISWA', 'ADMIN_KAB', 'SUPERADMIN', 'DOSEN'],
  verifikasi: ['SEKDES', 'OPERATOR_DESA', 'MAHASISWA', 'ADMIN_KAB', 'SUPERADMIN', 'DOSEN'],
  setujui: ['KADES', 'OPERATOR_DESA', 'MAHASISWA', 'ADMIN_KAB', 'SUPERADMIN', 'DOSEN'],
  cairkan: ['KAUR_KEU', 'OPERATOR_DESA', 'MAHASISWA', 'ADMIN_KAB', 'SUPERADMIN', 'DOSEN'],
  spj: ['PKA', 'KAUR_KEU', 'OPERATOR_DESA', 'MAHASISWA', 'ADMIN_KAB', 'SUPERADMIN', 'DOSEN'],
};

/** Peran tingkat kabupaten yang boleh menulis data desa mana pun di pemdanya. */
export const ROLE_ADMIN: Role[] = ['SUPERADMIN', 'ADMIN_KAB', 'DOSEN'];
/** Peran pemeriksa yang boleh mencatat dan menutup temuan pengawasan (KECAMATAN: hanya desa di kecamatannya). */
export const ROLE_PENGAWAS: Role[] = ['SUPERADMIN', 'ADMIN_KAB', 'APIP', 'KECAMATAN'];
/** Peran desa yang boleh menulis data desanya sendiri (sama dengan desaRoles() di firestore.rules). */
export const ROLE_TULIS_DESA: Role[] = ['OPERATOR_DESA', 'KADES', 'SEKDES', 'KAUR_KEU', 'PKA', 'MAHASISWA'];
