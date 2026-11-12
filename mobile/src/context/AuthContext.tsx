import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  getStoredToken,
  initApiBaseUrl,
  mobileApi,
  setStoredToken,
} from '../lib/apiClient';
import type { Profile } from '../types';

interface RegisterPayload {
  handle: string;
  email: string;
  password: string;
  displayName: string;
  age: number;
  city: string;
  neighborhood?: string;
  jobTitle?: string;
  intent?: Profile['intent'];
}

interface AuthContextValue {
  user: Profile | null;
  loading: boolean;
  error: string | null;
  signIn: (identifier: string, password: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateLocalUser: (user: Profile) => void;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const bootstrap = useCallback(async () => {
    await initApiBaseUrl();
    const token = await getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const { user: me } = await mobileApi.getMe();
      setUser(me);
    } catch {
      await setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const signIn = useCallback(async (identifier: string, password: string) => {
    setError(null);
    try {
      const { token, user: signedInUser } = await mobileApi.login(identifier, password);
      await setStoredToken(token);
      setUser(signedInUser);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to sign in.';
      setError(message);
      throw err;
    }
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    setError(null);
    try {
      const { token, user: createdUser } = await mobileApi.register(payload);
      await setStoredToken(token);
      setUser(createdUser);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to create account.';
      setError(message);
      throw err;
    }
  }, []);

  const signOut = useCallback(async () => {
    await setStoredToken(null);
    setUser(null);
    setError(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = await getStoredToken();
    if (!token) return;
    const { user: me } = await mobileApi.getMe();
    setUser(me);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        signIn,
        register,
        signOut,
        refreshUser,
        updateLocalUser: setUser,
        clearError: () => setError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
