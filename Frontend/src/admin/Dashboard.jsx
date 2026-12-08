import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { money, moneyShort, dateTime, productImage, ORDER_STATUS } from '../lib/format';
import { ErrorState, PageLoader, StatusBadge } from '../components/ui';
import { AdminHeader } from './AdminLayout';

function SalesChart({ series }) {
  const [hover, setHover] = useState(null);
  const [showTable, setShowTable] = useState(false);
  const W = 720, H = 220, padL = 52, padB = 24, padT = 10;
  const max = Math.max(1, ...series.map((d) => d.revenue));
  // "Nice" axis maximum
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  const niceMax = Math.ceil(max / step) * step;
  const innerW = W - padL;
  const innerH = H - padB - padT;
  const slot = innerW / series.length;
  const barW = Math.max(2, slot - 2); // 2px surface gap between bars
  const ticks = [0, 0.5, 1].map((t) => niceMax * t);
  const labelEvery = Math.ceil(series.length / 8);

  if (showTable)
    return (
      <div>
        <button onClick={() => setShowTable(false)} className="mb-3 text-xs font-semibold text-navy underline">Show chart</button>
        <div className="max-h-64 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase text-muted"><tr><th className="py-1">Date</th><th>Orders</th><th className="text-right">Revenue</th></tr></thead>
            <tbody>{series.map((d) => <tr key={d.date} className="border-t border-line"><td className="py-1">{d.date}</td><td>{d.orders}</td><td className="text-right">{money(d.revenue)}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
    );

  return (
    <div className="relative">
      <button onClick={() => setShowTable(true)} className="absolute -top-9 right-0 text-xs font-semibold text-muted underline hover:text-navy">View as table</button>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Daily paid revenue" onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => {
          const y = padT + innerH - (t / niceMax) * innerH;
          return (
            <g key={t}>
              <line x1={padL} x2={W} y1={y} y2={y} stroke="#E6EAF0" strokeWidth="1" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#6B7A90">{moneyShort(t)}</text>
            </g>
          );
        })}
        {series.map((d, i) => {
          const h = (d.revenue / niceMax) * innerH;
          const x = padL + i * slot + (slot - barW) / 2;
          const y = padT + innerH - h;
          const r = Math.min(4, barW / 2, h);
          return (
            <g key={d.date}>
              {/* generous hit target */}
              <rect x={padL + i * slot} y={padT} width={slot} height={innerH} fill="transparent" onMouseEnter={() => setHover(i)} />
              {h > 0 && (
                <path
                  d={`M${x},${padT + innerH} V${y + r} Q${x},${y} ${x + r},${y} H${x + barW - r} Q${x + barW},${y} ${x + barW},${y + r} V${padT + innerH} Z`}
                  fill={hover === i ? '#368DB4' : '#244783'}
                  pointerEvents="none"
                />
              )}
              {i % labelEvery === 0 && (
                <text x={x + barW / 2} y={H - 6} textAnchor="middle" fontSize="10" fill="#6B7A90">{d.date.slice(5)}</text>
              )}
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-xl bg-navy-950 px-3 py-2 text-xs text-white shadow-lift" style={{ left: `${((padL + hover * slot + slot / 2) / W) * 100}%` }}>
          <p className="font-semibold">{new Date(series[hover].date).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })}</p>
          <p>{money(series[hover].revenue)} · {series[hover].orders} orders</p>
        </div>
      )}
    </div>
  );
}

export default function Dashboard() {
  const [days, setDays] = useState(30);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);

  const load = () => {
    setError(null);
    api.get('/admin/stats', { params: { days } }).then((r) => setStats(r.data)).catch((e) => setError(errorMessage(e)));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [days]);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!stats) return <PageLoader />;

  const tiles = [
    { label: 'Total sales', value: money(stats.totalSales), sub: `${stats.paidOrders} paid orders` },
    { label: 'Total orders', value: stats.totalOrders, sub: `${stats.ordersByStatus.PENDING || 0} awaiting payment` },
    { label: 'To fulfil', value: stats.toFulfil, sub: 'Paid & processing', to: '/admin/orders?status=PROCESSING' },
    { label: 'Products', value: stats.productCount, sub: `${stats.lowStock.length} low on stock`, to: '/admin/products' },
  ];

  return (
    <>
      <AdminHeader title="Overview" subtitle="How the store is doing." />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map((t) => {
          const Inner = (
            <>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">{t.label}</p>
              <p className="mt-2 font-display text-2xl text-ink sm:text-3xl">{t.value}</p>
              <p className="mt-1 text-xs text-muted">{t.sub}</p>
            </>
          );
          return t.to ? <Link key={t.label} to={t.to} className="card p-5 transition hover:shadow-soft">{Inner}</Link> : <div key={t.label} className="card p-5">{Inner}</div>;
        })}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <section className="card p-6 xl:col-span-2">
          <div className="mb-10 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold text-navy">Sales report</h2>
              <p className="text-sm text-muted">Paid revenue per day</p>
              <p className="mt-3 font-display text-3xl text-ink">{money(stats.rangeRevenue)}</p>
              <p className="text-xs text-muted">{stats.rangeOrders} paid orders in the last {days} days</p>
            </div>
            <div className="flex rounded-full bg-frost p-1 text-xs font-semibold">
              {[7, 30, 90].map((d) => (
                <button key={d} onClick={() => setDays(d)} className={`rounded-full px-3 py-1.5 transition ${days === d ? 'bg-white text-navy shadow-sm' : 'text-muted hover:text-navy'}`}>{d}d</button>
              ))}
            </div>
          </div>
          <SalesChart series={stats.salesSeries} />
        </section>

        <section className="card p-6">
          <h2 className="font-semibold text-navy">Orders by status</h2>
          <ul className="mt-4 space-y-3">
            {Object.entries(ORDER_STATUS).map(([k, v]) => {
              const n = stats.ordersByStatus[k] || 0;
              const pct = stats.totalOrders ? (n / stats.totalOrders) * 100 : 0;
              return (
                <li key={k}>
                  <Link to={`/admin/orders?status=${k}`} className="block">
                    <div className="flex justify-between text-sm"><span className="text-ink/80">{v.label}</span><span className="font-semibold tabular-nums">{n}</span></div>
                    <div className="mt-1 h-1.5 rounded-full bg-frost"><div className="h-full rounded-full bg-navy" style={{ width: `${pct}%` }} /></div>
                  </Link>
                </li>
              );
            })}
          </ul>
          <h2 className="mt-8 font-semibold text-navy">Top sellers</h2>
          <ul className="mt-3 divide-y divide-line text-sm">
            {stats.topProducts.length === 0 && <li className="py-2 text-muted">No sales yet.</li>}
            {stats.topProducts.map((p) => (
              <li key={p.id} className="flex justify-between py-2"><span className="truncate pr-2">{p.name}</span><span className="font-semibold tabular-nums">{p.soldCount} sold</span></li>
            ))}
          </ul>
        </section>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <section className="card overflow-hidden xl:col-span-2">
          <div className="flex items-center justify-between px-6 py-4">
            <h2 className="font-semibold text-navy">Recent orders</h2>
            <Link to="/admin/orders" className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-navy">All orders <ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-frost text-left text-[11px] uppercase tracking-wider text-muted">
                <tr><th className="px-6 py-2.5">Order</th><th>Customer</th><th>Status</th><th>Payment</th><th className="px-6 text-right">Total</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {stats.recentOrders.length === 0 && <tr><td colSpan={5} className="px-6 py-8 text-center text-muted">No orders yet.</td></tr>}
                {stats.recentOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-frost/50">
                    <td className="px-6 py-3"><Link to={`/admin/orders/${o.id}`} className="font-semibold text-navy hover:text-ice">{o.orderNumber}</Link><p className="text-xs text-muted">{dateTime(o.createdAt)}</p></td>
                    <td>{o.fullName}</td>
                    <td><StatusBadge status={o.status} /></td>
                    <td><StatusBadge status={o.paymentStatus} type="payment" /></td>
                    <td className="px-6 text-right font-semibold">{money(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card p-6">
          <h2 className="flex items-center gap-2 font-semibold text-navy"><AlertTriangle className="h-4 w-4 text-amber-500" /> Low stock</h2>
          <p className="text-xs text-muted">{stats.lowStockThreshold} units or fewer</p>
          <ul className="mt-4 divide-y divide-line">
            {stats.lowStock.length === 0 && <li className="py-3 text-sm text-muted">All products are well stocked.</li>}
            {stats.lowStock.map((p) => (
              <li key={p.id}>
                <Link to={`/admin/products/${p.id}`} className="flex items-center gap-3 py-3 hover:opacity-80">
                  <img src={productImage(p)} alt="" className="h-12 w-10 rounded-lg bg-frost object-cover" />
                  <span className="flex-1 truncate text-sm">{p.name}</span>
                  <span className={`chip ${p.stock === 0 ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-700'}`}>{p.stock === 0 ? 'Sold out' : `${p.stock} left`}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
