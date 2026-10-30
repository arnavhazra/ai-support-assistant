import React, { useEffect, useState, useMemo } from 'react';
import { api, getStoredToken } from '../api/client.ts';
import type { User } from '../types/index.ts';
import { DEMO_CREDENTIALS } from './authConstants.ts';
import { AuthContext } from './authContextDef.ts';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Initialize auth state from stored token
  useEffect(() => {
    let isMounted = true;

    async function checkAuth() {
      const token = getStoredToken();
      if (!token) {
        if (isMounted) {
          setUser(null);
          setIsLoading(false);
        }
        return;
      }

      try {
        const currentUser = await api.auth.me();
        if (isMounted) {
          setUser(currentUser);
        }
      } catch (err) {
        console.warn('Auth check failed:', err);
        if (isMounted) {
          setUser(null);
          api.auth.logout();
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    checkAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const response = await api.auth.login(email, password);
      if (response.user) {
        setUser(response.user);
      } else {
        const me = await api.auth.me();
        setUser(me);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    api.auth.logout();
    setUser(null);
  };

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: !!user && !!getStoredToken(),
      isLoading,
      login,
      logout,
      demoCredentials: DEMO_CREDENTIALS,
    }),
    [user, isLoading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
