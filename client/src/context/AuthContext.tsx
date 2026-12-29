import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  registerUnauthorizedHandler,
  setAccessToken,
} from '@/services/api-client';
import {
  authService,
  type LoginRequest,
  type RegisterRequest,
} from '@/services/auth.service';
import type { AuthUser } from '@/types/auth.types';

export interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  selectedBranchId: string | null;
  setSelectedBranchId: (branchId: string | null) => void;
  login: (payload: LoginRequest) => Promise<AuthUser>;
  register: (payload: RegisterRequest) => Promise<AuthUser>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

function resolveDefaultBranchId(user: AuthUser): string | null {
  const primary = user.branches.find((b) => b.isPrimary);
  return primary?.branchId ?? user.branches[0]?.branchId ?? null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setSelectedBranchId(null);
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const session = await authService.refresh();
      setAccessToken(session.accessToken);
      setUser(session.user);
      setSelectedBranchId((prev) => prev ?? resolveDefaultBranchId(session.user));
    } catch {
      clearSession();
    }
  }, [clearSession]);

  useEffect(() => {
    registerUnauthorizedHandler(clearSession);
    void refreshSession().finally(() => {
      setIsInitializing(false);
    });
  }, [clearSession, refreshSession]);

  const login = useCallback(async (payload: LoginRequest): Promise<AuthUser> => {
    const session = await authService.login(payload);
    setAccessToken(session.accessToken);
    setUser(session.user);
    setSelectedBranchId(resolveDefaultBranchId(session.user));
    return session.user;
  }, []);

  const register = useCallback(async (payload: RegisterRequest): Promise<AuthUser> => {
    const session = await authService.register(payload);
    setAccessToken(session.accessToken);
    setUser(session.user);
    setSelectedBranchId(resolveDefaultBranchId(session.user));
    return session.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const logoutAll = useCallback(async () => {
    try {
      await authService.logoutAll();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isInitializing,
      selectedBranchId,
      setSelectedBranchId,
      login,
      register,
      logout,
      logoutAll,
      refreshSession,
    }),
    [user, isInitializing, selectedBranchId, login, register, logout, logoutAll, refreshSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
