// src/services/AuthContext.jsx
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from './authService';
import { httpClient } from '../api/httpClient';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem('auth_token');
    const saved = localStorage.getItem('auth_user');
    if (!token || !saved) return null;
    try {
      return JSON.parse(saved);
    } catch {
      return null;
    }
  });
  const [checkingAuth, setCheckingAuth] = useState(true);

  const logout = useCallback(() => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('auth_token');
    if (!token) {
      logout();
      setCheckingAuth(false);
      return null;
    }

    try {
      const res = await httpClient('/auth/me');
      if (res?.user) {
        const normalizedUser = {
          ...res.user,
          nome: res.user.nome || res.user.email.split('@')[0],
          role: (res.user.role || 'USER').toUpperCase(),
        };
        localStorage.setItem('auth_user', JSON.stringify(normalizedUser));
        setUser(normalizedUser);
        return normalizedUser;
      }
    } catch {
      logout();
    } finally {
      setCheckingAuth(false);
    }
    return null;
  }, [logout]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email, password) => {
    const data = await authService.login(email, password);
    const normalizedUser = {
      ...data.user,
      nome: data.user.nome || data.user.email.split('@')[0],
      role: (data.user.role || 'USER').toUpperCase(),
    };
    localStorage.setItem('auth_token', data.token);
    localStorage.setItem('auth_user', JSON.stringify(normalizedUser));
    setUser(normalizedUser);
    return normalizedUser;
  };

  const updateLocalUser = (partial) => {
    const updated = { ...user, ...partial };
    localStorage.setItem('auth_user', JSON.stringify(updated));
    setUser(updated);
  };

  const isAdmin = user?.role?.toUpperCase() === 'ADMIN';

  return (
    <AuthContext.Provider
      value={{ user, isAdmin, checkingAuth, login, logout, refreshUser, updateLocalUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);