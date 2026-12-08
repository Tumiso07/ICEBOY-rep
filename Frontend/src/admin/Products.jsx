import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, Search, ExternalLink } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { money, productImage, GENDER_LABEL } from '../lib/format';
import { useCategories } from '../lib/categories';
import { useToast } from '../context/ToastContext';
import { EmptyState, ErrorState, PageLoader } from '../components/ui';
import { AdminHeader } from './AdminLayout';

function Toggle({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={`relative h-5 w-9 rounded-full transition ${checked ? 'bg-ice' : 'bg-line'}`}>
      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${checked ? 'left-[18px]' : 'left-0.5'}`} />
    </button>
  );
}
export { Toggle };

export default function Products() {
  const toast = useToast();
  const [products, setProducts] = useState(null);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [lowStock, setLowStock] = useState(false);
  const [gender, setGender] = useState('');
  const categories = useCategories() || [];

  const load = () => {
    setError(null);
    api
      .get('/admin/products', { params: { search: search || undefined, category: category || undefined, gender: gender || undefined, lowStock: lowStock ? 'true' : undefined } })
      .then((r) => setProducts(r.data.products))
      .catch((e) => setError(errorMessage(e)));
  };
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, category, gender, lowStock]);

  const patch = async (p, data) => {
    setProducts((list) => list.map((x) => (x.id === p.id ? { ...x, ...data } : x)));
    try {
      await api.patch(`/admin/products/${p.id}`, data);
    } catch (e) {
      toast(errorMessage(e), { type: 'error' });
      load();
    }
  };

  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.name}"? This cannot be undone. Past orders keep their details.`)) return;
    try {
      await api.delete(`/admin/products/${p.id}`);
      setProducts((list) => list.filter((x) => x.id !== p.id));
      toast('Product deleted');
    } catch (e) {
      toast(errorMessage(e), { type: 'error' });
    }
  };

  return (
    <>
      <AdminHeader title="Products" subtitle="Add, edit and manage stock for your merchandise.">
        <Link to="/admin/products/new" className="btn-primary btn-sm"><Plus className="h-4 w-4" /> Add product</Link>
      </AdminHeader>

      <div className="card mb-4 flex flex-wrap items-center gap-3 p-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products" className="input py-2 pl-9" />
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="input w-auto py-2">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
          <option value="none">No category</option>
        </select>
        <select value={gender} onChange={(e) => setGender(e.target.value)} className="input w-auto py-2">
          <option value="">Men, women & unisex</option>
          <option value="MEN">Men only</option>
          <option value="WOMEN">Women only</option>
          <option value="UNISEX">Unisex only</option>
        </select>
        <label className="flex items-center gap-2 text-sm text-ink/80"><input type="checkbox" checked={lowStock} onChange={(e) => setLowStock(e.target.checked)} className="accent-navy" /> Low stock only</label>
      </div>

      {error ? <ErrorState message={error} onRetry={load} /> : !products ? <PageLoader /> : products.length === 0 ? (
        <EmptyState title="No products" text="Add your first product to start selling."><Link to="/admin/products/new" className="btn-primary">Add product</Link></EmptyState>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="bg-frost text-left text-[11px] uppercase tracking-wider text-muted">
              <tr>
                <th className="px-4 py-3">Product</th><th>Price</th><th>Stock</th><th className="text-center">Featured</th><th className="text-center">New</th><th className="text-center">Visible</th><th className="px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {products.map((p) => (
                <tr key={p.id} className={`hover:bg-frost/50 ${!p.isActive ? 'opacity-60' : ''}`}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img src={productImage(p)} alt="" className="h-14 w-11 rounded-lg bg-frost object-cover" />
                      <div className="min-w-0">
                        <Link to={`/admin/products/${p.id}`} className="font-semibold text-navy hover:text-ice">{p.name}</Link>
                        <p className="text-xs text-muted">{p.category?.name || 'No category'} · {GENDER_LABEL[p.gender]} · {(p.colors || []).length} colours · {(p.sizes || []).length ? (p.sizes || []).join('/') : 'One size'} · {p.soldCount} sold</p>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap">{money(p.price)}</td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      defaultValue={p.stock}
                      key={p.stock}
                      onBlur={(e) => {
                        const v = Math.max(0, parseInt(e.target.value, 10) || 0);
                        if (v !== p.stock) patch(p, { stock: v });
                      }}
                      className={`w-20 rounded-lg border px-2 py-1.5 text-sm ${p.stock <= 5 ? 'border-amber-300 bg-amber-50' : 'border-line'}`}
                      aria-label={`Stock for ${p.name}`}
                    />
                  </td>
                  <td className="text-center"><Toggle checked={p.isFeatured} onChange={(v) => patch(p, { isFeatured: v })} label="Featured" /></td>
                  <td className="text-center"><Toggle checked={p.isNewArrival} onChange={(v) => patch(p, { isNewArrival: v })} label="New arrival" /></td>
                  <td className="text-center"><Toggle checked={p.isActive} onChange={(v) => patch(p, { isActive: v })} label="Visible in store" /></td>
                  <td className="px-4">
                    <div className="flex justify-end gap-1">
                      <a href={`/product/${p.slug}`} target="_blank" rel="noreferrer" className="rounded-lg p-2 text-muted hover:bg-frost hover:text-navy" aria-label="View in store"><ExternalLink className="h-4 w-4" /></a>
                      <Link to={`/admin/products/${p.id}`} className="rounded-lg p-2 text-muted hover:bg-frost hover:text-navy" aria-label="Edit"><Pencil className="h-4 w-4" /></Link>
                      <button onClick={() => remove(p)} className="rounded-lg p-2 text-muted hover:bg-red-50 hover:text-red-600" aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
