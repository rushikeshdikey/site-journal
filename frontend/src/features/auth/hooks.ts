import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import { useAuthStore } from './store';
import type { AuthLoginBody, AuthLoginResponse, AuthMeResponse } from '@site-journal/common';

export function useLogin() {
  const setSession = useAuthStore((s) => s.setSession);
  return useMutation({
    mutationFn: async (body: AuthLoginBody) => {
      const res = await api.post<AuthLoginResponse>('/auth/login', body);
      setSession(res.accessToken, res.user);
      return res;
    },
  });
}

export function useLogout() {
  const clear = useAuthStore((s) => s.clear);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      try {
        await api.post('/auth/logout');
      } catch {
        /* ignore */
      }
      clear();
      qc.clear();
    },
  });
}

export function useMe() {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: ['auth', 'me'],
    queryFn: () => api.get<AuthMeResponse>('/auth/me'),
    enabled: !!token,
    staleTime: 60_000,
  });
}

/** Attempt refresh on app boot if we have a persisted user but no access token. */
export async function bootstrapSession(): Promise<void> {
  const { user, accessToken, setSession, clear } = useAuthStore.getState();
  if (!user || accessToken) return;
  try {
    const res = await fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' });
    if (!res.ok) throw new Error('no session');
    const data = (await res.json()) as AuthLoginResponse;
    setSession(data.accessToken, data.user);
  } catch {
    clear();
  }
}
