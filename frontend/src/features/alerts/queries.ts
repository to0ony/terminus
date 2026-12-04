import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { unwrap } from '@/api/errors'
import type { components, paths } from '@/api/schema'

export type Alert = components['schemas']['ServiceAlertResponse']
export type AlertRequest = components['schemas']['ServiceAlertRequest']
export type AlertEntity = components['schemas']['ServiceAlertEntityResponse']
export type AlertEntityRequest = components['schemas']['ServiceAlertEntityRequest']
export type AlertCounts = components['schemas']['ServiceAlertCountsResponse']
export type PublicAlert = components['schemas']['PublicAlertResponse']
export type AlertListParams = NonNullable<paths['/api/alerts']['get']['parameters']['query']>

export const alertKeys = {
  all: ['alerts'] as const,
  list: (params: AlertListParams) => [...alertKeys.all, 'list', params] as const,
  counts: ['alerts', 'counts'] as const,
  detail: (id: string) => [...alertKeys.all, 'detail', id] as const,
  public: (params: { stop?: string; route?: string }) => ['public-alerts', params] as const,
}

export function useAlerts(params: AlertListParams, enabled = true) {
  return useQuery({
    queryKey: alertKeys.list(params),
    queryFn: async () => unwrap(await api.GET('/api/alerts', { params: { query: params } })),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useAlertCounts() {
  return useQuery({
    queryKey: alertKeys.counts,
    queryFn: async () => unwrap(await api.GET('/api/alerts/counts')),
  })
}

export function useAlert(id: string | undefined) {
  return useQuery({
    queryKey: alertKeys.detail(id ?? ''),
    queryFn: async () =>
      unwrap(await api.GET('/api/alerts/{id}', { params: { path: { id: id! } } })),
    enabled: id !== undefined,
  })
}

/** Svaka izmjena vraća cijelu obavijest; popisi i brojevi se osvježavaju. */
function useAlertMutation<T>(request: (input: T) => Promise<Alert>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: request,
    onSuccess: (alert) => {
      queryClient.setQueryData(alertKeys.detail(alert.id), alert)
      void queryClient.invalidateQueries({ queryKey: alertKeys.all })
    },
    meta: { handlesErrors: true },
  })
}

/** Nova obavijest (skica) ili izmjena postojeće. */
export function useSaveAlert(id?: string) {
  return useAlertMutation(async (body: AlertRequest) =>
    id
      ? unwrap(await api.PUT('/api/alerts/{id}', { params: { path: { id } }, body }))
      : unwrap(await api.POST('/api/alerts', { body })),
  )
}

export function usePublishAlert() {
  return useAlertMutation(async (id: string) =>
    unwrap(await api.POST('/api/alerts/{id}/publish', { params: { path: { id } } })),
  )
}

export function useUnpublishAlert() {
  return useAlertMutation(async (id: string) =>
    unwrap(await api.POST('/api/alerts/{id}/unpublish', { params: { path: { id } } })),
  )
}

export function useEndAlert() {
  return useAlertMutation(async (id: string) =>
    unwrap(await api.POST('/api/alerts/{id}/end', { params: { path: { id } } })),
  )
}

export function useDuplicateAlert() {
  return useAlertMutation(async (id: string) =>
    unwrap(await api.POST('/api/alerts/{id}/duplicate', { params: { path: { id } } })),
  )
}

export function useDeleteAlert() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      unwrap(await api.DELETE('/api/alerts/{id}', { params: { path: { id } } }))
      return id
    },
    onSuccess: (id) => {
      queryClient.removeQueries({ queryKey: alertKeys.detail(id) })
      void queryClient.invalidateQueries({ queryKey: alertKeys.all })
    },
    meta: { handlesErrors: true },
  })
}

/** Obavijesti koje vrijede sada (javni endpoint), za ploču stanice. */
export function usePublicAlerts(params: { stop?: string; route?: string }) {
  return useQuery({
    queryKey: alertKeys.public(params),
    queryFn: async () => unwrap(await api.GET('/api/public/alerts', { params: { query: params } })),
    refetchInterval: 60_000,
    meta: { handlesErrors: true },
  })
}
