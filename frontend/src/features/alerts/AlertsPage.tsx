import {
  Badge,
  Button,
  Group,
  Pagination,
  Stack,
  Tabs,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { IconPlus, IconSearch, IconSpeakerphone } from '@tabler/icons-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { EmptyState } from '@/components/EmptyState'
import { QueryError } from '@/components/QueryError'
import { TableSkeleton } from '@/components/Skeletons'
import { AlertRow } from './AlertRow'
import type { AlertState } from './labels'
import { useAlertCounts, useAlerts } from './queries'

const tabs: { value: AlertState; label: string; empty: string }[] = [
  { value: 'Active', label: 'Aktivne', empty: 'Trenutno nijedna obavijest nije aktivna.' },
  { value: 'Upcoming', label: 'Zakazane', empty: 'Nema zakazanih obavijesti.' },
  { value: 'Draft', label: 'Skice', empty: 'Nema skica.' },
  { value: 'Ended', label: 'Završene', empty: 'Nema završenih obavijesti.' },
]

const pageSize = 20

/** Obavijesti za putnike po stanju; stanje i stranica su u adresi. */
export function AlertsPage() {
  const [params, setParams] = useSearchParams()
  const state = (tabs.find((t) => t.value === params.get('state'))?.value ?? 'Active') as AlertState
  const page = Number(params.get('page') ?? '1') || 1
  const [query, setQuery] = useState(params.get('q') ?? '')
  const [search] = useDebouncedValue(query.trim(), 250)

  const counts = useAlertCounts()
  const alerts = useAlerts({
    State: state,
    Search: search || undefined,
    Page: page,
    PageSize: pageSize,
  })

  const setParam = (changes: Record<string, string | null>) =>
    setParams(
      (current) => {
        for (const [key, value] of Object.entries(changes)) {
          if (value) {
            current.set(key, value)
          } else {
            current.delete(key)
          }
        }
        return current
      },
      { replace: true },
    )

  const tab = tabs.find((t) => t.value === state)!
  const count = (value: AlertState) => {
    const key = (value[0].toLowerCase() + value.slice(1)) as
      'active' | 'upcoming' | 'draft' | 'ended'
    return counts.data?.[key]
  }

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={2}>Obavijesti</Title>
          <Text size="sm" c="dimmed">
            Radovi, obilasci i ostale promjene za putnike. Objavljene idu u GTFS-RT feed i na javne
            stranice.
          </Text>
        </div>
        <Button component={Link} to="/alerts/new" leftSection={<IconPlus size={16} />}>
          Nova obavijest
        </Button>
      </Group>

      <Tabs value={state} onChange={(value) => value && setParam({ state: value, page: null })}>
        <Tabs.List>
          {tabs.map((t) => (
            <Tabs.Tab
              key={t.value}
              value={t.value}
              rightSection={
                count(t.value) ? (
                  <Badge
                    size="sm"
                    variant={t.value === 'Active' ? 'filled' : 'light'}
                    color={t.value === 'Active' ? 'green' : 'gray'}
                    circle
                  >
                    {count(t.value)}
                  </Badge>
                ) : null
              }
            >
              {t.label}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs>

      <TextInput
        placeholder="Traži po naslovu"
        leftSection={<IconSearch size={16} />}
        value={query}
        onChange={(event) => {
          setQuery(event.currentTarget.value)
          setParam({ q: event.currentTarget.value || null, page: null })
        }}
        maw={360}
      />

      {alerts.isError ? (
        <QueryError error={alerts.error} onRetry={() => void alerts.refetch()} />
      ) : !alerts.data ? (
        <TableSkeleton rows={4} />
      ) : alerts.data.items.length === 0 ? (
        <EmptyState
          icon={<IconSpeakerphone size={24} />}
          actions={
            search ? (
              <Button
                variant="light"
                onClick={() => {
                  setQuery('')
                  setParam({ q: null })
                }}
              >
                Očisti pretragu
              </Button>
            ) : (
              <Button
                component={Link}
                to="/alerts/new"
                variant="light"
                leftSection={<IconPlus size={16} />}
              >
                Nova obavijest
              </Button>
            )
          }
        >
          {search ? `Nijedna obavijest ne odgovara pretrazi „${search}”.` : tab.empty}
        </EmptyState>
      ) : (
        <Stack gap="xs" style={{ opacity: alerts.isPlaceholderData ? 0.6 : 1 }}>
          {alerts.data.items.map((alert) => (
            <AlertRow key={alert.id} alert={alert} showState={false} />
          ))}
          {alerts.data.totalPages > 1 && (
            <Group justify="center" mt="sm">
              <Pagination
                size="sm"
                total={alerts.data.totalPages}
                value={page}
                onChange={(value) => setParam({ page: value === 1 ? null : String(value) })}
              />
            </Group>
          )}
        </Stack>
      )}
    </Stack>
  )
}
