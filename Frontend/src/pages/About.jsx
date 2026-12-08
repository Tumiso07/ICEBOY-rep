import { Link } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';
import { assetUrl } from '../lib/format';
import { Logo } from '../components/ui';

// All copy on this page is editable in Admin → Store settings → About page.
export default function About() {
  const { about } = useSettings();

  return (
    <>
      <section className="container-x pt-20 text-center sm:pt-28">
        <p className="eyebrow">About ICE BOY</p>
        <h1 className="mx-auto mt-6 max-w-3xl font-display text-3xl uppercase leading-tight tracking-luxe sm:text-5xl text-balance">{about.headline}</h1>
        <p className="mx-auto mt-8 max-w-xl text-[15px] leading-8 text-ink/75">{about.intro}</p>
      </section>

      <section className="container-x pt-20 sm:pt-28">
        <div className="aspect-[16/9] bg-stone">
          {about.image ? (
            <img src={assetUrl(about.image)} alt="ICE BOY" className="h-full w-full object-cover" />
          ) : (
            <div className="grid h-full place-items-center">
              <Logo className="h-16 sm:h-24" />
            </div>
          )}
        </div>
      </section>

      <section className="container-x grid gap-10 pt-24 sm:pt-32 lg:grid-cols-12">
        <h2 className="h-section lg:col-span-4">Our story</h2>
        <div className="space-y-6 text-[15px] leading-8 text-ink/80 lg:col-span-7 lg:col-start-6">
          {String(about.story || '')
            .split(/\n\s*\n/)
            .map((para, i) => <p key={i}>{para}</p>)}
        </div>
      </section>

      {about.values?.length > 0 && (
        <section className="container-x pt-24 sm:pt-32">
          <div className="grid gap-12 border-t border-line pt-16 sm:grid-cols-3">
            {about.values.map((v, i) => (
              <div key={i}>
                <h3 className="text-[12px] uppercase tracking-luxe">{v.title}</h3>
                <p className="mt-4 text-[14px] leading-7 text-muted">{v.text}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="container-x pt-24 text-center sm:pt-32">
        <p className="eyebrow">Vision</p>
        <p className="mx-auto mt-8 max-w-3xl font-display text-xl font-light leading-relaxed sm:text-2xl">{about.vision}</p>
        <Link to="/shop" className="btn-dark mt-12">Discover the collection</Link>
      </section>
    </>
  );
}
