import {
  ActionIcon,
  Button,
  Group,
  Paper,
  SegmentedControl,
  Select,
  Stack,
  Text,
  Tooltip,
} from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { IconBuildingCommunity, IconMapPin, IconPlus, IconX } from '@tabler/icons-react'
import { createElement, useState } from 'react'
import { type Agency, useAgencies } from '@/features/agencies/queries'
import { directionOptions } from '@/features/routes/directions'
import { type Route, useRoutePatterns, useRoutes } from '@/features/routes/queries'
import { RouteBadge } from '@/features/routes/RouteBadge'
import { routeTypeIcon, routeTypeLabel, routeTypeOptions } from '@/features/routes/routeTypes'
import { type Stop, useStops } from '@/features/stops/queries'
import { emptyEntity, type EntityValue, sameEntity } from './alertForm'
import { StopMiniMap } from './StopMiniMap'

type Kind = 'route' | 'stop' | 'routeStop' | 'network' | 'routeType'

const kinds: { value: Kind; label: string }[] = [
  { value: 'route', label: 'Linija' },
  { value: 'stop', label: 'Stanica' },
  { value: 'routeStop', label: 'Linija na stanici' },
  { value: 'network', label: 'Cijela mreža' },
  { value: 'routeType', label: 'Vrsta prijevoza' },
]

interface EntityPickerProps {
  value: EntityValue[]
  onChange: (value: EntityValue[]) => void
  error?: string
}

/**
 * Na što se obavijest odnosi: popis odabranog i obrazac za dodavanje. Svaka
 * stavka je zaseban selektor (obavijest vrijedi za svaku).
 */
export function EntityPicker({ value, onChange, error }: EntityPickerProps) {
  return (
    <Stack gap="sm">
      {value.length > 0 ? (
        <Stack gap={6}>
          {value.map((entity, index) => (
            <Paper key={index} withBorder px="sm" py={6}>
              <Group justify="space-between" wrap="nowrap">
                <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
                  {entity.stop && <StopMiniMap stop={entity.stop} />}
                  <EntityLabel entity={entity} />
                </Group>
                <Tooltip label="Ukloni">
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    aria-label="Ukloni"
                    onClick={() => onChange(value.filter((_, i) => i !== index))}
                  >
                    <IconX size={16} />
                  </ActionIcon>
                </Tooltip>
              </Group>
            </Paper>
          ))}
        </Stack>
      ) : (
        <Text size="sm" c={error ? 'red' : 'dimmed'}>
          {error ?? 'Još ništa nije odabrano. Dodaj linije, stanice ili cijelu mrežu.'}
        </Text>
      )}
      <AddEntity
        onAdd={(entity) => {
          if (!value.some((e) => sameEntity(e, entity))) {
            onChange([...value, entity])
          }
        }}
      />
    </Stack>
  )
}

/** Opis selektora: oznaka linije, smjer, stanica, mreža ili vrsta prijevoza. */
export function EntityLabel({ entity }: { entity: EntityValue }) {
  const parts = []

  if (entity.route) {
    parts.push(
      <Group key="route" gap={6} wrap="nowrap">
        <RouteBadge route={entity.route} size="sm" />
        <Text size="sm" truncate>
          {entity.route.longName ?? ''}
        </Text>
      </Group>,
    )
  } else if (entity.routeId) {
    parts.push(
      <Text key="route" size="sm" c="red">
        Linija više ne postoji
      </Text>,
    )
  }

  if (entity.routeId && entity.directionId !== null) {
    parts.push(
      <DirectionText key="direction" routeId={entity.routeId} directionId={entity.directionId} />,
    )
  }

  if (entity.stop) {
    parts.push(
      <Group key="stop" gap={4} wrap="nowrap">
        <IconMapPin size={16} />
        <Text size="sm" truncate>
          {entity.routeId ? 'na stanici ' : ''}
          {entity.stop.name}
          {entity.stop.platformCode ? ` · ${entity.stop.platformCode}` : ''}
          <Text span c="dimmed" size="sm">
            {' '}
            ({entity.stop.code})
          </Text>
        </Text>
      </Group>,
    )
  } else if (entity.stopId) {
    parts.push(
      <Text key="stop" size="sm" c="red">
        Stanica više ne postoji
      </Text>,
    )
  }

  if (entity.routeType !== null) {
    parts.push(
      <Group key="type" gap={4} wrap="nowrap">
        {createElement(routeTypeIcon(entity.routeType), { size: 16 })}
        <Text size="sm">Sve linije: {routeTypeLabel(entity.routeType).toLowerCase()}</Text>
      </Group>,
    )
  }

  if (entity.agencyId) {
    parts.push(
      <Group key="agency" gap={4} wrap="nowrap">
        <IconBuildingCommunity size={16} />
        <Text size="sm">Cijela mreža{entity.agency ? ` · ${entity.agency.name}` : ''}</Text>
      </Group>,
    )
  }

  return (
    <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
      {parts}
    </Group>
  )
}

function DirectionText({ routeId, directionId }: { routeId: string; directionId: number }) {
  const patterns = useRoutePatterns(routeId)
  const label = directionOptions(patterns.data ?? []).find(
    (d) => d.value === String(directionId),
  )?.label
  return (
    <Text size="sm" c="dimmed" style={{ whiteSpace: 'nowrap' }}>
      {label ?? `smjer ${directionId + 1}`}
    </Text>
  )
}

function AddEntity({ onAdd }: { onAdd: (entity: EntityValue) => void }) {
  const [kind, setKind] = useState<Kind>('route')
  const [route, setRoute] = useState<Route | null>(null)
  const [direction, setDirection] = useState<string | null>(null)
  const [stop, setStop] = useState<Stop | null>(null)
  const [agency, setAgency] = useState<Agency | null>(null)
  const [routeType, setRouteType] = useState<string | null>(null)
  const agencies = useAgencies()
  const onlyAgency = agencies.data?.length === 1 ? agencies.data[0] : null
  const chosenAgency = agency ?? onlyAgency

  const needsRoute = kind === 'route' || kind === 'routeStop'
  const needsStop = kind === 'stop' || kind === 'routeStop'
  const ready =
    (!needsRoute || route !== null) &&
    (!needsStop || stop !== null) &&
    (kind !== 'network' || chosenAgency !== null) &&
    (kind !== 'routeType' || routeType !== null)

  const reset = () => {
    setRoute(null)
    setDirection(null)
    setStop(null)
    setRouteType(null)
  }

  const add = () => {
    const routeRef = route && {
      id: route.id,
      code: route.code,
      shortName: route.shortName,
      longName: route.longName,
      color: route.color,
      textColor: route.textColor,
      routeType: route.routeType,
    }
    const stopRef = stop && {
      id: stop.id,
      code: stop.code,
      name: stop.name,
      platformCode: stop.platformCode,
      latitude: stop.latitude,
      longitude: stop.longitude,
    }
    switch (kind) {
      case 'route':
        onAdd(
          emptyEntity({
            routeId: route!.id,
            directionId: direction === null ? null : Number(direction),
            route: routeRef,
          }),
        )
        break
      case 'stop':
        onAdd(emptyEntity({ stopId: stop!.id, stop: stopRef }))
        break
      case 'routeStop':
        onAdd(emptyEntity({ routeId: route!.id, stopId: stop!.id, route: routeRef, stop: stopRef }))
        break
      case 'network':
        onAdd(
          emptyEntity({
            agencyId: chosenAgency!.id,
            agency: { id: chosenAgency!.id, code: chosenAgency!.code, name: chosenAgency!.name },
          }),
        )
        break
      case 'routeType':
        onAdd(emptyEntity({ routeType: Number(routeType) }))
        break
    }
    reset()
  }

  return (
    <Paper withBorder p="sm" bg="var(--mantine-color-default-hover)">
      <Stack gap="xs">
        <SegmentedControl
          size="xs"
          data={kinds}
          value={kind}
          onChange={(value) => {
            setKind(value as Kind)
            reset()
          }}
        />
        <Group gap="xs" align="flex-end" wrap="wrap">
          {needsRoute && (
            <RouteSelect
              value={route}
              onChange={(value) => {
                setRoute(value)
                setDirection(null)
              }}
            />
          )}
          {kind === 'route' && route && (
            <DirectionSelect routeId={route.id} value={direction} onChange={setDirection} />
          )}
          {needsStop && <StopSelect value={stop} onChange={setStop} />}
          {kind === 'network' && !onlyAgency && (
            <Select
              size="xs"
              label="Prijevoznik"
              placeholder="Odaberi prijevoznika"
              data={(agencies.data ?? []).map((a) => ({ value: a.id, label: a.name }))}
              value={agency?.id ?? null}
              onChange={(id) => setAgency(agencies.data?.find((a) => a.id === id) ?? null)}
              w={240}
            />
          )}
          {kind === 'network' && onlyAgency && (
            <Text size="sm" c="dimmed">
              Sve linije prijevoznika {onlyAgency.name}.
            </Text>
          )}
          {kind === 'routeType' && (
            <Select
              size="xs"
              label="Vrsta prijevoza"
              placeholder="Odaberi vrstu"
              data={routeTypeOptions}
              value={routeType}
              onChange={(next) => setRouteType(next === null ? null : String(next))}
              w={200}
            />
          )}
          <Button size="xs" leftSection={<IconPlus size={14} />} disabled={!ready} onClick={add}>
            Dodaj
          </Button>
        </Group>
      </Stack>
    </Paper>
  )
}

function RouteSelect({
  value,
  onChange,
}: {
  value: Route | null
  onChange: (route: Route | null) => void
}) {
  const [query, setQuery] = useState('')
  const [search] = useDebouncedValue(query.trim(), 200)
  const routes = useRoutes({ Search: search || undefined, PageSize: 20 })
  const items = routes.data?.items ?? []
  // Odabrana linija ostaje u popisu i kad je nova pretraga ne vraća.
  const options = value && !items.some((r) => r.id === value.id) ? [value, ...items] : items

  return (
    <Select
      size="xs"
      label="Linija"
      placeholder="Traži po oznaci ili nazivu"
      searchable
      w={280}
      data={options.map((r) => ({
        value: r.id,
        label: `${r.shortName ?? r.code} ${r.longName ?? ''}`.trim(),
      }))}
      filter={({ options: all }) => all}
      value={value?.id ?? null}
      searchValue={query}
      onSearchChange={setQuery}
      onChange={(id) => onChange(options.find((r) => r.id === id) ?? null)}
      nothingFoundMessage={routes.isFetching ? 'Tražim…' : 'Nema linija'}
      comboboxProps={{ withinPortal: true }}
    />
  )
}

function DirectionSelect({
  routeId,
  value,
  onChange,
}: {
  routeId: string
  value: string | null
  onChange: (value: string | null) => void
}) {
  const patterns = useRoutePatterns(routeId)
  const directions = directionOptions(patterns.data ?? [])
  if (directions.length === 0) {
    return null
  }
  return (
    <Select
      size="xs"
      label="Smjer"
      data={[{ value: 'both', label: 'Oba smjera' }, ...directions]}
      value={value ?? 'both'}
      onChange={(next) => onChange(next === 'both' ? null : next)}
      allowDeselect={false}
      w={220}
    />
  )
}

function StopSelect({
  value,
  onChange,
}: {
  value: Stop | null
  onChange: (stop: Stop | null) => void
}) {
  const [query, setQuery] = useState('')
  const [search] = useDebouncedValue(query.trim(), 250)
  const stops = useStops({ Search: search || undefined, PageSize: 20 })
  const items = search ? (stops.data?.items ?? []) : []
  const options = value && !items.some((s) => s.id === value.id) ? [value, ...items] : items

  return (
    <Select
      size="xs"
      label="Stanica"
      placeholder="Traži po nazivu ili kodu"
      searchable
      w={280}
      data={options.map((s) => ({
        value: s.id,
        label: `${s.name}${s.platformCode ? ` · ${s.platformCode}` : ''} (${s.code})`,
      }))}
      filter={({ options: all }) => all}
      value={value?.id ?? null}
      searchValue={query}
      onSearchChange={setQuery}
      onChange={(id) => onChange(options.find((s) => s.id === id) ?? null)}
      nothingFoundMessage={
        !search ? 'Upiši naziv ili kod' : stops.isFetching ? 'Tražim…' : 'Nema stanica'
      }
      comboboxProps={{ withinPortal: true }}
    />
  )
}
