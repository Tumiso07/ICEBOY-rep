import { useEffect, useState } from 'react';
import { api } from './api';

// Shop categories are managed in the admin. Shown instantly from cache, then refreshed in the background
// whenever a page using them mounts, so product counts never go stale.
let cache = null;
let inflight = null;
const listeners = new Set();

export function loadCategories(force = false) {
  if (cache && !force) return Promise.resolve(cache);
  if (!inflight) {
    inflight = api
      .get('/categories')
      .then((r) => {
        cache = r.data.categories;
        listeners.forEach((fn) => fn(cache));
        return cache;
      })
      .catch(() => cache || [])
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

// Call after the admin adds/renames/deletes a category so the storefront menus update.
export const refreshCategories = () => loadCategories(true);

export function useCategories() {
  const [categories, setCategories] = useState(cache);
  useEffect(() => {
    listeners.add(setCategories);
    loadCategories(true).then(setCategories);
    return () => listeners.delete(setCategories);
  }, []);
  return categories; // null while loading
}
