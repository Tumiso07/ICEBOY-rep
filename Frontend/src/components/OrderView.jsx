import { assetUrl, money, dateTime, DELIVERY_LABEL, ORDER_STATUS } from '../lib/format';
import { StatusBadge } from './ui';

const STEPS = ['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED'];

export function OrderTimeline({ order }) {
  if (order.status === 'CANCELLED') return <p className="text-[13px] text-red-600">This order was cancelled.</p>;
  const current = STEPS.indexOf(order.status);
  return (
    <ol className="grid grid-cols-4 gap-2">
      {STEPS.map((s, i) => (
        <li key={s}>
          <div className={`h-px ${i <= current ? 'bg-ink' : 'bg-line'}`} />
          <p className={`mt-3 text-[11px] uppercase tracking-luxe ${i <= current ? 'text-ink' : 'text-muted'}`}>{i === 0 ? 'Placed' : ORDER_STATUS[s].label}</p>
        </li>
      ))}
    </ol>
  );
}

export default function OrderView({ order }) {
  return (
    <div className="space-y-12">
      <div>
        <div className="mb-8 flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <p className="eyebrow">Order</p>
            <p className="mt-2 text-[15px]">{order.orderNumber}</p>
            <p className="mt-1 text-[12px] text-muted">Placed {dateTime(order.createdAt)}</p>
          </div>
          <div className="flex gap-2">
            <StatusBadge status={order.status} />
            <StatusBadge status={order.paymentStatus} type="payment" />
          </div>
        </div>
        <OrderTimeline order={order} />
        {(order.courier || order.trackingNumber) && (
          <p className="mt-6 text-[13px]">
            <span className="text-muted">Courier:</span> {order.courier || '—'} · <span className="text-muted">Tracking number:</span> {order.trackingNumber || '—'}
          </p>
        )}
      </div>

      <ul className="divide-y divide-line border-y border-line">
        {order.items.map((i) => (
          <li key={i.id} className="flex items-center gap-5 py-5 text-[13px]">
            <img src={assetUrl(i.image)} alt="" className="h-20 w-16 bg-stone object-cover" />
            <div className="flex-1">
              <p>{i.name}</p>
              <p className="text-[12px] text-muted">{[i.color, i.size].filter(Boolean).join(' · ')} · Qty {i.quantity}</p>
            </div>
            <p>{money(i.price * i.quantity)}</p>
          </li>
        ))}
      </ul>

      <div className="grid gap-10 text-[13px] sm:grid-cols-2">
        <div>
          <p className="label">Delivery</p>
          <p>{order.fullName}</p>
          <p className="text-muted">{order.address}</p>
          <p className="text-muted">{order.city}, {order.province}, {order.postalCode}</p>
          <p className="text-muted">{order.phone}</p>
          <p className="mt-2">{DELIVERY_LABEL[order.deliveryMethod]}</p>
        </div>
        <dl className="space-y-2">
          <p className="label">Payment</p>
          <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{money(order.subtotal)}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{order.shippingCost ? money(order.shippingCost) : 'Free'}</dd></div>
          <div className="flex justify-between border-t border-line pt-2 text-[14px]"><dt>Total</dt><dd>{money(order.total)}</dd></div>
        </dl>
      </div>
    </div>
  );
}
