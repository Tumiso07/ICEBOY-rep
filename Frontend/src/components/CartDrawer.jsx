import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { assetUrl, money } from '../lib/format';
import { QuantityStepper } from './ui';

export default function CartDrawer() {
  const { items, drawerOpen, setDrawerOpen, update, remove, subtotal } = useCart();

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e) => e.key === 'Escape' && setDrawerOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [drawerOpen, setDrawerOpen]);

  if (!drawerOpen) return null;
  const close = () => setDrawerOpen(false);

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Shopping bag">
      <div className="absolute inset-0 bg-black/30" onClick={close} />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white">
        <div className="flex h-16 items-center justify-between border-b border-line px-6 lg:h-20">
          <h2 className="text-[12px] uppercase tracking-luxe">Shopping bag ({items.length})</h2>
          <button onClick={close} className="-mr-2 grid h-10 w-10 place-items-center" aria-label="Close bag">
            <X className="h-5 w-5" strokeWidth={1.5} />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
            <p className="text-sm text-muted">Your shopping bag is empty.</p>
            <Link to="/shop" onClick={close} className="btn-dark">Continue shopping</Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-line overflow-y-auto px-6">
              {items.map((i) => (
                <li key={i.key} className="flex gap-5 py-6">
                  <Link to={`/product/${i.slug}`} onClick={close} className="shrink-0 bg-stone">
                    <img src={assetUrl(i.image)} alt={i.name} className="h-28 w-[88px] object-cover" />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Link to={`/product/${i.slug}`} onClick={close} className="text-[13px] leading-snug hover:underline">{i.name}</Link>
                    <p className="mt-1 text-xs text-muted">{[i.color, i.size].filter(Boolean).join(' · ')}</p>
                    <p className="mt-1 text-[13px]">{money(i.price * i.quantity)}</p>
                    <div className="mt-auto flex items-center justify-between pt-3">
                      <QuantityStepper size="sm" value={i.quantity} max={i.stock || 20} onChange={(v) => update(i.key, v)} />
                      <button onClick={() => remove(i.key)} className="text-xs text-muted underline underline-offset-4 hover:text-ink">Remove</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="space-y-3 border-t border-line px-6 py-6">
              <div className="flex items-center justify-between text-[13px]">
                <span>Subtotal</span>
                <span>{money(subtotal)}</span>
              </div>
              <p className="text-xs text-muted">Delivery is calculated at checkout.</p>
              <Link to="/checkout" onClick={close} className="btn-primary w-full">Checkout</Link>
              <Link to="/cart" onClick={close} className="btn-outline w-full">View bag</Link>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
