import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { loginUser } from "../api/auth";
import type { LoginRequest, User } from "../types/auth";

const AUTH_STORAGE_KEY = "event_ticket_booking_auth";

interface StoredAuthState {
  accessToken: string;
  user: User;
}

export interface AuthContextValue {
  isAuthenticated: boolean;
  user: User | null;
  accessToken: string | null;
  authNotice: string | null;
  login: (payload: LoginRequest) => Promise<User>;
  logout: (notice?: string) => void;
  clearAuthNotice: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readStoredAuthState(): StoredAuthState | null {
  try {
    const raw = window.sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<StoredAuthState>;
    if (
      typeof parsed.accessToken === "string" &&
      parsed.accessToken.length > 0 &&
      parsed.user &&
      typeof parsed.user.id === "string" &&
      typeof parsed.user.email === "string"
    ) {
      return {
        accessToken: parsed.accessToken,
        user: parsed.user as User,
      };
    }
  } catch {
    // Ignore malformed storage and start unauthenticated.
  }
  window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authState, setAuthState] = useState<StoredAuthState | null>(() => readStoredAuthState());
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const login = useCallback(async (payload: LoginRequest): Promise<User> => {
    const response = await loginUser({
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
    });
    const nextState: StoredAuthState = {
      accessToken: response.access_token,
      user: response.user,
    };
    window.sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextState));
    setAuthNotice(null);
    setAuthState(nextState);
    return response.user;
  }, []);

  const logout = useCallback((notice?: string) => {
    window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
    setAuthState(null);
    setAuthNotice(notice ?? null);
  }, []);

  const clearAuthNotice = useCallback(() => {
    setAuthNotice(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated: authState !== null,
      user: authState?.user ?? null,
      accessToken: authState?.accessToken ?? null,
      authNotice,
      login,
      logout,
      clearAuthNotice,
    }),
    [authNotice, authState, clearAuthNotice, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return context;
}
