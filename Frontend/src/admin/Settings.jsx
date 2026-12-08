import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Plus, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { assetUrl } from '../lib/format';
import { useToast } from '../context/ToastContext';
import { useSettings } from '../context/SettingsContext';
import { ErrorState, Field, PageLoader, Spinner } from '../components/ui';
import { AdminHeader } from './AdminLayout';
import { Toggle } from './Products';

const TABS = [
  ['contact', 'Contact details'],
  ['socials', 'Social media'],
  ['home', 'Homepage'],
  ['about', 'About page'],
  ['shipping', 'Shipping'],
];

function ImageSetting({ value, onChange }) {
  const ref = useRef(null);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const upload = async (file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('images', file);
    setBusy(true);
    try {
      const r = await api.post('/admin/uploads', fd, { timeout: 120000 });
      onChange(r.data.images[0].url);
    } catch (e) {
      toast(errorMessage(e), { type: 'error' });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex items-center gap-4">
      <div className="grid h-24 w-40 place-items-center overflow-hidden rounded-xl bg-frost">
        {value ? <img src={assetUrl(value)} alt="" className="h-full w-full object-cover" /> : <span className="text-xs text-muted">Default design</span>}
      </div>
      <div className="flex flex-col gap-2">
        <button type="button" onClick={() => ref.current?.click()} disabled={busy} className="btn-outline btn-sm">{busy ? <Spinner className="h-4 w-4" /> : <ImagePlus className="h-4 w-4" />} Upload</button>
        {value && <button type="button" onClick={() => onChange('')} className="text-xs text-muted hover:text-red-600">Remove</button>}
      </div>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp,image/avif" hidden onChange={(e) => upload(e.target.files?.[0])} />
    </div>
  );
}

export default function Settings() {
  const toast = useToast();
  const { refresh } = useSettings();
  const [tab, setTab] = useState('contact');
  const [all, setAll] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/admin/settings').then((r) => setAll(r.data.settings)).catch((e) => setError(errorMessage(e)));
  }, []);

  if (error) return <ErrorState message={error} />;
  if (!all) return <PageLoader />;

  const v = all[tab];
  const set = (k, val) => setAll((a) => ({ ...a, [tab]: { ...a[tab], [k]: val } }));
  const setShip = (method, k, val) => setAll((a) => ({ ...a, shipping: { ...a.shipping, [method]: { ...a.shipping[method], [k]: val } } }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      let payload = v;
      if (tab === 'shipping') {
        // Rand → cents
        const c = (r) => Math.round(Number(r || 0) * 100);
        payload = {
          ...v,
          standard: { ...v.standard, price: c(v.standard.priceR ?? v.standard.price / 100) },
          express: { ...v.express, price: c(v.express.priceR ?? v.express.price / 100) },
          collect: { ...v.collect, price: c(v.collect.priceR ?? v.collect.price / 100) },
          freeShippingThreshold: c(v.freeR ?? v.freeShippingThreshold / 100),
        };
        for (const m of ['standard', 'express', 'collect']) delete payload[m].priceR;
        delete payload.freeR;
      }
      const r = await api.put(`/admin/settings/${tab}`, payload);
      setAll((a) => ({ ...a, [tab]: r.data.value }));
      refresh();
      toast('Settings saved – changes are live on the store');
    } catch (err) {
      toast(errorMessage(err), { type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const text = (k, label, props = {}) => (
    <Field label={label} hint={props.hint}>
      {props.rows ? <textarea rows={props.rows} value={v[k] || ''} onChange={(e) => set(k, e.target.value)} className="input" /> : <input value={v[k] || ''} onChange={(e) => set(k, e.target.value)} className="input" placeholder={props.placeholder} />}
    </Field>
  );

  return (
    <>
      <AdminHeader title="Store settings" subtitle="Update contact details, social links and page content. Changes go live immediately." />
      <div className="mb-6 flex flex-wrap gap-2">
        {TABS.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-wider transition ${tab === k ? 'bg-navy text-white' : 'bg-white text-ink/70 hover:text-navy'}`}>{l}</button>
        ))}
      </div>

      <form onSubmit={save} className="card max-w-3xl space-y-5 p-6">
        {tab === 'contact' && (
          <>
            {text('email', 'Business email')}
            {text('phone', 'Phone number', { placeholder: '+27 71 234 5678' })}
            {text('whatsapp', 'WhatsApp number', { hint: 'International format without + or spaces, e.g. 27712345678' })}
            {text('address', 'Location / address')}
            {text('hours', 'Business hours')}
          </>
        )}
        {tab === 'socials' && (
          <>
            {['instagram', 'facebook', 'tiktok', 'x', 'youtube'].map((k) => (
              <div key={k}>{text(k, k === 'x' ? 'X (Twitter)' : k[0].toUpperCase() + k.slice(1), { placeholder: 'https://…', hint: 'Leave blank to hide' })}</div>
            ))}
          </>
        )}
        {tab === 'home' && (
          <>
            <Field label="Hero background image" hint="One large, high-quality streetwear photograph (landscape, at least 2000px wide). Until one is uploaded, the homepage shows a featured product on a neutral background.">
              <ImageSetting value={v.heroImage} onChange={(url) => set('heroImage', url)} />
            </Field>
            {text('brandIntro', 'Brand introduction', { rows: 4, hint: 'One or two sentences shown near the bottom of the homepage.' })}
          </>
        )}
        {tab === 'about' && (
          <>
            {text('headline', 'Headline')}
            {text('intro', 'Intro', { rows: 2 })}
            {text('story', 'Our story', { rows: 6, hint: 'Separate paragraphs with a blank line.' })}
            {text('vision', 'Vision', { rows: 3 })}
            <Field label="Feature image (optional)"><ImageSetting value={v.image} onChange={(url) => set('image', url)} /></Field>
            <div>
              <p className="label">Brand values</p>
              <div className="space-y-3">
                {(v.values || []).map((val, i) => (
                  <div key={i} className="flex gap-2">
                    <input value={val.title} onChange={(e) => set('values', v.values.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} className="input w-1/3" placeholder="Title" />
                    <input value={val.text} onChange={(e) => set('values', v.values.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} className="input flex-1" placeholder="Description" />
                    <button type="button" onClick={() => set('values', v.values.filter((_, j) => j !== i))} className="rounded-lg p-2 text-muted hover:text-red-600" aria-label="Remove value"><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
                {(v.values || []).length < 6 && <button type="button" onClick={() => set('values', [...(v.values || []), { title: '', text: '' }])} className="btn-outline btn-sm"><Plus className="h-4 w-4" /> Add value</button>}
              </div>
            </div>
          </>
        )}
        {tab === 'shipping' && (
          <>
            {[['standard', 'Standard'], ['express', 'Express'], ['collect', 'Collect']].map(([m, l]) => (
              <div key={m} className="rounded-2xl border border-line p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="font-semibold text-navy">{l}</p>
                  {m === 'collect' && <span className="flex items-center gap-2 text-sm">Enabled <Toggle checked={v.collect.enabled !== false} onChange={(x) => setShip('collect', 'enabled', x)} label="Collect enabled" /></span>}
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="Label"><input value={v[m].label} onChange={(e) => setShip(m, 'label', e.target.value)} className="input py-2" /></Field>
                  <Field label="Delivery time"><input value={v[m].eta} onChange={(e) => setShip(m, 'eta', e.target.value)} className="input py-2" /></Field>
                  <Field label="Price (R)"><input type="number" min="0" step="0.01" value={v[m].priceR ?? (v[m].price / 100).toFixed(2)} onChange={(e) => setShip(m, 'priceR', e.target.value)} className="input py-2" /></Field>
                </div>
              </div>
            ))}
            <Field label="Free standard delivery from (R)" hint="Set to 0 to disable free delivery.">
              <input type="number" min="0" step="1" value={v.freeR ?? (v.freeShippingThreshold / 100).toFixed(0)} onChange={(e) => set('freeR', e.target.value)} className="input" />
            </Field>
          </>
        )}
        <button disabled={saving} className="btn-primary btn-sm">{saving && <Spinner className="h-4 w-4" />} Save changes</button>
      </form>
    </>
  );
}
