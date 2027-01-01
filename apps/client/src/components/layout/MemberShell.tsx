import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { BookOpen, LogOut, Menu, ShieldCheck, UserRound, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/app/AuthProvider';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'flex items-center gap-2 rounded-[var(--radius-control)] px-3 py-2 text-sm font-medium transition-colors',
    isActive ? 'bg-brand-soft text-brand' : 'text-ink-secondary hover:bg-hover hover:text-ink',
  );

export function MemberShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="sticky top-0 z-30 border-b border-line bg-panel">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 text-ink">
            <span className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-brand text-white">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-base font-semibold tracking-tight">Perpustakaan Kampus</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Navigasi akun">
            <NavLink to="/akun/profil" className={navLinkClass}>
              <UserRound className="h-4 w-4" aria-hidden="true" />
              Profil
            </NavLink>
            <NavLink to="/akun/keamanan" className={navLinkClass}>
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Keamanan
            </NavLink>
            <NavLink to="/akun/pinjaman" className={navLinkClass}>
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              Pinjaman
            </NavLink>
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <span className="text-sm text-ink-secondary">{user?.fullName}</span>
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Keluar
            </Button>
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
          <nav className="border-t border-line bg-panel px-4 py-3 md:hidden" aria-label="Navigasi akun mobile">
            <div className="flex flex-col gap-1">
              <NavLink to="/akun/profil" className={navLinkClass} onClick={() => setMenuOpen(false)}>
                Profil
              </NavLink>
              <NavLink to="/akun/keamanan" className={navLinkClass} onClick={() => setMenuOpen(false)}>
                Keamanan
              </NavLink>
              <NavLink to="/akun/pinjaman" className={navLinkClass} onClick={() => setMenuOpen(false)}>
                Pinjaman
              </NavLink>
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
            </div>
          </nav>
        ) : null}
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
