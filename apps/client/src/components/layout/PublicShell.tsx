import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { BookOpen, LogOut, Menu, UserRound, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/app/AuthProvider';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { useAnalyticsVisit } from '@/hooks/useAnalyticsVisit';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'rounded-[var(--radius-control)] px-3 py-2 text-sm font-medium transition-colors',
    isActive ? 'bg-brand-soft text-brand' : 'text-ink-secondary hover:bg-hover hover:text-ink',
  );

export function PublicShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  useAnalyticsVisit();

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="sticky top-0 z-30 border-b border-line bg-panel/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 text-ink">
            <span className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-brand text-white">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-base font-semibold tracking-tight">Perpustakaan Kampus</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Navigasi utama">
            <NavLink to="/" end className={navLinkClass}>
              Beranda
            </NavLink>
            <NavLink to="/katalog" className={navLinkClass}>
              Katalog
            </NavLink>
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <>
                <Link
                  to={user.role === 'ADMIN' ? '/admin' : '/akun/profil'}
                  className="rounded-[var(--radius-control)] px-3 py-2 text-sm font-medium text-ink hover:bg-hover"
                >
                  {user.fullName}
                </Link>
                <Button variant="ghost" size="sm" onClick={handleLogout}>
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Keluar
                </Button>
              </>
            ) : (
              <>
                <Link
                  to="/masuk"
                  className="rounded-[var(--radius-control)] px-3 py-2 text-sm font-medium text-ink hover:bg-hover"
                >
                  Masuk
                </Link>
                <Link
                  to="/daftar"
                  className="rounded-[var(--radius-control)] bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover"
                >
                  Daftar
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="rounded-[var(--radius-control)] p-2 text-ink hover:bg-hover md:hidden"
            aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>

        {menuOpen ? (
          <nav className="border-t border-line bg-panel px-4 py-3 md:hidden" aria-label="Navigasi mobile">
            <div className="flex flex-col gap-1">
              <NavLink to="/" end className={navLinkClass} onClick={() => setMenuOpen(false)}>
                Beranda
              </NavLink>
              <NavLink to="/katalog" className={navLinkClass} onClick={() => setMenuOpen(false)}>
                Katalog
              </NavLink>
              {user ? (
                <>
                  <Link
                    to={user.role === 'ADMIN' ? '/admin' : '/akun/profil'}
                    className="rounded-[var(--radius-control)] px-3 py-2 text-sm font-medium text-ink hover:bg-hover"
                    onClick={() => setMenuOpen(false)}
                  >
                    <UserRound className="mr-2 inline h-4 w-4" aria-hidden="true" />
                    {user.fullName}
                  </Link>
                  <button
                    type="button"
                    className="rounded-[var(--radius-control)] px-3 py-2 text-left text-sm font-medium text-ink hover:bg-hover"
                    onClick={() => {
                      setMenuOpen(false);
                      void handleLogout();
                    }}
                  >
                    Keluar
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/masuk"
                    className="rounded-[var(--radius-control)] px-3 py-2 text-sm font-medium text-ink hover:bg-hover"
                    onClick={() => setMenuOpen(false)}
                  >
                    Masuk
                  </Link>
                  <Link
                    to="/daftar"
                    className="rounded-[var(--radius-control)] bg-brand px-3 py-2 text-sm font-medium text-white hover:bg-brand-hover"
                    onClick={() => setMenuOpen(false)}
                  >
                    Daftar
                  </Link>
                </>
              )}
            </div>
          </nav>
        ) : null}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-line bg-panel">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-ink-secondary sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>Perpustakaan Kampus</p>
          <p>Katalog koleksi dan layanan anggota</p>
        </div>
      </footer>
    </div>
  );
}
