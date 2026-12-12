import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { applyColorSchemeMeta, readStoredScheme, resolveScheme, toggleColorScheme, type ThemeScheme } from '../lib/theme';
import { Button } from './ui';

const link = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${isActive ? 'bg-brand-soft text-brand' : 'text-muted hover:text-ink'}`;

export function Navbar() {
  const { user, logout } = useAuth();
  const [scheme, setScheme] = useState<ThemeScheme>(() => resolveScheme());

  useEffect(() => {
    const sync = () => {
      applyColorSchemeMeta(readStoredScheme());
      setScheme(resolveScheme());
    };
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    mq?.addEventListener('change', sync);
    window.addEventListener('storage', sync);
    return () => {
      mq?.removeEventListener('change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const handleToggleTheme = () => setScheme(toggleColorScheme());
  const nextLabel = scheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <NavLink to="/" className="font-display text-2xl font-bold tracking-tight text-brand">Boxoffice</NavLink>
        <nav className="flex gap-1" aria-label="Main">
          <NavLink to="/" end className={link}>Events</NavLink>
          <NavLink to="/bookings" className={link}>My bookings</NavLink>
          {user?.role === 'admin' && <NavLink to="/admin/dashboard" className={link}>Dashboard</NavLink>}
        </nav>
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label={nextLabel}
            title={nextLabel}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-card text-ink ring-1 ring-inset ring-line transition-colors hover:bg-brand-soft"
          >
            {scheme === 'dark' ? (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            )}
          </button>
          <span className="hidden text-sm text-muted sm:inline">
            {user?.name}
            {user?.role === 'admin' && <span className="ml-2 rounded-full bg-brand px-2 py-0.5 text-xs font-semibold text-white">Admin</span>}
          </span>
          <Button variant="secondary" onClick={logout}>Log out</Button>
        </div>
      </div>
    </header>
  );
}
