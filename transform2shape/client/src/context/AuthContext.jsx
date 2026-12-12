import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/endpoints.js';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { user: u } = await authApi.me();
        if (alive) setUser(u);
      } catch {
        try {
          const { user: u } = await authApi.refresh();
          if (alive) setUser(u);
        } catch { if (alive) setUser(null); }
      } finally { if (alive) setLoading(false); }
    })();
    const onLogout = () => setUser(null);
    window.addEventListener('t2s:logout', onLogout);
    return () => { alive = false; window.removeEventListener('t2s:logout', onLogout); };
  }, []);

  const login = useCallback(async (d) => { const r = await authApi.login(d); setUser(r.user); return r.user; }, []);
  const register = useCallback(async (d) => { const r = await authApi.register(d); setUser(r.user); return r.user; }, []);
  const logout = useCallback(async () => { try { await authApi.logout(); } finally { setUser(null); } }, []);

  const value = useMemo(() => ({ user, setUser, loading, login, register, logout }), [user, loading, login, register, logout]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
