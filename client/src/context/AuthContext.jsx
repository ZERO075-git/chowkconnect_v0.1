import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, setAccessToken } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const hydrateSession = useCallback(async () => {
    const savedRefresh = window.sessionStorage.getItem('cc_rt');
    if (!savedRefresh) {
      setLoading(false);
      return;
    }

    try {
      const refreshed = await authApi.refresh(savedRefresh);
      const { accessToken, refreshToken } = refreshed.data;
      setAccessToken(accessToken);
      if (refreshToken) {
        window.sessionStorage.setItem('cc_rt', refreshToken);
      }
      const meRes = await authApi.me();
      setUser(meRes.data.user);
      setProfile(meRes.data.profile);
    } catch {
      setAccessToken(null);
      window.sessionStorage.removeItem('cc_rt');
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    hydrateSession();
  }, [hydrateSession]);

  const completeLogin = useCallback((authData) => {
    setAccessToken(authData.accessToken);
    if (authData.refreshToken) {
      window.sessionStorage.setItem('cc_rt', authData.refreshToken);
    }
    setUser(authData.user);
    setProfile(authData.profile || null);
  }, []);

  const refreshMe = useCallback(async () => {
    const res = await authApi.me();
    setUser(res.data.user);
    setProfile(res.data.profile);
    return res.data;
  }, []);

  const logout = useCallback(async () => {
    const savedRefresh = window.sessionStorage.getItem('cc_rt');
    try {
      await authApi.logout(savedRefresh);
    } catch {
      // Clear local session even if server unreachable
    }
    setAccessToken(null);
    window.sessionStorage.removeItem('cc_rt');
    setUser(null);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        setProfile,
        loading,
        isAuthenticated: Boolean(user),
        completeLogin,
        refreshMe,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
