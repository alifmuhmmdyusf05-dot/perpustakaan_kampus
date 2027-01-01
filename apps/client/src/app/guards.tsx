import { Link, Navigate, Outlet, useLocation } from 'react-router';
import { Loader2 } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { Button } from '@/components/ui/Button';

export function FullPageLoader({ label = 'Memuat…' }: { label?: string }) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center gap-2 text-sm text-ink-secondary" role="status">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      {label}
    </div>
  );
}

export function homeForRole(role: string | undefined): string {
  return role === 'ADMIN' ? '/admin' : '/akun/profil';
}

export function safeRedirect(value: string | null): string | null {
  if (!value) return null;
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  return value;
}

export function RequireMember() {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <FullPageLoader />;
  if (!user) {
    const redirect = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/masuk?redirect=${redirect}`} replace />;
  }
  if (user.role === 'ADMIN') return <Navigate to="/admin" replace />;
  if (user.accountStatus !== 'ACTIVE') return <AccountNotActive status={user.accountStatus} />;
  return <Outlet />;
}

export function RequireAdmin() {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <FullPageLoader />;
  if (!user) {
    const redirect = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/masuk?redirect=${redirect}`} replace />;
  }
  if (user.accountStatus !== 'ACTIVE') return <AccountNotActive status={user.accountStatus} />;
  if (user.role !== 'ADMIN') return <ForbiddenPage />;
  return <Outlet />;
}

export function PublicOnly() {
  const { status, user } = useAuth();
  if (status === 'loading') return <FullPageLoader />;
  if (user) return <Navigate to={homeForRole(user.role)} replace />;
  return <Outlet />;
}

export function AccountNotActive({ status }: { status: string }) {
  const message =
    status === 'PENDING'
      ? 'Akun Anda belum aktif. Selesaikan verifikasi email terlebih dahulu.'
      : status === 'SUSPENDED'
        ? 'Akun Anda sedang ditangguhkan. Hubungi pengelola perpustakaan.'
        : 'Akun Anda dinonaktifkan. Hubungi pengelola perpustakaan.';
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl font-semibold text-ink">Akun belum dapat digunakan</h1>
      <p className="text-sm text-ink-secondary">{message}</p>
      <Button variant="secondary" onClick={() => window.location.assign('/')}>
        Kembali ke beranda
      </Button>
    </div>
  );
}

export function ForbiddenPage() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-danger">403</p>
      <h1 className="text-2xl font-semibold text-ink">Akses ditolak</h1>
      <p className="text-sm text-ink-secondary">
        Halaman ini hanya untuk admin perpustakaan. Akun Anda tidak memiliki izin.
      </p>
      <Link to="/" className="text-sm font-medium text-brand underline underline-offset-4">
        Kembali ke beranda
      </Link>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-ink-muted">404</p>
      <h1 className="text-2xl font-semibold text-ink">Halaman tidak ditemukan</h1>
      <p className="text-sm text-ink-secondary">Alamat yang Anda buka tidak tersedia.</p>
      <Link to="/" className="text-sm font-medium text-brand underline underline-offset-4">
        Kembali ke beranda
      </Link>
    </div>
  );
}
