import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, TOKEN_KEY } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
    setUser(null);
  }, []);

  useEffect(() => {
    let token = null;
    try {
      token = localStorage.getItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
    if (!token) return setLoading(false);
    api
      .get('/auth/me')
      .then((r) => setUser(r.data.user))
      .catch(() => logout())
      .finally(() => setLoading(false));
  }, [logout]);

  useEffect(() => {
    const onLogout = () => setUser(null);
    window.addEventListener('iceboy:logout', onLogout);
    return () => window.removeEventListener('iceboy:logout', onLogout);
  }, []);

  const handleAuth = ({ token, user }) => {
    localStorage.setItem(TOKEN_KEY, token);
    setUser(user);
    return user;
  };

  const login = async (email, password) => handleAuth((await api.post('/auth/login', { email, password })).data);
  // Registration no longer signs in: it returns { needsVerification, email, resendIn } and emails a code.
  const register = async (data) => (await api.post('/auth/register', data)).data;
  const verifyEmail = async (email, code) => handleAuth((await api.post('/auth/verify-email', { email, code })).data);
  const resendCode = async (email) => (await api.post('/auth/resend-verification', { email })).data;

  return (
    <AuthContext.Provider value={{ user, loading, login, register, verifyEmail, resendCode, logout, setUser, isAdmin: user?.role === 'ADMIN' }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
