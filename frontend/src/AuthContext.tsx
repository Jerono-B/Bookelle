import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { apiFetch, clearTokens, getToken, saveTokens } from "./api";
import type { User } from "./types";

type AuthValue = {
  user: User | null;
  ready: boolean;
  login: (username: string, password: string) => Promise<string | null>;
  register: (
    username: string,
    email: string,
    password: string,
  ) => Promise<string | null>;
  logout: () => void;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  async function loadUser() {
    if (!getToken()) {
      setUser(null);
      return;
    }
    const res = await apiFetch("/auth/me/");
    if (res.ok) {
      setUser(await res.json());
    } else {
      clearTokens();
      setUser(null);
    }
  }

  useEffect(() => {
    loadUser().finally(() => setReady(true));
  }, []);

  async function login(username: string, password: string) {
    const res = await apiFetch("/auth/login/", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) return "Wrong username or password.";
    const data = await res.json();
    saveTokens(data.access, data.refresh);
    await loadUser();
    return null;
  }

  async function register(username: string, email: string, password: string) {
    const res = await apiFetch("/auth/register/", {
      method: "POST",
      body: JSON.stringify({ username, email, password }),
    });
    if (!res.ok) {
      const data = await res.json();
      const first = Object.values(data)[0];
      return Array.isArray(first) ? String(first[0]) : "Could not register.";
    }
    return login(username, password);
  }

  function logout() {
    clearTokens();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, ready, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
