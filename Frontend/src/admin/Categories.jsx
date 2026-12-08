import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { api, errorMessage, fieldErrors } from '../lib/api';
import { refreshCategories } from '../lib/categories';
import { useToast } from '../context/ToastContext';
import { EmptyState, ErrorState, PageLoader } from '../components/ui';
import { AdminHeader } from './AdminLayout';

export default function Categories() {
  const toast = useToast();
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState('');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null); // { id, name }

  const load = () => {
    setError(null);
    api
      .get('/admin/categories')
      .then((r) => setList(r.data.categories))
      .catch((e) => setError(errorMessage(e)));
  };
  useEffect(load, []);

  // Every change returns the fresh list; also refresh the storefront menus.
  const apply = (r, message) => {
    setList(r.data.categories);
    refreshCategories();
    if (message) toast(message);
  };

  const add = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) return setNameError('Enter a category name.');
    setAdding(true);
    setNameError('');
    try {
      apply(await api.post('/admin/categories', { name: name.trim() }), `“${name.trim()}” added`);
      setName('');
    } catch (err) {
      setNameError(fieldErrors(err).name || errorMessage(err));
    } finally {
      setAdding(false);
    }
  };

  const rename = async () => {
    if (!editing || editing.name.trim().length < 2) return;
    try {
      apply(await api.put(`/admin/categories/${editing.id}`, { name: editing.name.trim() }), 'Category renamed');
      setEditing(null);
    } catch (err) {
      toast(errorMessage(err), { type: 'error' });
    }
  };

  const move = async (i, d) => {
    const ids = list.map((c) => c.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    setList(ids.map((id) => list.find((c) => c.id === id)));
    try {
      apply(await api.put('/admin/categories-order', { ids }));
    } catch (err) {
      toast(errorMessage(err), { type: 'error' });
      load();
    }
  };

  const remove = async (c) => {
    const warn = c.productCount
      ? `\n\n${c.productCount} product${c.productCount === 1 ? '' : 's'} in it will NOT be deleted – they become uncategorised and stay in the shop under “All”.`
      : '';
    if (!window.confirm(`Delete the category “${c.name}”?${warn}`)) return;
    try {
      apply(await api.delete(`/admin/categories/${c.id}`), 'Category deleted');
    } catch (err) {
      toast(errorMessage(err), { type: 'error' });
    }
  };

  return (
    <>
      <AdminHeader title="Categories" subtitle="The category tabs shown in the shop. Add new ones as your range grows." />

      <form onSubmit={add} className="card mb-6 flex flex-wrap items-start gap-3 p-4" noValidate>
        <div className="min-w-[220px] flex-1">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New category, e.g. Hoodies" className={`input ${nameError ? 'input-error' : ''}`} aria-label="New category name" />
          {nameError && <p className="mt-1.5 text-xs text-red-600">{nameError}</p>}
        </div>
        <button disabled={adding} className="btn-primary btn-sm h-[46px]"><Plus className="h-4 w-4" /> Add category</button>
      </form>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !list ? (
        <PageLoader />
      ) : list.length === 0 ? (
        <EmptyState title="No categories yet" text="Add your first category above." />
      ) : (
        <div className="card divide-y divide-line">
          {list.map((c, i) => (
            <div key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="flex flex-col">
                <button onClick={() => move(i, -1)} disabled={i === 0} className="rounded p-0.5 text-muted hover:text-navy disabled:opacity-25" aria-label={`Move ${c.name} up`}><ArrowUp className="h-3.5 w-3.5" /></button>
                <button onClick={() => move(i, 1)} disabled={i === list.length - 1} className="rounded p-0.5 text-muted hover:text-navy disabled:opacity-25" aria-label={`Move ${c.name} down`}><ArrowDown className="h-3.5 w-3.5" /></button>
              </div>

              <div className="min-w-0 flex-1">
                {editing?.id === c.id ? (
                  <div className="flex items-center gap-2">
                    <input
                      autoFocus
                      value={editing.name}
                      onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') rename();
                        if (e.key === 'Escape') setEditing(null);
                      }}
                      className="input max-w-xs py-2"
                      aria-label="Category name"
                    />
                    <button onClick={rename} className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50" aria-label="Save name"><Check className="h-4 w-4" /></button>
                    <button onClick={() => setEditing(null)} className="rounded-lg p-2 text-muted hover:bg-frost" aria-label="Cancel"><X className="h-4 w-4" /></button>
                  </div>
                ) : (
                  <>
                    <p className="font-semibold text-navy">{c.name}</p>
                    <p className="text-xs text-muted">/shop/{c.slug} · {c.productCount} product{c.productCount === 1 ? '' : 's'}</p>
                  </>
                )}
              </div>

              {editing?.id !== c.id && (
                <div className="flex gap-1">
                  <Link to={`/shop/${c.slug}`} target="_blank" className="rounded-lg px-3 py-2 text-xs text-muted hover:bg-frost hover:text-navy">View</Link>
                  <button onClick={() => setEditing({ id: c.id, name: c.name })} className="rounded-lg p-2 text-muted hover:bg-frost hover:text-navy" aria-label={`Rename ${c.name}`}><Pencil className="h-4 w-4" /></button>
                  <button onClick={() => remove(c)} className="rounded-lg p-2 text-muted hover:bg-red-50 hover:text-red-600" aria-label={`Delete ${c.name}`}><Trash2 className="h-4 w-4" /></button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <p className="mt-4 text-xs text-muted">Use the arrows to change the order the tabs appear in the shop. Assign products to a category when adding or editing a product.</p>
    </>
  );
}
