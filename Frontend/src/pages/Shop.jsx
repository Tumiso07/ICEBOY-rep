import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api, errorMessage } from '../lib/api';
import { ProductGrid } from '../components/ProductCard';
import { EmptyState, ErrorState } from '../components/ui';
import { useCategories } from '../lib/categories';

const GENDER_TITLE = { men: 'Men', women: 'Women' };

const SORTS = [
  { value: 'newest', label: 'Newest' },
  { value: 'popular', label: 'Most popular' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
];

// Serves /shop, /men and /women (each optionally followed by /:category). Categories come from the admin.
export default function Shop({ gender }) {
  const { category = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const base = gender ? `/${gender}` : '/shop';
  const all = useCategories();
  const countKey = gender === 'men' ? 'menCount' : gender === 'women' ? 'womenCount' : 'productCount';
  // Hide categories with nothing to show on this page (the one being viewed always stays so the tab is highlighted).
  const tabs = [{ slug: '', name: 'All' }, ...(all || []).filter((c) => c[countKey] > 0 || c.slug === category)];
  const known = tabs.find((c) => c.slug === category);
  // Unknown slugs (e.g. a deleted category) fall back to everything rather than an empty page.
  const cat = known || tabs[0];
  const sort = params.get('sort') || 'newest';
  const search = params.get('search') || '';
  const page = Number(params.get('page') || 1);

  const [data, setData] = useState({ products: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const query = useMemo(() => ({ category: cat.slug || undefined, gender, sort, search: search || undefined, page, limit: 16 }), [cat.slug, gender, sort, search, page]);

  const load = () => {
    setLoading(true);
    setError(null);
    api
      .get('/products', { params: query })
      .then((r) => setData(r.data))
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    if (category && all === null) return; // wait until categories are known
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const setParam = (k, v) => {
    const p = new URLSearchParams(params);
    v ? p.set(k, v) : p.delete(k);
    if (k !== 'page') p.delete('page');
    setParams(p, { replace: true });
  };
  const keep = (() => {
    const p = new URLSearchParams(params);
    p.delete('page');
    p.delete('search');
    const s = p.toString();
    return s ? `?${s}` : '';
  })();

  return (
    <div className="container-x pt-14 sm:pt-20">
      <h1 className="h-page text-center">
        {search ? `“${search}”` : [GENDER_TITLE[gender], cat.slug ? cat.name : null].filter(Boolean).join(' · ') || 'Shop'}
      </h1>
      <p className="mt-3 text-center text-[12px] text-muted">{loading ? ' ' : `${data.total} ${data.total === 1 ? 'item' : 'items'}`}</p>

      <div className="mt-12 flex flex-col gap-6 border-y border-line py-4 sm:flex-row sm:items-center sm:justify-between">
        <nav className="no-scrollbar -mx-1 flex gap-7 overflow-x-auto px-1" aria-label="Categories">
          {tabs.map((c) => (
            <Link
              key={c.slug || 'all'}
              to={`${c.slug ? `${base}/${c.slug}` : base}${keep}`}
              className={`whitespace-nowrap text-[12px] uppercase tracking-luxe transition-colors ${c.slug === cat.slug && !search ? 'text-ink underline underline-offset-[10px] decoration-1' : 'text-muted hover:text-ink'}`}
            >
              {c.name}
            </Link>
          ))}
          {search && (
            <button onClick={() => setParam('search', '')} className="whitespace-nowrap text-[12px] uppercase tracking-luxe text-muted hover:text-ink">
              Clear search ×
            </button>
          )}
        </nav>
        <label className="flex items-center gap-3 text-[12px] text-muted">
          Sort by
          <select value={sort} onChange={(e) => setParam('sort', e.target.value)} className="bg-transparent text-[12px] text-ink focus:outline-none">
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-12">
        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : !loading && data.products.length === 0 ? (
          <EmptyState title="No products found" text="Try another category or search term.">
            <Link to={base} className="btn-outline btn-sm">View all products</Link>
          </EmptyState>
        ) : (
          <ProductGrid products={data.products} loading={loading} count={8} />
        )}

        {data.pages > 1 && !loading && (
          <div className="mt-20 flex justify-center gap-6 text-[12px]">
            {Array.from({ length: data.pages }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                onClick={() => {
                  setParam('page', n === 1 ? '' : String(n));
                  window.scrollTo(0, 0);
                }}
                className={n === page ? 'text-ink underline underline-offset-4' : 'text-muted hover:text-ink'}
              >
                {n}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
