import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { Logo } from './ui';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';

export const NAV_LINKS = [
  { to: '/shop', label: 'Shop' },
  { to: '/men', label: 'Men' },
  { to: '/women', label: 'Women' },
  { to: '/gallery', label: 'Gallery' },
];

const ICON = 'h-[18px] w-[18px]';

export default function Navbar() {
  const { count, setDrawerOpen } = useCart();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState('');
  const location = useLocation();
  const navigate = useNavigate();
  const searchRef = useRef(null);
  const { home } = useSettings();

  // On the home page with an uploaded hero photo, the header floats transparently over the photo.
  const overlay = location.pathname === '/' && !!home?.heroImage;
  const [pastHero, setPastHero] = useState(false);

  useEffect(() => {
    if (!overlay) return undefined;
    const onScroll = () => setPastHero(window.scrollY > window.innerHeight - 90);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [overlay]);

  // light = white text directly on the photo; otherwise dark text.
  const light = overlay && !pastHero && !searchOpen;

  useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  const submitSearch = (e) => {
    e.preventDefault();
    if (!q.trim()) return;
    navigate(`/shop?search=${encodeURIComponent(q.trim())}`);
    setQ('');
  };

  const linkCls = ({ isActive }) =>
    `text-[12px] uppercase tracking-luxe transition-colors duration-300 ${
      light
        ? `[text-shadow:0_1px_8px_rgba(0,0,0,0.45)] ${isActive ? 'text-white underline underline-offset-[10px] decoration-1' : 'text-white/80 hover:text-white'}`
        : isActive
          ? 'text-ink underline underline-offset-[10px] decoration-1'
          : 'text-ink/60 hover:text-ink'
    }`;
  const iconBtn = `grid h-10 w-10 place-items-center transition-colors duration-300 ${light ? 'text-white hover:text-white/70 drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)]' : 'text-ink hover:text-navy'}`;

  const headerCls = overlay
    ? `fixed inset-x-0 top-0 z-40 transition-[background-color,border-color,backdrop-filter] duration-300 ${
        light ? 'border-b border-transparent bg-transparent' : 'border-b border-white/40 bg-white/55 backdrop-blur-md'
      }`
    : 'sticky top-0 z-40 border-b border-line bg-white';

  return (
    <>
      <header className={headerCls}>
        <div className="container-x flex h-16 items-center justify-between gap-6 lg:h-20">
          <Link to="/" className="shrink-0" aria-label="ICE BOY home">
            <Logo className={`h-8 lg:h-10 transition-[filter] duration-300 ${light ? 'drop-shadow-[0_0_10px_rgba(255,255,255,0.55)]' : ''}`} />
          </Link>

          <nav className="hidden items-center gap-10 md:flex" aria-label="Main">
            {NAV_LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={linkCls}>
                {l.label}
              </NavLink>
            ))}
          </nav>

          <div className="-mr-2 flex items-center">
            <button onClick={() => setSearchOpen((s) => !s)} className={iconBtn} aria-label="Search" aria-expanded={searchOpen}>
              <Search className={ICON} strokeWidth={1.5} />
            </button>
            <Link to={user ? '/account' : '/login'} className={`${iconBtn} hidden sm:grid`} aria-label={user ? 'My account' : 'Log in'}>
              <User className={ICON} strokeWidth={1.5} />
            </Link>
            <button onClick={() => setDrawerOpen(true)} className={`${iconBtn} relative`} aria-label={`Shopping bag, ${count} items`}>
              <ShoppingBag className={ICON} strokeWidth={1.5} />
              {count > 0 && <span className="absolute right-0.5 top-1 grid h-4 min-w-[16px] place-items-center rounded-full bg-navy px-1 text-[9px] font-medium text-white">{count}</span>}
            </button>
            <button onClick={() => setMobileOpen(true)} className={`${iconBtn} md:hidden`} aria-label="Open menu">
              <Menu className={ICON} strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="border-t border-line bg-white">
            <form onSubmit={submitSearch} className="container-x flex items-center gap-4 py-5">
              <Search className="h-4 w-4 text-muted" strokeWidth={1.5} />
              <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search ICE BOY" className="flex-1 bg-transparent py-1 text-base outline-none placeholder:text-muted" aria-label="Search products" />
              <button type="button" onClick={() => setSearchOpen(false)} className="text-muted hover:text-ink" aria-label="Close search">
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Mobile menu – full screen, same sections */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-white md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="container-x flex h-16 items-center justify-between border-b border-line">
            <Logo className="h-8" />
            <button onClick={() => setMobileOpen(false)} className="-mr-2 grid h-10 w-10 place-items-center" aria-label="Close menu">
              <X className="h-5 w-5" strokeWidth={1.5} />
            </button>
          </div>
          <nav className="container-x flex-1 py-8" aria-label="Mobile">
            {NAV_LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `block border-b border-line py-5 font-display text-lg uppercase tracking-luxe ${isActive ? 'text-ink' : 'text-ink/60'}`}>
                {l.label}
              </NavLink>
            ))}
            <Link to={user ? '/account' : '/login'} className="mt-8 flex items-center gap-3 text-sm text-ink/70">
              <User className="h-4 w-4" strokeWidth={1.5} /> {user ? 'My account' : 'Sign in'}
            </Link>
          </nav>
        </div>
      )}
    </>
  );
}
