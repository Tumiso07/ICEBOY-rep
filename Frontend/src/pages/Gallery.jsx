import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { assetUrl } from '../lib/format';
import { EmptyState, ErrorState } from '../components/ui';

// "@name" for display, whether the admin typed "name", "@name" or nothing.
const handleLabel = (h) => (h ? (h.startsWith('@') ? h : `@${h}`) : '');

export default function Gallery() {
  const [posts, setPosts] = useState(null);
  const [error, setError] = useState(null);

  const load = () => {
    setError(null);
    api
      .get('/gallery')
      .then((r) => setPosts(r.data.posts))
      .catch((e) => setError(errorMessage(e)));
  };
  useEffect(() => {
    load();
    document.title = 'Gallery – ICE BOY';
    return () => {
      document.title = 'ICE BOY – Stay Fresh. Stay Different.';
    };
  }, []);

  return (
    <div className="container-x pt-14 sm:pt-20">
      <h1 className="h-page text-center">Gallery</h1>
      <p className="mx-auto mt-3 max-w-md text-center text-[13px] text-muted">ICE BOY, as worn by you. Tap a picture to see the original post.</p>

      <div className="mt-12">
        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : posts === null ? (
          <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton aspect-[4/5]" />)}
          </div>
        ) : posts.length === 0 ? (
          <EmptyState title="Nothing here yet" text="Tag ICE BOY in your fit and you could be featured here.">
            <Link to="/shop" className="btn-outline btn-sm">Shop the collection</Link>
          </EmptyState>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-4">
            {posts.map((p) => (
              <a
                key={p.id}
                href={p.linkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative block aspect-[4/5] overflow-hidden bg-stone"
                aria-label={p.handle ? `View ${handleLabel(p.handle)}'s post` : 'View the original post'}
              >
                <img src={assetUrl(p.imageUrl)} alt={p.handle ? `ICE BOY worn by ${handleLabel(p.handle)}` : 'ICE BOY customer photo'} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent opacity-80 transition-opacity group-hover:opacity-100" />
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 p-3 text-white sm:p-4">
                  <span className="truncate text-[12px] tracking-wide [text-shadow:0_1px_6px_rgba(0,0,0,0.4)]">{handleLabel(p.handle) || 'View post'}</span>
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/90 text-ink transition-transform group-hover:-translate-y-0.5">
                    <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                </div>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
