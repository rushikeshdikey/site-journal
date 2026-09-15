import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import type {
  MaterialItem,
  MaterialItemCreateBody,
  MaterialItemListResponse,
  MaterialStockResponse,
  MaterialTransaction,
  MaterialTransferBody,
  MaterialTransferResponse,
  MaterialTxnCreateBody,
  MaterialTxnListResponse,
} from '@site-journal/common';

export function useMaterialItems() {
  return useQuery({
    queryKey: ['materials', 'items'],
    queryFn: () => api.get<MaterialItemListResponse>('/materials/items'),
  });
}

export function useCreateMaterialItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: MaterialItemCreateBody) =>
      api.post<{ item: MaterialItem }>('/materials/items', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['materials'] }),
  });
}

export function useMaterialTxns(params: { siteId?: string; itemId?: string; from?: string; to?: string } = {}) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v && q.set(k, v));
  return useQuery({
    queryKey: ['materials', 'txns', params],
    queryFn: () => api.get<MaterialTxnListResponse>(`/materials/transactions?${q.toString()}`),
  });
}

export function useRecordMaterialTxn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: MaterialTxnCreateBody) =>
      api.post<{ transaction: MaterialTransaction }>('/materials/transactions', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['materials'] }),
  });
}

export function useCreateTransfer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: MaterialTransferBody) =>
      api.post<MaterialTransferResponse>('/materials/transfers', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['materials'] }),
  });
}

export function useUpdateMaterialTxn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; patch: Partial<MaterialTxnCreateBody> }) =>
      api.patch<{ transaction: MaterialTransaction }>(`/materials/transactions/${v.id}`, v.patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['materials'] }),
  });
}

export function useDeleteMaterialTxn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.del<{ ok: boolean }>(`/materials/transactions/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['materials'] }),
  });
}

export function useDeleteTransfer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.del<{ deleted: string[] }>(`/materials/transfers/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['materials'] }),
  });
}

export function useMaterialStock(params: { siteId: string; asOf: string } | undefined) {
  const q = new URLSearchParams();
  if (params) {
    q.set('siteId', params.siteId);
    q.set('asOf', params.asOf);
  }
  return useQuery({
    queryKey: ['materials', 'stock', params],
    queryFn: () => api.get<MaterialStockResponse>(`/materials/stock?${q.toString()}`),
    enabled: !!params,
  });
}
