import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import type { User, UserCreateBody, UserListResponse } from '@site-journal/common';

export function useUsers() {
  return useQuery({
    queryKey: ['users'],
    queryFn: () => api.get<UserListResponse>('/users/'),
  });
}

export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UserCreateBody) => api.post<{ user: User }>('/users/', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });
}

export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; patch: Partial<Pick<UserCreateBody, 'name' | 'role' | 'password'>> }) =>
      api.patch<{ user: User }>(`/users/${v.id}`, v.patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });
}
