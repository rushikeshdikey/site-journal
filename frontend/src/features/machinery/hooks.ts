import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import type {
  MachineryEntry,
  MachineryEntryCreateBody,
  MachineryListResponse,
} from '@site-journal/common';

export function useMachineryEntries(params: { siteId?: string; from?: string; to?: string } = {}) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v && q.set(k, v));
  return useQuery({
    queryKey: ['machinery', 'entries', params],
    queryFn: () => api.get<MachineryListResponse>(`/machinery/entries?${q.toString()}`),
  });
}

export function useCreateMachineryEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: MachineryEntryCreateBody) =>
      api.post<{ entry: MachineryEntry }>('/machinery/entries', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['machinery'] }),
  });
}

export function useUpdateMachineryEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; patch: Partial<MachineryEntryCreateBody> }) =>
      api.patch<{ entry: MachineryEntry }>(`/machinery/entries/${v.id}`, v.patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['machinery'] }),
  });
}

export function useDeleteMachineryEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.del<{ ok: boolean }>(`/machinery/entries/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['machinery'] }),
  });
}
