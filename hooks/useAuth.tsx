import React, { createContext, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { authApi } from '@/services/api';

interface User {
  id: number;
  name: string;
  email: string;
  role: 'patient' | 'doctor';
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, role: 'patient' | 'doctor') => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Restore session on app start
    (async () => {
      try {
        const savedToken = await SecureStore.getItemAsync('symptrack_token');
        if (savedToken) {
          setToken(savedToken);
          const res = await authApi.me();
          setUser(res.data);
        }
      } catch {
        await SecureStore.deleteItemAsync('symptrack_token');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await authApi.login(email, password);
    const { access_token, user: userData } = res.data;
    await SecureStore.setItemAsync('symptrack_token', access_token);
    setToken(access_token);
    setUser(userData);
  };

  const register = async (name: string, email: string, password: string, role: 'patient' | 'doctor') => {
    const res = await authApi.register({ name, email, password, role });
    const { access_token, user: userData } = res.data;
    await SecureStore.setItemAsync('symptrack_token', access_token);
    setToken(access_token);
    setUser(userData);
  };

  const logout = async () => {
    await SecureStore.deleteItemAsync('symptrack_token');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
