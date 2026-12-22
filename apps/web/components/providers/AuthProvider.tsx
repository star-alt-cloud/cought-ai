"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";
import { AUTH_TOKEN_KEY, REFRESH_TOKEN_KEY, USER_CACHE_KEY } from "@/lib/constants";
import type { TokenResponse, User } from "@/types/api";

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  setSession: (payload: TokenResponse) => void;
  updateUserCache: (user: User) => void;
  refreshUser: () => Promise<User | null>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const clearStorage = useCallback(() => {
    try {
      window.localStorage.removeItem(AUTH_TOKEN_KEY);
      window.localStorage.removeItem(REFRESH_TOKEN_KEY);
      window.localStorage.removeItem(USER_CACHE_KEY);
    } catch {
      // ignore storage errors
    }
    setToken(null);
    setUser(null);
  }, []);

  const setSession = useCallback((payload: TokenResponse) => {
    try {
      window.localStorage.setItem(AUTH_TOKEN_KEY, payload.access_token);
      window.localStorage.setItem(REFRESH_TOKEN_KEY, payload.refresh_token);
      window.localStorage.setItem(USER_CACHE_KEY, JSON.stringify(payload.user));
    } catch {
      // ignore storage errors
    }
    setToken(payload.access_token);
    setUser(payload.user);
  }, []);

  const updateUserCache = useCallback((updated: User) => {
    try {
      window.localStorage.setItem(USER_CACHE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
    setUser(updated);
  }, []);

  const refreshUser = useCallback(async (): Promise<User | null> => {
    try {
      const me = await apiClient.get<User>("/auth/me");
      updateUserCache(me);
      return me;
    } catch {
      clearStorage();
      return null;
    }
  }, [clearStorage, updateUserCache]);

  const logout = useCallback(() => {
    apiClient.post("/auth/logout").catch(() => null);
    clearStorage();
  }, [clearStorage]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const storedToken = window.localStorage.getItem(AUTH_TOKEN_KEY);
        const cachedUser = window.localStorage.getItem(USER_CACHE_KEY);
        if (!storedToken) {
          if (active) setIsLoading(false);
          return;
        }
        if (cachedUser && active) {
          setUser(JSON.parse(cachedUser) as User);
        }
        if (active) setToken(storedToken);
        const me = await apiClient.get<User>("/auth/me");
        if (active) {
          setUser(me);
          window.localStorage.setItem(USER_CACHE_KEY, JSON.stringify(me));
        }
      } catch {
        if (active) clearStorage();
      } finally {
        if (active) setIsLoading(false);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [clearStorage]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: Boolean(token && user),
        setSession,
        updateUserCache,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth harus digunakan di dalam AuthProvider");
  }
  return ctx;
}
