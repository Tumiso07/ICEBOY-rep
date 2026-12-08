import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { assetUrl, money, whatsappLink } from '../lib/format';
import { useCart } from '../context/CartContext';
import { useSettings } from '../context/SettingsContext';
import { ProductGrid } from '../components/ProductCard';
import { PageLoader, ErrorState, QuantityStepper } from '../components/ui';

export default function ProductDetail() {
  const { slug } = useParams();
  const { add, setDrawerOpen } = useCart();
  const { contact, shipping } = useSettings();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [colorIdx, setColorIdx] = useState(0);
  const [size, setSize] = useState(null);
  const [qty, setQty] = useState(1);
  const [sizeError, setSizeError] = useState(false);
  const [active, setActive] = useState(0);

  const load = () => {
    setData(null);
    setError(null);
    api
      .get(`/products/${slug}`)
      .then((r) => {
        setData(r.data);
        setColorIdx(0);
        setActive(0);
        setSize(null);
        setQty(1);
        setSizeError(false);
        document.title = `${r.data.product.name} – ICE BOY`;
      })
      .catch((e) => setError(e.response?.status === 404 ? 'This product could not be found.' : errorMessage(e)));
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);
  useEffect(() => () => {
    document.title = 'ICE BOY – Stay Fresh. Stay Different.';
  }, []);

  if (error)
    return (
      <div className="container-x">
        <ErrorState message={error} onRetry={load} />
        <div className="text-center"><Link to="/shop" className="btn-dark">Back to shop</Link></div>
      </div>
    );
  if (!data) return <PageLoader />;

  const { product: p, related } = data;
  const sizes = p.sizes || [];
  const colors = p.colors || [];
  const soldOut = p.stock <= 0;
  const all = p.images?.length ? p.images : [{ url: '' }];
  // When there is one image per colour, the selected colour's image leads the gallery.
  const perColour = all.length === colors.length && colors.length > 1;
  const images = perColour ? [all[colorIdx], ...all.filter((_, i) => i !== colorIdx)] : all;
  const color = colors[colorIdx]?.name || null;
  const current = Math.min(active, images.length - 1);
  const step = (d) => setActive((current + d + images.length) % images.length);

  const addToBag = () => {
    if (sizes.length && !size) return setSizeError(true);
    add(p, { size, color, quantity: qty, image: images[0]?.url });
    setDrawerOpen(true);
  };

  return (
    <div>
      <div className="grid lg:grid-cols-12">
        {/* Gallery: one main image sized to fit the screen, small thumbnails to switch */}
        <div className="px-5 pt-6 sm:px-10 lg:col-span-6 lg:py-10 lg:pl-12 lg:pr-0">
          <div className="lg:sticky lg:top-24">
            {/* Width is capped from the viewport height so the 4:5 image never runs past the bottom of the screen */}
            <div className="group relative mx-auto aspect-[4/5] w-full max-w-[min(100%,calc((100svh-15rem)*0.8))] overflow-hidden bg-stone">
              <img src={assetUrl(images[current]?.url)} alt={p.name} className="h-full w-full object-cover" />
              {images.length > 1 && (
                <>
                  <button onClick={() => step(-1)} aria-label="Previous image" className="absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-ink shadow-sm transition-opacity hover:bg-white lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100">
                    <ChevronLeft className="h-5 w-5" strokeWidth={1.5} />
                  </button>
                  <button onClick={() => step(1)} aria-label="Next image" className="absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-ink shadow-sm transition-opacity hover:bg-white lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100">
                    <ChevronRight className="h-5 w-5" strokeWidth={1.5} />
                  </button>
                  <span className="absolute bottom-3 right-3 rounded-full bg-white/85 px-2.5 py-1 text-[11px] text-ink">{current + 1} / {images.length}</span>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div className="no-scrollbar mx-auto mt-3 flex max-w-[min(100%,calc((100svh-15rem)*0.8))] gap-2 overflow-x-auto" role="tablist" aria-label="Product images">
                {images.map((img, i) => (
                  <button
                    key={img.url + i}
                    onClick={() => setActive(i)}
                    role="tab"
                    aria-selected={i === current}
                    aria-label={`Show image ${i + 1}`}
                    className={`h-20 w-16 shrink-0 overflow-hidden border bg-stone transition-all ${i === current ? 'border-ink' : 'border-transparent opacity-60 hover:opacity-100'}`}
                  >
                    <img src={assetUrl(img.url)} alt="" loading="lazy" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Details */}
        <div className="lg:col-span-6">
          <div className="px-5 py-10 sm:px-10 lg:sticky lg:top-20 lg:px-16 lg:py-16">
            {p.category && (
              <p className="eyebrow">
                <Link to={`/shop/${p.category.slug}`} className="hover:text-ink">{p.category.name}</Link>
              </p>
            )}
            <h1 className="mt-4 font-display text-2xl uppercase tracking-luxe sm:text-[28px]">{p.name}</h1>
            <p className="mt-4 text-[15px]">
              {money(p.price)}
              {p.compareAt > p.price && <span className="ml-3 text-muted line-through">{money(p.compareAt)}</span>}
            </p>

            {colors.length > 0 && (
              <div className="mt-10">
                <p className="label">Colour — <span className="normal-case tracking-normal text-ink">{color}</span></p>
                <div className="flex flex-wrap gap-3">
                  {colors.map((c, i) => (
                    <button
                      key={c.name}
                      onClick={() => {
                        setColorIdx(i);
                        setActive(0);
                      }}
                      title={c.name}
                      aria-label={c.name}
                      aria-pressed={colorIdx === i}
                      className={`grid h-9 w-9 place-items-center rounded-full border transition-colors ${colorIdx === i ? 'border-ink' : 'border-transparent hover:border-line'}`}
                    >
                      <span className="h-6 w-6 rounded-full ring-1 ring-black/15" style={{ background: c.hex }} />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {sizes.length > 0 && (
              <div className="mt-8">
                <p className="label">Size{size && <> — <span className="normal-case tracking-normal text-ink">{size}</span></>}</p>
                <div className="grid grid-cols-5 gap-2">
                  {sizes.map((s) => (
                    <button
                      key={s}
                      onClick={() => {
                        setSize(s);
                        setSizeError(false);
                      }}
                      aria-pressed={size === s}
                      className={`h-11 border text-[13px] transition-colors ${size === s ? 'border-ink bg-ink text-white' : sizeError ? 'border-red-300' : 'border-line hover:border-ink'}`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                {sizeError && <p className="mt-2 text-xs text-red-600">Please select a size.</p>}
              </div>
            )}

            <div className="mt-10 flex gap-3">
              <QuantityStepper value={qty} max={Math.max(1, Math.min(20, p.stock))} onChange={setQty} />
              <button onClick={addToBag} disabled={soldOut} className="btn-primary flex-1">
                {soldOut ? 'Sold out' : 'Add to bag'}
              </button>
            </div>
            {!soldOut && p.stock <= 5 && <p className="mt-3 text-xs text-muted">Only {p.stock} left.</p>}

            <p className="mt-10 text-[13px] leading-7 text-ink/80">{p.description}</p>

            <ul className="mt-10 space-y-2 border-t border-line pt-6 text-[12px] text-muted">
              {shipping?.freeShippingThreshold > 0 && <li>Complimentary standard delivery on orders over {money(shipping.freeShippingThreshold)}</li>}
              <li>Secure payment with PayFast</li>
              {contact?.whatsapp && (
                <li>
                  <a href={whatsappLink(contact.whatsapp, `Hi ICE BOY, I have a question about the ${p.name}.`)} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-ink">
                    Questions? Contact us on WhatsApp
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>
      </div>

      {related?.length > 0 && (
        <section className="container-x pt-24 sm:pt-32">
          <h2 className="h-section mb-10">You may also like</h2>
          <ProductGrid products={related} />
        </section>
      )}
    </div>
  );
}
