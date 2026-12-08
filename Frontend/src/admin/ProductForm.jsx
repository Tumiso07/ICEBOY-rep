import { useEffect, useRef, useState } from 'react';
import { useCategories } from '../lib/categories';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ImagePlus, Plus, Star, Trash2, X } from 'lucide-react';
import { api, errorMessage, fieldErrors } from '../lib/api';
import { assetUrl } from '../lib/format';
import { useToast } from '../context/ToastContext';
import { ErrorState, Field, PageLoader, Spinner } from '../components/ui';
import { AdminHeader } from './AdminLayout';
import { Toggle } from './Products';

const PRESET_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];
const BRAND_COLORS = [
  { name: 'Navy', hex: '#244783' },
  { name: 'Ice Blue', hex: '#368DB4' },
  { name: 'Teal', hex: '#398EAA' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Black', hex: '#15181D' },
];

const EMPTY = {
  name: '', slug: '', description: '', price: '', compareAt: '', categoryId: '', gender: 'UNISEX',
  colors: [], sizes: ['S', 'M', 'L', 'XL', 'XXL'], stock: 0, isFeatured: false, isNewArrival: true, isActive: true, images: [],
};

export default function ProductForm() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const toast = useToast();
  const fileRef = useRef(null);
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState({});
  const [newColor, setNewColor] = useState({ name: '', hex: '#244783' });
  const [customSize, setCustomSize] = useState('');
  const categories = useCategories() || [];

  useEffect(() => {
    if (isNew) return;
    api
      .get(`/admin/products/${id}`)
      .then(({ data: { product: p } }) =>
        setForm({
          ...p,
          price: (p.price / 100).toFixed(2),
          compareAt: p.compareAt ? (p.compareAt / 100).toFixed(2) : '',
          categoryId: p.categoryId ? String(p.categoryId) : '',
          images: p.images.map((i) => ({ url: i.url, publicId: i.publicId })),
        })
      )
      .catch((e) => setLoadError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [id, isNew]);

  if (loading) return <PageLoader />;
  if (loadError) return <ErrorState message={loadError} />;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const upload = async (files) => {
    if (!files?.length) return;
    const fd = new FormData();
    [...files].slice(0, 8).forEach((f) => fd.append('images', f));
    setUploading(true);
    try {
      const r = await api.post('/admin/uploads', fd, { timeout: 120000 });
      set('images', [...form.images, ...r.data.images]);
    } catch (e) {
      toast(errorMessage(e), { type: 'error' });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const makePrimary = (i) => set('images', [form.images[i], ...form.images.filter((_, j) => j !== i)]);
  const removeImage = (i) => set('images', form.images.filter((_, j) => j !== i));

  const addColor = (c) => {
    if (!c.name.trim() || form.colors.some((x) => x.name.toLowerCase() === c.name.trim().toLowerCase())) return;
    set('colors', [...form.colors, { name: c.name.trim(), hex: c.hex.toUpperCase() }]);
    setNewColor({ name: '', hex: '#244783' });
  };
  const toggleSize = (s) => set('sizes', form.sizes.includes(s) ? form.sizes.filter((x) => x !== s) : [...form.sizes, s].sort((a, b) => PRESET_SIZES.indexOf(a) - PRESET_SIZES.indexOf(b)));

  const save = async (e) => {
    e.preventDefault();
    const v = {};
    if (form.name.trim().length < 2) v.name = 'Name is required.';
    if (form.description.trim().length < 10) v.description = 'Add a description (at least 10 characters).';
    if (!(Number(form.price) > 0)) v.price = 'Enter a price greater than 0.';
    if (form.compareAt && Number(form.compareAt) <= Number(form.price)) v.compareAt = 'Compare-at price should be higher than the price.';
    setErrors(v);
    if (Object.keys(v).length) return toast('Please fix the highlighted fields.', { type: 'error' });

    setSaving(true);
    const payload = {
      name: form.name, slug: form.slug || '', description: form.description, price: Number(form.price),
      compareAt: form.compareAt ? Number(form.compareAt) : null, categoryId: form.categoryId ? Number(form.categoryId) : null,
      gender: form.gender, colors: form.colors,
      sizes: form.sizes, stock: Number(form.stock) || 0, isFeatured: form.isFeatured, isNewArrival: form.isNewArrival,
      isActive: form.isActive, images: form.images,
    };
    try {
      if (isNew) await api.post('/admin/products', payload);
      else await api.put(`/admin/products/${id}`, payload);
      toast(isNew ? 'Product created' : 'Product saved');
      navigate('/admin/products');
    } catch (err) {
      setErrors(fieldErrors(err));
      toast(errorMessage(err), { type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} noValidate>
      <Link to="/admin/products" className="mb-4 inline-flex items-center gap-2 text-sm text-muted hover:text-navy"><ArrowLeft className="h-4 w-4" /> Products</Link>
      <AdminHeader title={isNew ? 'Add product' : 'Edit product'} subtitle={isNew ? 'Create a new item for the store.' : form.name}>
        <button disabled={saving || uploading} className="btn-primary btn-sm">{saving && <Spinner className="h-4 w-4" />} Save product</button>
      </AdminHeader>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <section className="card space-y-4 p-6">
            <Field label="Product name" error={errors.name}><input value={form.name} onChange={(e) => set('name', e.target.value)} className={`input ${errors.name ? 'input-error' : ''}`} /></Field>
            <Field label="Description" error={errors.description}><textarea rows={5} value={form.description} onChange={(e) => set('description', e.target.value)} className={`input ${errors.description ? 'input-error' : ''}`} /></Field>
            <Field label="URL slug (optional)" hint="Leave blank to generate from the name."><input value={form.slug} onChange={(e) => set('slug', e.target.value)} className="input" placeholder="essential-logo-tee" /></Field>
          </section>

          <section className="card p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-semibold text-navy">Images</h2>
              <span className="text-xs text-muted">JPG, PNG, WEBP · max 5 MB each · first image is the main photo</span>
            </div>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5">
              {form.images.map((img, i) => (
                <div key={img.url} className="group relative overflow-hidden rounded-xl bg-frost">
                  <img src={assetUrl(img.url)} alt="" className="aspect-[4/5] w-full object-cover" />
                  {i === 0 && <span className="chip absolute left-1.5 top-1.5 bg-navy text-white">Main</span>}
                  <div className="absolute inset-x-1.5 bottom-1.5 flex justify-end gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                    {i !== 0 && <button type="button" onClick={() => makePrimary(i)} className="rounded-lg bg-white p-1.5 text-navy shadow" aria-label="Make main image"><Star className="h-3.5 w-3.5" /></button>}
                    <button type="button" onClick={() => removeImage(i)} className="rounded-lg bg-white p-1.5 text-red-600 shadow" aria-label="Remove image"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
              ))}
              <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="flex aspect-[4/5] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line text-muted transition hover:border-ice hover:text-ice">
                {uploading ? <Spinner className="h-6 w-6" /> : <ImagePlus className="h-6 w-6" />}
                <span className="text-xs font-semibold">{uploading ? 'Uploading…' : 'Upload'}</span>
              </button>
            </div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={(e) => upload(e.target.files)} />
            <p className="mt-3 text-xs text-muted">Tip: upload one image per colour in the same order as the colours below – the product page switches images when a colour is picked.</p>
          </section>

          <section className="card p-6">
            <h2 className="mb-4 font-semibold text-navy">Colours</h2>
            <div className="flex flex-wrap gap-2">
              {form.colors.map((c) => (
                <span key={c.name} className="flex items-center gap-2 rounded-full border border-line py-1 pl-1 pr-2 text-sm">
                  <span className="h-6 w-6 rounded-full ring-1 ring-black/10" style={{ background: c.hex }} />
                  {c.name}
                  <button type="button" onClick={() => set('colors', form.colors.filter((x) => x.name !== c.name))} className="text-muted hover:text-red-600" aria-label={`Remove ${c.name}`}><X className="h-3.5 w-3.5" /></button>
                </span>
              ))}
              {form.colors.length === 0 && <p className="text-sm text-muted">No colours yet.</p>}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <input type="color" value={newColor.hex} onChange={(e) => setNewColor({ ...newColor, hex: e.target.value })} className="h-10 w-12 cursor-pointer rounded-lg border border-line" aria-label="Colour" />
              <input value={newColor.name} onChange={(e) => setNewColor({ ...newColor, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addColor(newColor))} placeholder="Colour name, e.g. Navy" className="input w-48 py-2" />
              <button type="button" onClick={() => addColor(newColor)} className="btn-outline btn-sm"><Plus className="h-4 w-4" /> Add</button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <span className="text-muted">Quick add:</span>
              {BRAND_COLORS.filter((b) => !form.colors.some((c) => c.name === b.name)).map((b) => (
                <button type="button" key={b.name} onClick={() => addColor(b)} className="flex items-center gap-1.5 rounded-full bg-frost px-2 py-1 hover:bg-navy-50">
                  <span className="h-3 w-3 rounded-full ring-1 ring-black/10" style={{ background: b.hex }} /> {b.name}
                </button>
              ))}
            </div>
          </section>

          <section className="card p-6">
            <h2 className="mb-1 font-semibold text-navy">Sizes</h2>
            <p className="mb-4 text-xs text-muted">Leave empty for one-size items such as caps and hats.</p>
            <div className="flex flex-wrap gap-2">
              {[...new Set([...PRESET_SIZES, ...form.sizes])].map((s) => (
                <button type="button" key={s} onClick={() => toggleSize(s)} className={`min-w-[3rem] rounded-xl border px-3 py-2 text-sm font-semibold transition ${form.sizes.includes(s) ? 'border-navy bg-navy text-white' : 'border-line text-navy hover:border-navy'}`}>{s}</button>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <input value={customSize} onChange={(e) => setCustomSize(e.target.value)} placeholder="Custom size, e.g. S/M" className="input w-48 py-2" />
              <button type="button" onClick={() => { if (customSize.trim() && !form.sizes.includes(customSize.trim())) set('sizes', [...form.sizes, customSize.trim()]); setCustomSize(''); }} className="btn-outline btn-sm">Add</button>
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="card space-y-4 p-6">
            <h2 className="font-semibold text-navy">Pricing (ZAR)</h2>
            <Field label="Price" error={errors.price}><input type="number" step="0.01" min="0" value={form.price} onChange={(e) => set('price', e.target.value)} className={`input ${errors.price ? 'input-error' : ''}`} placeholder="449.00" /></Field>
            <Field label="Compare-at price (optional)" error={errors.compareAt} hint="Shows as a sale with the old price crossed out."><input type="number" step="0.01" min="0" value={form.compareAt ?? ''} onChange={(e) => set('compareAt', e.target.value)} className="input" /></Field>
          </section>

          <section className="card space-y-4 p-6">
            <h2 className="font-semibold text-navy">Organisation</h2>
            <Field label="Category" error={errors.categoryId} hint={<>Need a new one? <Link to="/admin/categories" className="link">Manage categories</Link></>}>
              <select value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)} className="input">
                <option value="">No category</option>
                {categories.map((c) => (
                  <option key={c.id} value={String(c.id)}>{c.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Shown under" hint="Unisex items appear under both Men and Women.">
              <div className="grid grid-cols-3 gap-2">
                {[['MEN', 'Men'], ['WOMEN', 'Women'], ['UNISEX', 'Unisex']].map(([v, l]) => (
                  <button type="button" key={v} onClick={() => set('gender', v)} aria-pressed={form.gender === v} className={`rounded-xl border px-3 py-2 text-sm font-semibold transition ${form.gender === v ? 'border-navy bg-navy text-white' : 'border-line text-navy hover:border-navy'}`}>{l}</button>
                ))}
              </div>
            </Field>
            <Field label="Stock quantity" hint="Total units available across all sizes/colours."><input type="number" min="0" value={form.stock} onChange={(e) => set('stock', e.target.value)} className="input" /></Field>
            {[
              ['isActive', 'Visible in store'],
              ['isFeatured', 'Featured on homepage'],
              ['isNewArrival', 'Mark as new arrival'],
            ].map(([k, l]) => (
              <div key={k} className="flex items-center justify-between text-sm"><span>{l}</span><Toggle checked={form[k]} onChange={(v) => set(k, v)} label={l} /></div>
            ))}
          </section>

          <button disabled={saving || uploading} className="btn-primary w-full">{saving && <Spinner className="h-4 w-4" />} Save product</button>
        </div>
      </div>
    </form>
  );
}
