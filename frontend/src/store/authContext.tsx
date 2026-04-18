import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { User } from "@/types";
import { getMe, login as apiLogin } from "@/api/endpoints";

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthState>({} as AuthState);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser]       = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const queryClient           = useQueryClient();

  const fetchMe = useCallback(async () => {
    try {
      const { data } = await getMe();
      setUser(data);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (localStorage.getItem("access")) fetchMe();
    else setLoading(false);
  }, [fetchMe]);

  const login = async (username: string, password: string) => {
    const { data } = await apiLogin({ username, password });
    localStorage.setItem("access", data.access);
    localStorage.setItem("refresh", data.refresh);
    // Clear any cached data from a previous session before loading new user
    queryClient.clear();
    await fetchMe();
  };

  const logout = () => {
    localStorage.clear();
    setUser(null);
    // Clear all cached queries so the next user starts fresh
    queryClient.clear();
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
