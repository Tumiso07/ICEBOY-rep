import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CART_KEY = 'iceboy_cart_v1';
const CartContext = createContext(null);

const load = () => {
  try {
    const v = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

const lineKey = (productId, size, color) => `${productId}|${size || ''}|${color || ''}`;

export function CartProvider({ children }) {
  const [items, setItems] = useState(load);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Persist cart across reloads and keep multiple tabs in sync.
  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(items));
    } catch {
      /* ignore */
    }
  }, [items]);
  useEffect(() => {
    const onStorage = (e) => e.key === CART_KEY && setItems(load());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const add = (product, { size = null, color = null, quantity = 1, image }) => {
    const key = lineKey(product.id, size, color);
    setItems((prev) => {
      const existing = prev.find((i) => i.key === key);
      const max = Math.max(1, product.stock ?? 99);
      if (existing) return prev.map((i) => (i.key === key ? { ...i, quantity: Math.min(max, i.quantity + quantity), stock: product.stock } : i));
      return [
        ...prev,
        { key, productId: product.id, slug: product.slug, name: product.name, price: product.price, image, size, color, quantity: Math.min(max, quantity), stock: product.stock },
      ];
    });
  };

  const update = (key, quantity) =>
    setItems((prev) => prev.map((i) => (i.key === key ? { ...i, quantity: Math.max(1, Math.min(i.stock || 99, quantity)) } : i)));
  const remove = (key) => setItems((prev) => prev.filter((i) => i.key !== key));
  const clear = () => setItems([]);

  const count = useMemo(() => items.reduce((s, i) => s + i.quantity, 0), [items]);
  const subtotal = useMemo(() => items.reduce((s, i) => s + i.price * i.quantity, 0), [items]);

  return (
    <CartContext.Provider value={{ items, add, update, remove, clear, count, subtotal, drawerOpen, setDrawerOpen }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
