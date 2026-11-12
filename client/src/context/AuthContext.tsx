import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { apiClient, getStoredToken, setStoredToken } from '../lib/apiClient';
import type { Profile } from '../types';

interface AuthContextValue {
  user: Profile | null;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  register: (payload: {
    handle: string;
    email: string;
    password: string;
    displayName: string;
    age: number;
    city: string;
    neighborhood?: string;
    jobTitle?: string;
    intent?: Profile['intent'];
  }) => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: Profile | null) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiClient.getMe();
      setUser(data.user);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = async (identifier: string, password: string) => {
    const data = await apiClient.login(identifier, password);
    setStoredToken(data.token);
    setUser(data.user);
  };

  const register = async (payload: {
    handle: string;
    email: string;
    password: string;
    displayName: string;
    age: number;
    city: string;
    neighborhood?: string;
    jobTitle?: string;
    intent?: Profile['intent'];
  }) => {
    const data = await apiClient.register(payload);
    setStoredToken(data.token);
    setUser(data.user);
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, refreshUser, setUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
