import { Link } from 'react-router-dom';
import { money, productImage } from '../lib/format';
import { ColorDots } from './ui';

// Large image, name, price, colours. Hover: a quiet swap to the second image (no zoom, no motion).
export default function ProductCard({ product }) {
  const soldOut = product.stock <= 0;
  const hasAlt = product.images?.length > 1;

  return (
    <Link to={`/product/${product.slug}`} className="group block" aria-label={`View ${product.name}`}>
      <div className="relative aspect-[4/5] overflow-hidden bg-stone">
        <img src={productImage(product, 0)} alt={product.name} loading="lazy" className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${hasAlt ? 'group-hover:opacity-0' : ''}`} />
        {hasAlt && <img src={productImage(product, 1)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100" />}
        {(soldOut || product.isNewArrival) && (
          <span className="absolute left-4 top-4 text-[10px] uppercase tracking-luxe text-ink/70">{soldOut ? 'Sold out' : 'New'}</span>
        )}
      </div>
      <div className="mt-4 space-y-1.5">
        <h3 className="text-[13px] leading-snug text-ink">{product.name}</h3>
        <p className="text-[13px] text-muted">
          {money(product.price)}
          {product.compareAt > product.price && <span className="ml-2 line-through">{money(product.compareAt)}</span>}
        </p>
        <ColorDots colors={product.colors || []} />
      </div>
    </Link>
  );
}

export function ProductGrid({ products, loading, count = 8, cols = 'grid-cols-2 lg:grid-cols-4' }) {
  if (loading) {
    return (
      <div className={`grid gap-x-4 gap-y-12 sm:gap-x-6 ${cols}`}>
        {Array.from({ length: count }).map((_, i) => (
          <div key={i}>
            <div className="skeleton aspect-[4/5]" />
            <div className="skeleton mt-4 h-3 w-2/3" />
            <div className="skeleton mt-2 h-3 w-1/4" />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className={`grid gap-x-4 gap-y-12 sm:gap-x-6 ${cols}`}>
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}
