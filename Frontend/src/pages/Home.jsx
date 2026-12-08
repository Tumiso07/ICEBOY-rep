import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '../lib/api';
import { assetUrl, productImage } from '../lib/format';
import { useSettings } from '../context/SettingsContext';
import { ProductGrid } from '../components/ProductCard';
import { ErrorState } from '../components/ui';
import GallerySlideshow from '../components/GallerySlideshow';
import { useCategories } from '../lib/categories';

function HeroText({ light = false }) {
  return (
    <>
      <p className="text-[11px] uppercase tracking-[0.35em]">ICE BOY</p>
      <h1 className="mt-4 font-display text-3xl uppercase tracking-luxe sm:text-5xl">A Different Kind of Cool.</h1>
      <Link to="/shop" className={`mt-8 ${light ? 'btn-white' : 'btn-dark'}`}>Shop now</Link>
    </>
  );
}

export default function Home() {
  const { home } = useSettings();
  const allCategories = useCategories();
  const [catalogue, setCatalogue] = useState([]);
  const [arrivals, setArrivals] = useState({ products: [], loading: true, error: null });

  const load = () => {
    setArrivals((s) => ({ ...s, loading: true, error: null }));
    Promise.all([api.get('/products', { params: { sort: 'popular', limit: 30 } }), api.get('/products', { params: { newArrival: 'true', sort: 'newest', limit: 4 } })])
      .then(([all, fresh]) => {
        setCatalogue(all.data.products);
        const list = fresh.data.products.length ? fresh.data.products : all.data.products.slice(0, 4);
        setArrivals({ products: list, loading: false, error: null });
      })
      .catch((e) => setArrivals({ products: [], loading: false, error: errorMessage(e) }));
  };
  useEffect(() => {
    load();
  }, []);

  // Only categories that actually have a product in the loaded catalogue, each shown with that product's photo.
  const collection = (allCategories || [])
    .map((c) => ({ ...c, product: catalogue.find((x) => x.category?.id === c.id && x.images?.length) || catalogue.find((x) => x.category?.id === c.id) }))
    .filter((c) => c.product);
  const cols = collection.length === 1 ? 'mx-auto max-w-md' : collection.length === 2 ? 'mx-auto max-w-4xl md:grid-cols-2' : collection.length === 4 ? 'md:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3';

  const heroProduct = catalogue.find((p) => p.isFeatured) || catalogue[0];

  return (
    <>
      {/* HERO – one image, brand name, headline, one button */}
      {home?.heroImage ? (
        <section className="relative h-[100svh] min-h-[560px] overflow-hidden bg-stone">
          <img src={assetUrl(home.heroImage)} alt="ICE BOY" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent" />
          {/* Soft top shade so the transparent header's white text stays readable on bright photos */}
          <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/35 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 px-5 pb-14 text-center text-white sm:pb-20">
            <HeroText light />
          </div>
        </section>
      ) : (
        // Fallback until the owner uploads a hero photograph: a featured product on a neutral background.
        <section className="flex h-[calc(100svh-64px)] max-h-[1000px] min-h-[560px] flex-col bg-stone lg:h-[calc(100svh-80px)]">
          <div className="relative min-h-0 flex-1">
            {heroProduct && <img src={productImage(heroProduct)} alt="" className="absolute inset-0 h-full w-full object-contain object-bottom" />}
          </div>
          <div className="px-5 pb-14 pt-6 text-center sm:pb-20">
            <HeroText />
          </div>
        </section>
      )}

      {/* FEATURED COLLECTION – three categories */}
      {collection.length > 0 && (
      <section className="container-x pt-24 sm:pt-32">
        <h2 className="h-section mb-10 text-center">The Collection</h2>
        <div className={`grid gap-x-6 gap-y-12 ${cols}`}>
          {collection.map((c) => {
            const p = c.product;
            return (
              <Link key={c.id} to={`/shop/${c.slug}`} className="group block">
                <div className="aspect-[3/4] overflow-hidden bg-stone">
                  {p && <img src={productImage(p)} alt={c.name} loading="lazy" className="h-full w-full object-cover" />}
                </div>
                <div className="mt-5 text-center">
                  <h3 className="font-display text-base uppercase tracking-luxe">{c.name}</h3>
                  <span className="mt-1 inline-block text-[12px] text-muted underline-offset-4 group-hover:text-ink group-hover:underline">Discover</span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
      )}

      {/* NEW ARRIVALS */}
      <section className="container-x pt-24 sm:pt-32">
        <div className="mb-10 flex items-end justify-between gap-4">
          <h2 className="h-section">New Arrivals</h2>
          <Link to="/shop" className="text-[12px] uppercase tracking-luxe text-muted hover:text-ink">View all</Link>
        </div>
        {arrivals.error ? <ErrorState message={arrivals.error} onRetry={load} /> : <ProductGrid products={arrivals.products} loading={arrivals.loading} count={4} />}
      </section>

      {/* GALLERY – social posts slideshow (hidden until the admin adds posts) */}
      <GallerySlideshow />

      {/* BRAND */}
      <section className="container-x pt-24 sm:pt-32">
        <div className="mx-auto max-w-2xl border-t border-line pt-24 text-center sm:pt-32">
          <p className="eyebrow">ICE BOY · Est. 2024</p>
          <p className="mt-8 font-display text-xl font-light leading-relaxed sm:text-2xl">{home?.brandIntro}</p>
          <Link to="/about" className="mt-10 inline-block text-[12px] uppercase tracking-luxe underline underline-offset-[6px] decoration-1 hover:text-navy">Discover ICE BOY</Link>
        </div>
      </section>
    </>
  );
}
