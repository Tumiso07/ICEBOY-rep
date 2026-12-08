import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ExternalLink, ImagePlus, Pencil, Plus, Trash2, X } from 'lucide-react';
import { api, errorMessage, fieldErrors } from '../lib/api';
import { assetUrl } from '../lib/format';
import { useToast } from '../context/ToastContext';
import { EmptyState, ErrorState, Field, PageLoader } from '../components/ui';
import { AdminHeader } from './AdminLayout';
import { Toggle } from './Products';

const EMPTY = { imageUrl: '', publicId: null, linkUrl: '', handle: '' };

// Accepts "instagram.com/p/…" without the scheme and adds https:// for the admin.
const normaliseUrl = (u) => {
  const t = u.trim();
  return t && !/^https?:\/\//i.test(t) ? `https://${t}` : t;
};

export default function Gallery() {
  const toast = useToast();
  const fileRef = useRef(null);
  const [posts, setPosts] = useState(null);
  const [error, setError] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = () => {
    setError(null);
    api
      .get('/admin/gallery')
      .then((r) => setPosts(r.data.posts))
      .catch((e) => setError(errorMessage(e)));
  };
  useEffect(load, []);

  const reset = () => {
    setForm(EMPTY);
    setEditingId(null);
    setErrors({});
  };

  const upload = async (file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('images', file);
    setUploading(true);
    try {
      const r = await api.post('/admin/uploads', fd, { timeout: 120000 });
      const img = r.data.images[0];
      setForm((f) => ({ ...f, imageUrl: img.url, publicId: img.publicId }));
      setErrors((e) => ({ ...e, imageUrl: undefined }));
    } catch (e) {
      toast(errorMessage(e), { type: 'error' });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const save = async (e) => {
    e.preventDefault();
    const linkUrl = normaliseUrl(form.linkUrl);
    const v = {};
    if (!form.imageUrl) v.imageUrl = 'Upload a picture.';
    try {
      if (!linkUrl) throw new Error();
      new URL(linkUrl);
    } catch {
      v.linkUrl = 'Paste the full link to the post or profile.';
    }
    setErrors(v);
    if (Object.keys(v).length) return;

    setSaving(true);
    const payload = { imageUrl: form.imageUrl, publicId: form.publicId, linkUrl, handle: form.handle.trim() };
    try {
      const r = editingId ? await api.put(`/admin/gallery/${editingId}`, payload) : await api.post('/admin/gallery', payload);
      setPosts(r.data.posts);
      toast(editingId ? 'Post updated' : 'Added to the gallery');
      reset();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast(errorMessage(err), { type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const edit = (p) => {
    setEditingId(p.id);
    setForm({ imageUrl: p.imageUrl, publicId: p.publicId, linkUrl: p.linkUrl, handle: p.handle || '' });
    setErrors({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggle = async (p, isActive) => {
    setPosts((list) => list.map((x) => (x.id === p.id ? { ...x, isActive } : x)));
    try {
      setPosts((await api.put(`/admin/gallery/${p.id}`, { isActive })).data.posts);
    } catch (err) {
      toast(errorMessage(err), { type: 'error' });
      load();
    }
  };

  const move = async (i, d) => {
    const ids = posts.map((p) => p.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    setPosts(ids.map((id) => posts.find((p) => p.id === id)));
    try {
      setPosts((await api.put('/admin/gallery-order', { ids })).data.posts);
    } catch (err) {
      toast(errorMessage(err), { type: 'error' });
      load();
    }
  };

  const remove = async (p) => {
    if (!window.confirm('Remove this picture from the gallery? This cannot be undone.')) return;
    try {
      setPosts((await api.delete(`/admin/gallery/${p.id}`)).data.posts);
      if (editingId === p.id) reset();
      toast('Removed from the gallery');
    } catch (err) {
      toast(errorMessage(err), { type: 'error' });
    }
  };

  return (
    <>
      <AdminHeader title="Gallery" subtitle="Pictures shown on the Gallery page. Each one opens the social media post or profile you link to." />

      <form onSubmit={save} className="card mb-8 grid gap-6 p-6 md:grid-cols-[180px_1fr]" noValidate>
        <div>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className={`relative flex aspect-[4/5] w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed text-muted transition hover:border-ice hover:text-ice ${errors.imageUrl ? 'border-red-300' : 'border-line'}`}
          >
            {form.imageUrl ? (
              <>
                <img src={assetUrl(form.imageUrl)} alt="" className="absolute inset-0 h-full w-full object-cover" />
                <span className="absolute bottom-2 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-navy">{uploading ? 'Uploading…' : 'Change picture'}</span>
              </>
            ) : (
              <>
                <ImagePlus className="h-6 w-6" />
                <span className="text-xs font-semibold">{uploading ? 'Uploading…' : 'Upload picture'}</span>
              </>
            )}
          </button>
          {errors.imageUrl && <p className="mt-1.5 text-xs text-red-600">{errors.imageUrl}</p>}
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" hidden onChange={(e) => upload(e.target.files?.[0])} />
        </div>

        <div className="space-y-4">
          <h2 className="font-semibold text-navy">{editingId ? 'Edit post' : 'Add a post'}</h2>
          <Field label="Link to the post or profile" error={errors.linkUrl} hint="Where people go when they click the picture, e.g. https://www.instagram.com/p/… or https://www.tiktok.com/@name">
            <input value={form.linkUrl} onChange={(e) => setForm({ ...form, linkUrl: e.target.value })} placeholder="https://www.instagram.com/p/…" className={`input ${errors.linkUrl ? 'input-error' : ''}`} inputMode="url" />
          </Field>
          <Field label="Name or @handle (optional)" hint="Shown on the picture, e.g. @thabo.fits">
            <input value={form.handle} onChange={(e) => setForm({ ...form, handle: e.target.value })} placeholder="@username" className="input" maxLength={80} />
          </Field>
          <div className="flex flex-wrap gap-2 pt-1">
            <button disabled={saving || uploading} className="btn-primary btn-sm">{editingId ? 'Save changes' : <><Plus className="h-4 w-4" /> Add to gallery</>}</button>
            {(editingId || form.imageUrl || form.linkUrl) && (
              <button type="button" onClick={reset} className="btn-outline btn-sm"><X className="h-4 w-4" /> Cancel</button>
            )}
          </div>
        </div>
      </form>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !posts ? (
        <PageLoader />
      ) : posts.length === 0 ? (
        <EmptyState title="No gallery posts yet" text="Upload a picture and paste the link to the post to get started." />
      ) : (
        <>
          <p className="mb-3 text-xs text-muted">{posts.length} picture{posts.length === 1 ? '' : 's'} · shown in this order on the Gallery page</p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {posts.map((p, i) => (
              <div key={p.id} className={`card overflow-hidden ${editingId === p.id ? 'ring-2 ring-ice' : ''} ${p.isActive ? '' : 'opacity-60'}`}>
                <div className="relative">
                  <img src={assetUrl(p.imageUrl)} alt="" className="aspect-[4/5] w-full bg-frost object-cover" />
                  <div className="absolute left-2 top-2 flex gap-1">
                    <button onClick={() => move(i, -1)} disabled={i === 0} className="rounded-lg bg-white/90 p-1.5 text-navy shadow disabled:opacity-30" aria-label="Move earlier"><ArrowLeft className="h-3.5 w-3.5" /></button>
                    <button onClick={() => move(i, 1)} disabled={i === posts.length - 1} className="rounded-lg bg-white/90 p-1.5 text-navy shadow disabled:opacity-30" aria-label="Move later"><ArrowRight className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
                <div className="space-y-2 p-3">
                  <p className="truncate text-sm font-semibold text-navy">{p.handle || 'No handle'}</p>
                  <a href={p.linkUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 truncate text-xs text-muted hover:text-ice">
                    <ExternalLink className="h-3 w-3 shrink-0" /> <span className="truncate">{p.linkUrl.replace(/^https?:\/\/(www\.)?/, '')}</span>
                  </a>
                  <div className="flex items-center justify-between pt-1">
                    <label className="flex items-center gap-2 text-xs text-ink/70"><Toggle checked={p.isActive} onChange={(v) => toggle(p, v)} label="Visible" /> Visible</label>
                    <div className="flex gap-1">
                      <button onClick={() => edit(p)} className="rounded-lg p-1.5 text-muted hover:bg-frost hover:text-navy" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                      <button onClick={() => remove(p)} className="rounded-lg p-1.5 text-muted hover:bg-red-50 hover:text-red-600" aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
