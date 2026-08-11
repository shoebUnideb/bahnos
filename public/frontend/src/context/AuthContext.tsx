import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import type { User } from '../types';
import { ApiError } from '../api/apiClient';
import { tokens, refreshAccessToken } from '../api/apiClient';
import { authApi, type RegisterPayload } from '../api/auth';
import { profilesApi } from '../api/profiles';
import { adminApi } from '../api/admin';

/* ── Shape ─────────────────────────────────────── */

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login:          (username: string, password: string) => Promise<{ ok: boolean; role?: string; error?: string }>;
  register:       (payload: RegisterPayload) => Promise<{ ok: boolean; errors?: Record<string, string | string[]> }>;
  logout:         () => Promise<void>;
  updateSettings: (payload: { message_permission?: string; theme_color?: string; font_style?: string }) => Promise<void>;
  refreshUser:    () => Promise<void>;
}

/* ── Helpers ────────────────────────────────────── */

function buildUser(payload: Record<string, unknown>): User {
  return {
    id:                   Number(payload.user_id),
    username:             payload.username as string,
    email:                payload.email as string,
    first_name:           payload.first_name as string,
    last_name:            payload.last_name as string,
    role:                 payload.role as string,
    is_approved:          payload.is_approved as boolean,
    has_internal_access:  payload.has_internal_access as boolean,
    onboarding_complete:  payload.onboarding_complete as boolean,
    message_permission:   payload.message_permission as string,
    theme_color:          payload.theme_color as string,
    font_style:           payload.font_style as string,
    profile_picture:      null,
  };
}

async function fetchProfilePicture(role: string, userId?: number): Promise<string | null> {
  try {
    if (role === 'student') {
      const p = await profilesApi.getStudentProfile();
      return p?.profile_picture ?? null;
    }
    if (role === 'mentor') {
      const p = await profilesApi.getMentorProfile();
      return p?.profile_picture ?? null;
    }
    if (role === 'superadmin' && userId) {
      const p = await adminApi.getProfile(userId) as { profile_picture?: string | null };
      return p?.profile_picture ?? null;
    }
  } catch { /* ignore */ }
  return null;
}

/* ── Context ───────────────────────────────────── */

const AuthContext = createContext<AuthContextValue | null>(null);

/* ── Provider ──────────────────────────────────── */

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Restore session from localStorage on mount — no network call needed
  useEffect(() => {
    const access = tokens.getAccess();
    if (!access) { setIsLoading(false); return; }

    const payload = tokens.decode(access);
    if (!payload) { tokens.clear(); setIsLoading(false); return; }

    const restoreUser = async (builtUser: User) => {
      const pic = await fetchProfilePicture(builtUser.role, builtUser.id);
      setUser({ ...builtUser, profile_picture: pic });
      setIsLoading(false);
    };

    if (!tokens.isExpired(access)) {
      restoreUser(buildUser(payload));
    } else {
      refreshAccessToken()
        .then(newAccess => {
          const newPayload = tokens.decode(newAccess);
          if (newPayload) return restoreUser(buildUser(newPayload));
        })
        .catch(() => tokens.clear())
        .finally(() => setIsLoading(false));
    }
  }, []);

  const login = async (
    username: string,
    password: string,
  ): Promise<{ ok: boolean; role?: string; error?: string }> => {
    try {
      const u = await authApi.login({ username, password });
      const pic = await fetchProfilePicture(u.role, u.id);
      setUser({ ...u, profile_picture: pic });
      return { ok: true, role: u.role };
    } catch (err) {
      if (err instanceof ApiError) {
        const msg =
          (err.data as Record<string, string[]>)?.non_field_errors?.[0] ??
          (err.data as Record<string, string>)?.detail ??
          'Invalid username or password.';
        return { ok: false, error: msg };
      }
      return { ok: false, error: 'Server error. Please try again.' };
    }
  };

  const register = async (
    payload: RegisterPayload,
  ): Promise<{ ok: boolean; errors?: Record<string, string | string[]> }> => {
    try {
      const u = await authApi.register(payload);
      setUser(u);
      return { ok: true };
    } catch (err) {
      if (err instanceof ApiError) {
        return { ok: false, errors: err.data as Record<string, string | string[]> };
      }
      return { ok: false, errors: { non_field_errors: 'Server error. Please try again.' } };
    }
  };

  const logout = async () => {
    try { await authApi.logout(); }
    finally { setUser(null); }
  };

  const updateSettings = async (payload: { message_permission?: string; theme_color?: string; font_style?: string }) => {
    const updated = await authApi.updateSettings(payload);
    setUser(updated);
  };

  const refreshUser = async () => {
    try {
      const u = await authApi.me();
      const pic = await fetchProfilePicture(u.role, u.id);
      setUser({ ...u, profile_picture: pic });
    } catch { /* ignore */ }
  };

  return (
    <AuthContext.Provider
      value={{ user, isAuthenticated: !!user, isLoading, login, register, logout, updateSettings, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/* ── Hook ──────────────────────────────────────── */

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
