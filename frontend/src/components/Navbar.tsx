import { NavLink } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { Button } from './ui';

const link = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${isActive ? 'bg-brand-soft text-brand' : 'text-muted hover:text-ink'}`;

export function Navbar() {
  const { user, logout } = useAuth();
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <NavLink to="/" className="font-display text-2xl font-bold tracking-tight text-brand">Boxoffice</NavLink>
        <nav className="flex gap-1" aria-label="Main">
          <NavLink to="/" end className={link}>Events</NavLink>
          <NavLink to="/bookings" className={link}>My bookings</NavLink>
        </nav>
        <div className="ml-auto flex items-center gap-3">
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
