import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';

const SettingsContext = createContext(null);

// Safe fallbacks so the site renders even before the API responds.
const FALLBACK = {
  contact: { email: '', phone: '', whatsapp: '', address: '', hours: '' },
  socials: {},
  home: { heroImage: '', brandIntro: '' },
  about: { headline: '', intro: '', story: '', vision: '', values: [], image: '' },
  shipping: null,
};

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(FALLBACK);
  const [provinces, setProvinces] = useState([]);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(
    () =>
      api
        .get('/settings')
        .then((r) => {
          setSettings({ ...FALLBACK, ...r.data.settings });
          setProvinces(r.data.provinces || []);
        })
        .catch(() => {})
        .finally(() => setLoaded(true)),
    []
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  return <SettingsContext.Provider value={{ ...settings, provinces, loaded, refresh }}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext);
