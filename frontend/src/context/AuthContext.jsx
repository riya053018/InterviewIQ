import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
  getUserPreferences,
} from '../services/api.js';
import { useTheme } from './ThemeContext.jsx';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { setTheme } = useTheme();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const syncUserTheme = useCallback(async () => {
    try {
      const prefRes = await getUserPreferences();
      if (prefRes?.preferences?.theme) {
        setTheme(prefRes.preferences.theme);
      }
    } catch {
      // Non-blocking
    }
  }, [setTheme]);

  const refreshUser = useCallback(async () => {
    try {
      const data = await getCurrentUser();
      setUser(data.user || null);
      if (data.user) {
        syncUserTheme();
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [syncUserTheme]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (credentials) => {
    const data = await loginUser(credentials);
    setUser(data.user);
    syncUserTheme();
    return data;
  };

  const register = async (payload) => {
    const data = await registerUser(payload);
    return data;
  };

  const logout = async () => {
    try {
      await logoutUser();
    } finally {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
