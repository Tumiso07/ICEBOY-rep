import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { LayoutDashboard, Shirt, ClipboardList, Settings, MessageSquare, LogOut, Store, Menu, X, Tags, Images } from 'lucide-react';
import { Logo } from '../components/ui';
import { useAuth } from '../context/AuthContext';

const LINKS = [
  { to: '/admin', label: 'Overview', Icon: LayoutDashboard, end: true },
  { to: '/admin/products', label: 'Products', Icon: Shirt },
  { to: '/admin/categories', label: 'Categories', Icon: Tags },
  { to: '/admin/gallery', label: 'Gallery', Icon: Images },
  { to: '/admin/orders', label: 'Orders', Icon: ClipboardList },
  { to: '/admin/messages', label: 'Messages', Icon: MessageSquare },
  { to: '/admin/settings', label: 'Store settings', Icon: Settings },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const Nav = (
    <nav className="flex flex-1 flex-col gap-1 p-4">
      {LINKS.map(({ to, label, Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-ink text-white' : 'text-ink/70 hover:bg-frost hover:text-ink'}`}>
          <Icon className="h-4 w-4" /> {label}
        </NavLink>
      ))}
      <div className="mt-auto space-y-1 border-t border-line pt-4">
        <Link to="/" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-ink/70 hover:bg-frost hover:text-navy"><Store className="h-4 w-4" /> View store</Link>
        <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-ink/70 hover:bg-frost hover:text-navy"><LogOut className="h-4 w-4" /> Log out</button>
        <p className="truncate px-3 pt-2 text-xs text-muted">{user?.email}</p>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen bg-frost">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-white lg:flex">
        <div className="border-b border-line px-6 py-5"><Logo className="h-10" /><p className="mt-2 text-[10px] uppercase tracking-widest2 text-muted">Admin</p></div>
        {Nav}
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-white px-4 py-3 lg:hidden">
        <button onClick={() => setOpen(true)} className="rounded-full p-2 hover:bg-frost" aria-label="Open admin menu"><Menu className="h-5 w-5" /></button>
        <Logo className="h-8" />
        <span className="w-9" />
      </header>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-64 flex-col bg-white">
            <div className="flex items-center justify-between border-b border-line px-5 py-4"><Logo className="h-9" /><button onClick={() => setOpen(false)} aria-label="Close"><X className="h-5 w-5" /></button></div>
            {Nav}
          </aside>
        </div>
      )}

      <main className="lg:pl-60">
        <div key={pathname} className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

export function AdminHeader({ title, subtitle, children }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="h-page">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
