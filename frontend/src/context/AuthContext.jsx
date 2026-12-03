import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api, { IS_FRONTEND_DEMO_ONLY } from '../api/client';
import {
  getInitialDemoSessionUser,
  runFrontendSimulatorTick,
} from '../demo/demoService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    if (IS_FRONTEND_DEMO_ONLY) {
      return getInitialDemoSessionUser();
    }
    const saved = localStorage.getItem('smartfarm_user');
    try {
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(!IS_FRONTEND_DEMO_ONLY);

  const refreshUser = useCallback(async () => {
    if (IS_FRONTEND_DEMO_ONLY) {
      const demoUser = getInitialDemoSessionUser();
      setUser(demoUser);
      setLoading(false);
      return;
    }

    const token = localStorage.getItem('smartfarm_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      setUser(res.data.user);
      localStorage.setItem('smartfarm_user', JSON.stringify(res.data.user));
    } catch {
      localStorage.removeItem('smartfarm_token');
      localStorage.removeItem('smartfarm_user');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Background browser demo simulator when demoModeEnabled is active
  useEffect(() => {
    if (!IS_FRONTEND_DEMO_ONLY || !user?.demoModeEnabled) return undefined;
    const intervalId = setInterval(() => {
      runFrontendSimulatorTick();
    }, 15000);
    return () => clearInterval(intervalId);
  }, [user?.demoModeEnabled]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('smartfarm_token', res.data.token);
    localStorage.setItem('smartfarm_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data;
  };

  const register = async (payload) => {
    const res = await api.post('/auth/register', payload);
    localStorage.setItem('smartfarm_token', res.data.token);
    localStorage.setItem('smartfarm_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network errors on logout
    }
    localStorage.removeItem('smartfarm_token');
    localStorage.removeItem('smartfarm_user');
    setUser(null);
  };

  const updateUserLocal = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('smartfarm_user', JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        refreshUser,
        updateUserLocal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
