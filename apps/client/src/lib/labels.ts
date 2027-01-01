export type UserRole = 'MAHASISWA' | 'DOSEN' | 'ADMIN';
export type AccountStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'DISABLED';
export type LoanStatus = 'BORROWED' | 'OVERDUE' | 'RETURNED';
export type CopyStatus = 'AVAILABLE' | 'BORROWED' | 'REPAIR' | 'LOST' | 'ARCHIVED';
export type ReturnCondition =
  | 'GOOD'
  | 'LIGHT_1'
  | 'LIGHT_2'
  | 'LIGHT_3'
  | 'MODERATE_1'
  | 'MODERATE_2'
  | 'SEVERE'
  | 'LOST';
export type LostResolution = 'FINE' | 'REPLACEMENT';
export type DispensationStatus = 'APPROVED' | 'REJECTED';
export type Availability = 'AVAILABLE' | 'UNAVAILABLE';
export type AvailabilityFilter = 'AVAILABLE' | 'UNAVAILABLE' | 'ALL';
export type DashboardRange = '1w' | '1m' | '6m' | '1y';
export type VisitorsRange = '1w' | '1m';

export const ROLE_LABELS: Record<UserRole, string> = {
  MAHASISWA: 'Mahasiswa',
  DOSEN: 'Dosen',
  ADMIN: 'Admin',
};

export const ACCOUNT_STATUS_LABELS: Record<AccountStatus, string> = {
  PENDING: 'Menunggu verifikasi',
  ACTIVE: 'Aktif',
  SUSPENDED: 'Ditangguhkan',
  DISABLED: 'Dinonaktifkan',
};

export const LOAN_STATUS_LABELS: Record<LoanStatus, string> = {
  BORROWED: 'Dipinjam',
  OVERDUE: 'Terlambat',
  RETURNED: 'Dikembalikan',
};

export const COPY_STATUS_LABELS: Record<CopyStatus, string> = {
  AVAILABLE: 'Tersedia',
  BORROWED: 'Dipinjam',
  REPAIR: 'Perbaikan',
  LOST: 'Hilang',
  ARCHIVED: 'Diarsipkan',
};

export const CONDITION_LABELS: Record<ReturnCondition, string> = {
  GOOD: 'Baik',
  LIGHT_1: 'Rusak ringan 1',
  LIGHT_2: 'Rusak ringan 2',
  LIGHT_3: 'Rusak ringan 3',
  MODERATE_1: 'Rusak sedang 1',
  MODERATE_2: 'Rusak sedang 2',
  SEVERE: 'Rusak berat',
  LOST: 'Hilang',
};

export const CONDITION_RATES: Record<ReturnCondition, string> = {
  GOOD: '0',
  LIGHT_1: '0',
  LIGHT_2: '0',
  LIGHT_3: '0.05',
  MODERATE_1: '0.10',
  MODERATE_2: '0.20',
  SEVERE: '0.50',
  LOST: '0.60',
};

export const LOST_RESOLUTION_LABELS: Record<LostResolution, string> = {
  FINE: 'Denda 60%',
  REPLACEMENT: 'Ganti buku',
};

export const DISPENSATION_STATUS_LABELS: Record<DispensationStatus, string> = {
  APPROVED: 'Disetujui',
  REJECTED: 'Ditolak',
};

export const AVAILABILITY_LABELS: Record<Availability, string> = {
  AVAILABLE: 'Tersedia',
  UNAVAILABLE: 'Tidak tersedia',
};

export const AVAILABILITY_FILTER_LABELS: Record<AvailabilityFilter, string> = {
  ALL: 'Semua',
  AVAILABLE: 'Tersedia',
  UNAVAILABLE: 'Tidak tersedia',
};

export const DASHBOARD_RANGE_LABELS: Record<DashboardRange, string> = {
  '1w': '1 minggu',
  '1m': '1 bulan',
  '6m': '6 bulan',
  '1y': '1 tahun',
};

export const VISITORS_RANGE_LABELS: Record<VisitorsRange, string> = {
  '1w': '1 minggu',
  '1m': '1 bulan',
};

export const MEMBER_STATUS_TRANSITIONS: Record<AccountStatus, AccountStatus[]> = {
  PENDING: ['ACTIVE', 'DISABLED'],
  ACTIVE: ['SUSPENDED', 'DISABLED'],
  SUSPENDED: ['ACTIVE', 'DISABLED'],
  DISABLED: ['ACTIVE'],
};

export const COPY_STATUS_TRANSITIONS: Record<CopyStatus, CopyStatus[]> = {
  AVAILABLE: ['REPAIR', 'LOST', 'ARCHIVED'],
  REPAIR: ['AVAILABLE', 'LOST', 'ARCHIVED'],
  BORROWED: [],
  LOST: ['ARCHIVED'],
  ARCHIVED: [],
};

export const CONDITION_DEFAULT_COPY_STATUS: Record<ReturnCondition, CopyStatus> = {
  GOOD: 'AVAILABLE',
  LIGHT_1: 'AVAILABLE',
  LIGHT_2: 'AVAILABLE',
  LIGHT_3: 'REPAIR',
  MODERATE_1: 'REPAIR',
  MODERATE_2: 'REPAIR',
  SEVERE: 'REPAIR',
  LOST: 'LOST',
};
