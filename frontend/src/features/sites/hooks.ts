import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import type { Site, SiteCreateBody, SiteListResponse } from '@site-journal/common';

export function useSites() {
  return useQuery({
    queryKey: ['sites'],
    queryFn: () => api.get<SiteListResponse>('/sites/'),
  });
}

export function useCreateSite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: SiteCreateBody) => api.post<{ site: Site }>('/sites/', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['sites'] }),
  });
}

export function useUpdateSite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; patch: Partial<SiteCreateBody> & { active?: boolean } }) =>
      api.patch<{ site: Site }>(`/sites/${v.id}`, v.patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['sites'] }),
  });
}
