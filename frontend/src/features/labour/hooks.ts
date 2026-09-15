import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import type {
  ContractorBillCreateBody,
  ContractorBillListResponse,
  LabourEntry,
  LabourEntryCreateBody,
  LabourListResponse,
  LabourContractorBill,
} from '@site-journal/common';

export function useLabourEntries(params: { siteId?: string; from?: string; to?: string; dprId?: string } = {}) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v && q.set(k, v));
  return useQuery({
    queryKey: ['labour', 'entries', params],
    queryFn: () => api.get<LabourListResponse>(`/labour/entries?${q.toString()}`),
  });
}

export function useCreateLabourEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: LabourEntryCreateBody) =>
      api.post<{ entry: LabourEntry }>('/labour/entries', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['labour'] }),
  });
}

export function useUpdateLabourEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; patch: Partial<LabourEntryCreateBody> }) =>
      api.patch<{ entry: LabourEntry }>(`/labour/entries/${v.id}`, v.patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['labour'] }),
  });
}

export function useDeleteLabourEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.del<{ ok: boolean }>(`/labour/entries/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['labour'] }),
  });
}

export function useContractorBills(params: { siteId?: string; from?: string; to?: string } = {}) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v && q.set(k, v));
  return useQuery({
    queryKey: ['labour', 'bills', params],
    queryFn: () => api.get<ContractorBillListResponse>(`/labour/contractor-bills?${q.toString()}`),
  });
}

export function useCreateContractorBill() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ContractorBillCreateBody) =>
      api.post<{ bill: LabourContractorBill }>('/labour/contractor-bills', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['labour'] }),
  });
}
