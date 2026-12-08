import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { money, dateTime, ORDER_STATUS, PAYMENT_STATUS, DELIVERY_LABEL } from '../lib/format';
import { EmptyState, ErrorState, PageLoader, StatusBadge } from '../components/ui';
import { AdminHeader } from './AdminLayout';

export default function Orders() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const paymentStatus = params.get('paymentStatus') || '';
  const page = Number(params.get('page') || 1);
  const [search, setSearch] = useState(params.get('search') || '');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const setParam = (k, v) => {
    const p = new URLSearchParams(params);
    v ? p.set(k, v) : p.delete(k);
    if (k !== 'page') p.delete('page');
    setParams(p, { replace: true });
  };

  const load = () => {
    setError(null);
    api
      .get('/admin/orders', { params: { status: status || undefined, paymentStatus: paymentStatus || undefined, search: params.get('search') || undefined, page } })
      .then((r) => setData(r.data))
      .catch((e) => setError(errorMessage(e)));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [params]);
  useEffect(() => {
    const t = setTimeout(() => search !== (params.get('search') || '') && setParam('search', search.trim()), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  return (
    <>
      <AdminHeader title="Orders" subtitle={data ? `${data.total} orders` : 'Customer orders'} />

      <div className="mb-4 flex flex-wrap gap-2">
        {[['', 'All'], ...Object.entries(ORDER_STATUS).map(([k, v]) => [k, v.label])].map(([k, l]) => (
          <button key={k} onClick={() => setParam('status', k)} className={`rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-wider transition ${status === k ? 'bg-navy text-white' : 'bg-white text-ink/70 hover:text-navy'}`}>{l}</button>
        ))}
      </div>

      <div className="card mb-4 flex flex-wrap items-center gap-3 p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search order #, name, email or phone" className="input py-2 pl-9" />
        </div>
        <select value={paymentStatus} onChange={(e) => setParam('paymentStatus', e.target.value)} className="input w-auto py-2">
          <option value="">Any payment status</option>
          {Object.entries(PAYMENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </div>

      {error ? <ErrorState message={error} onRetry={load} /> : !data ? <PageLoader /> : data.orders.length === 0 ? (
        <EmptyState title="No orders found" text="Orders matching these filters will appear here." />
      ) : (
        <>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="bg-frost text-left text-[11px] uppercase tracking-wider text-muted">
                <tr><th className="px-4 py-3">Order</th><th>Customer</th><th>Items</th><th>Delivery</th><th>Status</th><th>Payment</th><th className="px-4 text-right">Total</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.orders.map((o) => (
                  <tr key={o.id} className="cursor-pointer hover:bg-frost/50">
                    <td className="px-4 py-3"><Link to={`/admin/orders/${o.id}`} className="font-semibold text-navy hover:text-ice">{o.orderNumber}</Link><p className="text-xs text-muted">{dateTime(o.createdAt)}</p></td>
                    <td><p>{o.fullName}</p><p className="text-xs text-muted">{o.email}</p></td>
                    <td>{o._count.items}</td>
                    <td className="text-xs">{DELIVERY_LABEL[o.deliveryMethod]}<p className="text-muted">{o.city}</p></td>
                    <td><StatusBadge status={o.status} /></td>
                    <td><StatusBadge status={o.paymentStatus} type="payment" /></td>
                    <td className="px-4 text-right font-semibold">{money(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.pages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-3 text-sm">
              <button disabled={page <= 1} onClick={() => setParam('page', String(page - 1))} className="btn-outline btn-sm">Previous</button>
              <span className="text-muted">Page {page} of {data.pages}</span>
              <button disabled={page >= data.pages} onClick={() => setParam('page', String(page + 1))} className="btn-outline btn-sm">Next</button>
            </div>
          )}
        </>
      )}
    </>
  );
}
