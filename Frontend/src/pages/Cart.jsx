import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useSettings } from '../context/SettingsContext';
import { assetUrl, money, shippingFor } from '../lib/format';
import { EmptyState, QuantityStepper } from '../components/ui';

export default function Cart() {
  const { items, update, remove, subtotal, count } = useCart();
  const { shipping } = useSettings();
  const [method, setMethod] = useState('STANDARD');
  const shippingCost = shippingFor(shipping, method, subtotal);

  if (!items.length)
    return (
      <div className="container-x">
        <EmptyState title="Your bag is empty">
          <Link to="/shop" className="btn-dark">Continue shopping</Link>
        </EmptyState>
      </div>
    );

  const methods = shipping
    ? [{ id: 'STANDARD', ...shipping.standard }, { id: 'EXPRESS', ...shipping.express }, ...(shipping.collect?.enabled !== false ? [{ id: 'COLLECT', ...shipping.collect }] : [])]
    : [];

  return (
    <div className="container-x pt-14 sm:pt-20">
      <h1 className="h-page">Shopping bag</h1>
      <p className="mt-2 text-[12px] text-muted">{count} {count === 1 ? 'item' : 'items'}</p>

      <div className="mt-12 grid gap-16 lg:grid-cols-12">
        <ul className="divide-y divide-line border-y border-line lg:col-span-8">
          {items.map((i) => (
            <li key={i.key} className="flex gap-6 py-8">
              <Link to={`/product/${i.slug}`} className="shrink-0 bg-stone">
                <img src={assetUrl(i.image)} alt={i.name} className="h-40 w-32 object-cover sm:h-48 sm:w-40" />
              </Link>
              <div className="flex flex-1 flex-col">
                <div className="flex justify-between gap-4">
                  <Link to={`/product/${i.slug}`} className="text-[14px] hover:underline">{i.name}</Link>
                  <span className="text-[14px]">{money(i.price * i.quantity)}</span>
                </div>
                <p className="mt-2 text-[12px] text-muted">{[i.color && `Colour: ${i.color}`, i.size && `Size: ${i.size}`].filter(Boolean).join(' · ')}</p>
                <p className="mt-1 text-[12px] text-muted">{money(i.price)} each</p>
                <div className="mt-auto flex items-center gap-6 pt-4">
                  <QuantityStepper size="sm" value={i.quantity} max={i.stock || 20} onChange={(v) => update(i.key, v)} />
                  <button onClick={() => remove(i.key)} className="text-[12px] text-muted underline underline-offset-4 hover:text-ink">Remove</button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="lg:col-span-4">
          <div className="lg:sticky lg:top-28">
            <h2 className="text-[12px] uppercase tracking-luxe">Summary</h2>
            <div className="mt-6 space-y-3">
              {methods.map((m) => {
                const cost = shippingFor(shipping, m.id, subtotal);
                return (
                  <label key={m.id} className={`flex cursor-pointer items-center justify-between gap-3 border px-4 py-3 text-[13px] transition-colors ${method === m.id ? 'border-ink' : 'border-line hover:border-ink/40'}`}>
                    <span className="flex items-center gap-3">
                      <input type="radio" name="ship" checked={method === m.id} onChange={() => setMethod(m.id)} className="accent-ink" />
                      <span>
                        <span className="block">{m.label}</span>
                        <span className="text-[11px] text-muted">{m.eta}</span>
                      </span>
                    </span>
                    <span>{cost === 0 ? 'Free' : money(cost)}</span>
                  </label>
                );
              })}
            </div>
            <dl className="mt-8 space-y-3 border-t border-line pt-6 text-[13px]">
              <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{money(subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{shippingCost === 0 ? 'Free' : money(shippingCost)}</dd></div>
              <div className="flex justify-between border-t border-line pt-4 text-[15px]"><dt>Total</dt><dd>{money(subtotal + shippingCost)}</dd></div>
            </dl>
            <Link to="/checkout" state={{ deliveryMethod: method }} className="btn-primary mt-8 w-full">Proceed to checkout</Link>
            <p className="mt-4 text-center text-[11px] text-muted">Secure payment via PayFast</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
