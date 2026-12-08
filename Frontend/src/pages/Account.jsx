import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorMessage, fieldErrors } from '../lib/api';
import { money, date } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import OrderView from '../components/OrderView';
import { EmptyState, ErrorState, Field, PageLoader, StatusBadge } from '../components/ui';

export default function Account() {
  const { user, setUser, logout, isAdmin } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('orders');
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(null);
  const [profile, setProfile] = useState({ name: user.name, phone: user.phone || '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [pwErrors, setPwErrors] = useState({});
  const [saving, setSaving] = useState('');

  const load = () => {
    setError(null);
    api.get('/orders/mine').then((r) => setOrders(r.data.orders)).catch((e) => setError(errorMessage(e)));
  };
  useEffect(() => {
    load();
  }, []);

  const saveProfile = async (e) => {
    e.preventDefault();
    setSaving('profile');
    try {
      const r = await api.put('/auth/me', profile);
      setUser(r.data.user);
      toast('Profile updated');
    } catch (err) {
      toast(errorMessage(err), { type: 'error' });
    } finally {
      setSaving('');
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setSaving('pw');
    setPwErrors({});
    try {
      await api.put('/auth/me/password', pw);
      setPw({ currentPassword: '', newPassword: '' });
      toast('Password changed');
    } catch (err) {
      setPwErrors(fieldErrors(err));
      toast(errorMessage(err), { type: 'error' });
    } finally {
      setSaving('');
    }
  };

  const tabCls = (k) => `pb-3 text-[12px] uppercase tracking-luxe transition-colors ${tab === k ? 'border-b border-ink text-ink' : 'text-muted hover:text-ink'}`;

  return (
    <div className="container-x max-w-5xl pt-20 sm:pt-28">
      <div className="text-center">
        <h1 className="h-page">My account</h1>
        <p className="mt-4 text-[14px] text-muted">Welcome, {user.name.split(' ')[0]}.</p>
        <div className="mt-6 flex justify-center gap-6 text-[12px]">
          {isAdmin && <Link to="/admin" className="link">Admin dashboard</Link>}
          <Link to="/track-order" className="link">Track an order</Link>
          <button onClick={logout} className="link">Sign out</button>
        </div>
      </div>

      <div className="mt-16 flex justify-center gap-10 border-b border-line">
        <button onClick={() => setTab('orders')} className={tabCls('orders')}>Orders</button>
        <button onClick={() => setTab('profile')} className={tabCls('profile')}>Profile</button>
      </div>

      {tab === 'orders' && (
        <div className="mt-10">
          {error ? (
            <ErrorState message={error} onRetry={load} />
          ) : !orders ? (
            <PageLoader />
          ) : orders.length === 0 ? (
            <EmptyState title="No orders yet" text="Your orders will appear here.">
              <Link to="/shop" className="btn-dark">Discover the collection</Link>
            </EmptyState>
          ) : (
            <ul className="divide-y divide-line border-b border-line">
              {orders.map((o) => (
                <li key={o.id}>
                  <button onClick={() => setOpen(open === o.id ? null : o.id)} className="flex w-full flex-wrap items-center gap-x-8 gap-y-2 py-6 text-left text-[13px]" aria-expanded={open === o.id}>
                    <span>{o.orderNumber}</span>
                    <span className="text-muted">{date(o.createdAt)}</span>
                    <span className="flex gap-2"><StatusBadge status={o.status} /><StatusBadge status={o.paymentStatus} type="payment" /></span>
                    <span className="ml-auto">{money(o.total)}</span>
                    <span className="text-muted">{open === o.id ? '−' : '+'}</span>
                  </button>
                  {open === o.id && (
                    <div className="pb-10">
                      <OrderView order={o} />
                      {o.accessToken && o.status !== 'CANCELLED' && (
                        <Link to={`/order/confirmation/${o.accessToken}`} className="btn-primary mt-8">Complete payment</Link>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'profile' && (
        <div className="mx-auto mt-12 grid max-w-3xl gap-16 md:grid-cols-2">
          <form onSubmit={saveProfile} className="space-y-5">
            <h2 className="text-[12px] uppercase tracking-luxe">Details</h2>
            <Field label="Name"><input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} className="input" /></Field>
            <Field label="Email" hint="Contact us to change your email."><input value={user.email} disabled className="input bg-frost" /></Field>
            <Field label="Phone"><input value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} className="input" /></Field>
            <button disabled={saving === 'profile'} className="btn-dark">{saving === 'profile' ? 'Saving…' : 'Save'}</button>
          </form>
          <form onSubmit={savePassword} className="space-y-5">
            <h2 className="text-[12px] uppercase tracking-luxe">Password</h2>
            <Field label="Current password" error={pwErrors.currentPassword}><input type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} className="input" /></Field>
            <Field label="New password" error={pwErrors.newPassword} hint="At least 8 characters, with letters and numbers."><input type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} className="input" /></Field>
            <button disabled={saving === 'pw'} className="btn-dark">{saving === 'pw' ? 'Updating…' : 'Update password'}</button>
          </form>
        </div>
      )}
    </div>
  );
}
