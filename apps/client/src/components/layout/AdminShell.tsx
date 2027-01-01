import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import {
  BookOpen,
  BookText,
  CalendarClock,
  FolderTree,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/app/AuthProvider';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'flex items-center gap-2 rounded-[var(--radius-control)] px-3 py-2 text-sm font-medium transition-colors',
    isActive ? 'bg-brand-soft text-brand' : 'text-ink-secondary hover:bg-hover hover:text-ink',
  );

const groups = [
  {
    label: 'Ringkasan',
    items: [{ to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true }],
  },
  {
    label: 'Anggota',
    items: [{ to: '/admin/anggota', label: 'Anggota', icon: Users }],
  },
  {
    label: 'Koleksi',
    items: [
      { to: '/admin/buku', label: 'Buku', icon: BookText },
      { to: '/admin/kategori', label: 'Kategori', icon: FolderTree },
    ],
  },
  {
    label: 'Transaksi',
    items: [
      { to: '/admin/transaksi', label: 'Hari ini', icon: CalendarClock, end: true },
      { to: '/admin/transaksi/riwayat', label: 'Riwayat', icon: History },
    ],
  },
];

export function AdminShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  const sidebar = (
    <div className="flex h-full flex-col gap-6 p-4">
      <Link to="/admin" className="flex items-center gap-2 px-2 text-ink">
        <span className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] bg-brand text-white">
          <BookOpen className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="text-sm font-semibold leading-tight">
          Perpustakaan
          <br />
          Kampus
        </span>
      </Link>

      <nav className="flex flex-1 flex-col gap-5" aria-label="Navigasi admin">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="mb-1.5 px-3 text-xs font-semibold uppercase tracking-wide text-ink-muted">
              {group.label}
            </p>
            <div className="flex flex-col gap-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={'end' in item ? item.end : false}
                  className={navLinkClass}
                  onClick={() => setMenuOpen(false)}
                >
                  <item.icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-line pt-4">
        <p className="px-3 text-sm font-medium text-ink">{user?.fullName}</p>
        <p className="px-3 text-xs text-ink-secondary">{user?.email}</p>
        <Button variant="ghost" size="sm" className="mt-2 w-full justify-start" onClick={handleLogout}>
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Keluar
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-line bg-panel lg:block">
        {sidebar}
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-panel px-4 lg:hidden">
          <Link to="/admin" className="flex items-center gap-2 text-sm font-semibold text-ink">
            <BookOpen className="h-5 w-5 text-brand" aria-hidden="true" />
            Admin Perpustakaan
          </Link>
          <button
            type="button"
            className="rounded-[var(--radius-control)] p-2 text-ink hover:bg-hover"
            aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </header>

        {menuOpen ? (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-[var(--overlay)]" onClick={() => setMenuOpen(false)} aria-hidden="true" />
            <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] overflow-y-auto border-r border-line bg-panel">
              {sidebar}
            </aside>
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
