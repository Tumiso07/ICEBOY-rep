import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../lib/api';
import { assetUrl } from '../lib/format';

const INTERVAL_MS = 3500;
const handleLabel = (h) => (h ? (h.startsWith('@') ? h : `@${h}`) : '');

// Homepage strip of gallery posts. Advances one picture at a time and loops back to the start.
// Pauses while hovered, focused or touched, when the tab is hidden, and never autoplays for reduced-motion users.
export default function GallerySlideshow() {
  const [posts, setPosts] = useState([]);
  const [paused, setPaused] = useState(false);
  const trackRef = useRef(null);

  useEffect(() => {
    api
      .get('/gallery')
      .then((r) => setPosts(r.data.posts))
      .catch(() => setPosts([]));
  }, []);

  const step = useCallback((dir) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.firstElementChild;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const width = (card?.getBoundingClientRect().width || track.clientWidth) + gap;
    const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
    const atStart = track.scrollLeft <= 4;
    if (dir > 0 && atEnd) track.scrollTo({ left: 0, behavior: 'smooth' });
    else if (dir < 0 && atStart) track.scrollTo({ left: track.scrollWidth, behavior: 'smooth' });
    else track.scrollBy({ left: dir * width, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (paused || posts.length < 2) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => {
      if (!document.hidden) step(1);
    }, INTERVAL_MS);
    return () => clearInterval(t);
  }, [paused, posts.length, step]);

  if (!posts.length) return null;

  return (
    <section className="pt-24 sm:pt-32" aria-roledescription="carousel" aria-label="ICE BOY gallery">
      <div className="container-x mb-10 flex items-end justify-between gap-4">
        <div>
          <h2 className="h-section">As Worn By You</h2>
          <p className="mt-2 text-[13px] text-muted">Tag ICE BOY to be featured. Tap a picture to see the post.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/gallery" className="mr-2 hidden text-[12px] uppercase tracking-luxe text-muted hover:text-ink sm:inline">View gallery</Link>
          <button onClick={() => step(-1)} className="grid h-10 w-10 place-items-center rounded-full border border-line text-ink transition-colors hover:border-ink" aria-label="Previous pictures">
            <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button onClick={() => step(1)} className="grid h-10 w-10 place-items-center rounded-full border border-line text-ink transition-colors hover:border-ink" aria-label="Next pictures">
            <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        onTouchStart={() => setPaused(true)}
        className="no-scrollbar container-x flex snap-x snap-mandatory scroll-px-5 gap-2 sm:scroll-px-8 lg:scroll-px-12 overflow-x-auto scroll-smooth sm:gap-3"
      >
        {posts.map((p, i) => (
          <a
            key={p.id}
            href={p.linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${i + 1} of ${posts.length}: ${p.handle ? `view ${handleLabel(p.handle)}'s post` : 'view the original post'}`}
            className="group relative block aspect-[4/5] w-[70%] shrink-0 snap-start overflow-hidden bg-stone sm:w-[40%] md:w-[30%] lg:w-[calc((100%-3*0.75rem)/4)]"
          >
            <img src={assetUrl(p.imageUrl)} alt={p.handle ? `ICE BOY worn by ${handleLabel(p.handle)}` : 'ICE BOY customer photo'} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 p-3 text-white sm:p-4">
              <span className="truncate text-[12px] tracking-wide [text-shadow:0_1px_6px_rgba(0,0,0,0.4)]">{handleLabel(p.handle) || 'View post'}</span>
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/90 text-ink transition-transform group-hover:-translate-y-0.5">
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
              </span>
            </div>
          </a>
        ))}
      </div>

      <div className="mt-8 text-center sm:hidden">
        <Link to="/gallery" className="text-[12px] uppercase tracking-luxe text-muted underline underline-offset-[6px] hover:text-ink">View gallery</Link>
      </div>
    </section>
  );
}
