import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, errorMessage } from '../lib/api';
import { Field } from '../components/ui';
import OrderView from '../components/OrderView';
import { useAuth } from '../context/AuthContext';

export default function TrackOrder() {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const [form, setForm] = useState({ orderNumber: params.get('order') || '', email: user?.email || '' });
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.orderNumber.trim() || !/^\S+@\S+\.\S+$/.test(form.email)) return setError('Enter your order number and the email used at checkout.');
    setLoading(true);
    setError('');
    try {
      const r = await api.get('/orders/track', { params: { orderNumber: form.orderNumber.trim(), email: form.email.trim() } });
      setOrder(r.data.order);
    } catch (err) {
      setOrder(null);
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container-x max-w-3xl pt-20 sm:pt-28">
      <h1 className="h-page text-center">Track your order</h1>
      <p className="mx-auto mt-4 max-w-md text-center text-[14px] text-muted">Enter your order number and the email address used at checkout.</p>
      <form onSubmit={submit} className="mx-auto mt-12 grid max-w-xl gap-5" noValidate>
        <Field label="Order number"><input value={form.orderNumber} onChange={(e) => setForm({ ...form, orderNumber: e.target.value.toUpperCase() })} className="input" placeholder="IB-…" /></Field>
        <Field label="Email"><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input" /></Field>
        <button disabled={loading} className="btn-dark w-full">{loading ? 'Searching…' : 'Track order'}</button>
      </form>
      {error && <p className="mt-6 text-center text-sm text-red-600" role="alert">{error}</p>}
      {order && <div className="mt-20"><OrderView order={order} /></div>}
    </div>
  );
}
