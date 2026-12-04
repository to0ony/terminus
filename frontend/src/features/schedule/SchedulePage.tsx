import {
  ActionIcon,
  Alert,
  Anchor,
  Badge,
  Box,
  Button,
  Chip,
  type ComboboxData,
  Divider,
  Grid,
  Group,
  List,
  Modal,
  Paper,
  ScrollArea,
  SegmentedControl,
  Select,
  Stack,
  Text,
  Title,
  Tooltip,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { notifications } from '@mantine/notifications'
import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconArrowsExchange,
  IconDeviceFloppy,
  IconPencil,
  IconZoomIn,
  IconZoomOut,
} from '@tabler/icons-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useBlocker, useParams, useSearchParams } from 'react-router'
import { ApiError, errorMessage } from '@/api/errors'
import { PageBreadcrumbs } from '@/components/PageBreadcrumbs'
import { BlockSkeleton, ChartSkeleton } from '@/components/Skeletons'
import { QueryError } from '@/components/QueryError'
import { useCalendars } from '@/features/calendars/queries'
import { directionOptions } from '@/features/routes/directions'
import { useRoute, useRoutePatterns } from '@/features/routes/queries'
import { RouteBadge } from '@/features/routes/RouteBadge'
import { useSeasons } from '@/features/seasons/queries'
import { useRouteVariants, variantDirections } from '@/features/variants/queries'
import {
  changes,
  clampView,
  drawnTrip,
  firstDeparture,
  formatTime,
  fromResponse,
  hour,
  lastArrival,
  moveStop,
  rowIndexes,
  rowPositions,
  shiftTrip,
  stretchTrip,
  templateTrip,
  tripFrom,
  tripFromVariant,
  variantOffsets,
  validateTrip,
  type View,
} from './model'
import { type Schedule, useSaveSchedule, useSchedule } from './queries'
import { MirrorDialog } from './MirrorDialog'
import { CopyDialog, TaktDialog } from './RepeatDialog'
import { type Drawing, ScheduleChart } from './ScheduleChart'
import { TripPanel } from './TripPanel'
import { useScheduleEditor } from './useScheduleEditor'
import {
  busiest,
  counterpart,
  type DayTypeGroup,
  type DayTypeOption,
  dayTypeGroups,
  defaultDayType,
  statusLabel,
} from './dayTypes'
import { routeLabel } from '@/features/routes/routeLabel'
import { formatDate } from '@/lib/format'
import { isCtrl, isTyping } from '@/lib/keyboard'

const noCalendar = '00000000-0000-0000-0000-000000000000'

/** Širina oznaka u zaglavlju, da kontrole stoje u stupcu. */
const labelWidth = 72

/**
 * Grafikon voznog reda linije (?dir=0|1&cal=<kalendar>&cmp=<kalendar>):
 * vožnje jednog smjera i tipa dana kao crte kroz stanice i vrijeme, s
 * uređivanjem povlačenjem, kopiranjem i generatorom takta.
 * `mirror=<varijanta>&from=<varijanta>` otvara preslikavanje vožnji iz
 * suprotnog smjera (nakon "Povratni smjer" s vožnjama).
 */
export function SchedulePage() {
  const { routeId = '' } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const route = useRoute(routeId)
  const patterns = useRoutePatterns(routeId)
  const routeVariants = useRouteVariants(routeId)
  const calendars = useCalendars({ PageSize: 100 })
  const seasons = useSeasons()

  // Smjerovi iz varijanti; linija bez varijanti (stari podaci) ih uzima iz vožnji.
  const ready = patterns.isSuccess && routeVariants.isSuccess
  const directions =
    routeVariants.data && routeVariants.data.length > 0
      ? variantDirections(routeVariants.data)
      : directionOptions(patterns.data ?? [])
  const direction = directions.length
    ? Number(
        directions.find((d) => d.value === searchParams.get('dir'))?.value ?? directions[0].value,
      )
    : (routeVariants.data?.find((v) => v.directionId !== null)?.directionId ??
      patterns.data?.find((p) => p.directionId !== null)?.directionId ??
      null)

  // Broj vožnji po kalendaru dolazi uz svaki odgovor; dok tip dana nije
  // odabran, traži se kalendar koji ne postoji, pa odgovor nema vožnji.
  const calendarParam = searchParams.get('cal')
  const schedule = useSchedule(routeId, direction, calendarParam ?? noCalendar, ready)
  const counts = useMemo(() => schedule.data?.tripCounts ?? {}, [schedule.data])

  const groups = useMemo(
    () => dayTypeGroups(seasons.data ?? [], calendars.data?.items ?? [], counts, todayIso()),
    [seasons.data, calendars.data, counts],
  )
  const dayTypes = useMemo(() => groups.flatMap((g) => g.options), [groups])

  const calendarId = calendarParam ?? defaultDayType(groups)?.id ?? null
  const current = dayTypes.find((d) => d.id === calendarId)
  const group = groups.find((g) => g.id === current?.groupId)
  const twin = current ? counterpart(groups, current) : null

  // Bez vožnji u odabranom tipu dana predložak dolazi iz istog tipa druge
  // sezone (npr. prošle godine), inače iz tipa s najviše vožnji u sezoni.
  const compareParam = searchParams.get('cmp')
  const fallback = twin && twin.count > 0 ? twin : group ? busiest(group.options) : null
  const compareId =
    compareParam === 'none'
      ? null
      : (compareParam ??
        (current &&
        current.count === 0 &&
        fallback &&
        fallback.count > 0 &&
        fallback.id !== calendarId
          ? fallback.id
          : null))

  // Usporedba u boji svog tipa dana; isti tip druge sezone ima istu boju, pa je siv.
  const comparedType = dayTypes.find((d) => d.id === compareId)
  const ghostColor =
    comparedType && comparedType.color !== current?.color ? comparedType.color : 'gray'

  const shown = useSchedule(routeId, direction, calendarId, ready && calendarId !== null)
  const compared = useSchedule(routeId, direction, compareId, compareId !== null)

  const setParam = (key: string, value: string | null) =>
    setSearchParams(
      (params) => {
        if (value === null) {
          params.delete(key)
        } else {
          params.set(key, value)
        }
        return params
      },
      { replace: true },
    )

  // Nova sezona: njen tip dana s najviše vožnji, a usporedba počinje ispočetka.
  const selectSeason = (groupId: string) => {
    const target = groups.find((g) => g.id === groupId)
    if (!target) {
      return
    }
    setSearchParams(
      (params) => {
        params.set('cal', busiest(target.options).id)
        params.delete('cmp')
        return params
      },
      { replace: true },
    )
  }

  if (route.isPending || patterns.isPending || routeVariants.isPending) {
    return <ChartSkeleton />
  }
  if (route.isError) {
    return <QueryError error={route.error} onRetry={() => void route.refetch()} />
  }

  return (
    <Stack gap="md">
      <PageBreadcrumbs
        items={[
          { label: 'Linije', to: '/routes' },
          { label: routeLabel(route.data), to: `/routes/${routeId}` },
          { label: 'Grafikon voznog reda' },
        ]}
      />

      <Group gap="sm" wrap="nowrap">
        <RouteBadge route={route.data} size="lg" />
        <Title order={2}>Grafikon voznog reda</Title>
      </Group>

      <Paper withBorder p="sm">
        <Stack gap="xs">
          {directions.length > 0 && (
            <SegmentedControl
              value={String(direction)}
              onChange={(value) => setParam('dir', value)}
              data={directions}
              w="fit-content"
            />
          )}
          {groups.length > 1 && group && (
            <Group gap="xs">
              <Text size="sm" c="dimmed" w={labelWidth}>
                Sezona
              </Text>
              <Select
                size="xs"
                w={260}
                data={seasonData(groups)}
                value={group.id}
                onChange={(value) => value && selectSeason(value)}
                renderOption={({ option }) => {
                  const g = groups.find((x) => x.id === option.value)!
                  return (
                    <Group gap={6} wrap="nowrap">
                      <span>{g.name}</span>
                      <Text span size="xs" c="dimmed">
                        {g.status === 'upcoming' && g.startDate
                          ? `buduća · od ${formatDate(g.startDate)}`
                          : statusLabel[g.status]}
                      </Text>
                    </Group>
                  )
                }}
                allowDeselect={false}
              />
              {group.status !== 'other' && (
                <Badge
                  variant="light"
                  color={
                    group.status === 'current'
                      ? 'green'
                      : group.status === 'upcoming'
                        ? 'orange'
                        : 'gray'
                  }
                  tt="none"
                >
                  {group.status === 'upcoming' && group.startDate
                    ? `buduća · počinje ${formatDate(group.startDate)}`
                    : statusLabel[group.status]}
                </Badge>
              )}
            </Group>
          )}
          {group && (
            <Group gap="xs" wrap="nowrap" align="center">
              <Text size="sm" c="dimmed" w={labelWidth} style={{ flexShrink: 0 }}>
                Tip dana
              </Text>
              <ScrollArea type="auto" scrollbarSize={4} style={{ minWidth: 0 }}>
                <SegmentedControl
                  size="sm"
                  value={calendarId ?? ''}
                  onChange={(value) => setParam('cal', value)}
                  data={group.options.map((d) => ({
                    value: d.id,
                    label: <DayTypeLabel option={d} />,
                  }))}
                />
              </ScrollArea>
            </Group>
          )}
          <Group gap="xs">
            <Text size="sm" c="dimmed" w={labelWidth}>
              Usporedi
            </Text>
            <Select
              size="xs"
              w={260}
              data={compareData(groups, calendarId)}
              value={compareId ?? 'none'}
              onChange={(value) => setParam('cmp', value)}
              leftSection={
                comparedType && (
                  <Box
                    w={10}
                    h={3}
                    style={{
                      borderRadius: 2,
                      background: `var(--mantine-color-${ghostColor}-${ghostColor === 'gray' ? '5' : 'filled'})`,
                    }}
                  />
                )
              }
              renderOption={({ option }) =>
                dayTypes.find((d) => d.id === option.value)?.name ?? option.label
              }
              allowDeselect={false}
            />
            {twin && twin.id !== compareId && (
              <Button
                size="xs"
                variant="subtle"
                leftSection={<IconArrowsExchange size={14} />}
                onClick={() => setParam('cmp', twin.id)}
              >
                isti tip u: {groups.find((g) => g.id === twin.groupId)?.name}
              </Button>
            )}
          </Group>
        </Stack>
      </Paper>

      {dayTypes.length === 0 && seasons.isSuccess && calendars.isSuccess ? (
        <Alert color="yellow" variant="light">
          Nema tipova dana. Napravi sezonu na stranici{' '}
          <Anchor component={Link} to="/calendars" size="sm">
            Kalendari
          </Anchor>
          .
        </Alert>
      ) : shown.isError ? (
        <QueryError error={shown.error} onRetry={() => void shown.refetch()} />
      ) : !shown.data || !current ? (
        <BlockSkeleton h={480} />
      ) : (
        <ScheduleEditor
          // Novi podaci (drugi tip dana, smjer ili nakon spremanja) počinju ispočetka.
          key={`${direction}-${calendarId}-${shown.dataUpdatedAt}`}
          routeId={routeId}
          direction={direction}
          dayType={current}
          dayTypes={dayTypes}
          schedule={shown.data}
          ghosts={compared.data?.trips ?? []}
          ghostColor={ghostColor}
          onReload={() => void shown.refetch()}
        />
      )}
    </Stack>
  )
}

interface ScheduleEditorProps {
  routeId: string
  direction: number | null
  dayType: DayTypeOption
  dayTypes: DayTypeOption[]
  schedule: Schedule
  ghosts: Schedule['trips']
  ghostColor: string
  onReload: () => void
}

function ScheduleEditor({
  routeId,
  direction,
  dayType,
  dayTypes,
  schedule,
  ghosts,
  ghostColor,
  onReload,
}: ScheduleEditorProps) {
  const original = useMemo(() => schedule.trips.map(fromResponse), [schedule])
  const approximate = schedule.timeMode === 'Approximate'
  const editor = useScheduleEditor(original)
  const save = useSaveSchedule(routeId)
  const ghostTrips = useMemo(() => ghosts.map(fromResponse), [ghosts])
  const [copyOpened, copy] = useDisclosure(false)
  const [taktOpened, takt] = useDisclosure(false)
  const [searchParams, setSearchParams] = useSearchParams()
  const [mirrorOpened, setMirrorOpened] = useState(() => searchParams.has('mirror'))
  const closeMirror = () => {
    setMirrorOpened(false)
    if (searchParams.has('mirror') || searchParams.has('from')) {
      setSearchParams(
        (params) => {
          params.delete('mirror')
          params.delete('from')
          return params
        },
        { replace: true },
      )
    }
  }

  const variants = schedule.variants
  const [shownVariants, setShownVariants] = useState<string[]>(() => variants.map((v) => v.id))
  const [activeId, setActiveId] = useState<string | null>(variants[0]?.id ?? null)
  const active = variants.find((v) => v.id === activeId) ?? null
  // Kliknute točke nove vožnje; null izvan crtanja.
  const [anchors, setAnchors] = useState<{ index: number; time: number }[] | null>(null)

  const names = useMemo(() => new Map(schedule.stops.map((s) => [s.id, s.name])), [schedule])
  const stopName = (id: string) => names.get(id) ?? '?'

  // Vožnje drugih tipova dana (premještene u panelu) i skrivenih varijanti ne crtaju se.
  const hiddenVariants = new Set(
    variants.filter((v) => !shownVariants.includes(v.id)).map((v) => v.id),
  )
  const visible = editor.trips.filter(
    (t) =>
      t.serviceCalendarId === dayType.id &&
      !(t.variantId !== null && hiddenVariants.has(t.variantId)),
  )
  const shownGhosts = ghostTrips.filter(
    (t) => !(t.variantId !== null && hiddenVariants.has(t.variantId)),
  )

  // Redci: stanice prikazanih varijanti (i one po kojoj nastaju nove vožnje) te vožnji.
  const stops = useMemo(() => {
    const ids = schedule.stops.map((s) => s.id)
    if (variants.length === 0) {
      return schedule.stops
    }
    const used = new Set<number>()
    const mark = (stopIds: string[]) => rowIndexes(ids, stopIds).forEach((row) => used.add(row))
    for (const variant of variants) {
      if (shownVariants.includes(variant.id) || variant.id === activeId) {
        mark(variant.stops.map((s) => s.stopId))
      }
    }
    for (const trip of [...visible, ...shownGhosts]) {
      mark(trip.stopTimes.map((st) => st.stopId))
    }
    return schedule.stops.filter((_, row) => used.has(row))
  }, [schedule, variants, shownVariants, activeId, visible, shownGhosts])
  const rowIds = stops.map((s) => s.id)

  const positions = useMemo(
    () =>
      rowPositions(
        stops.map((s) => s.id),
        // Varijante daju vremena vožnje i kad linija još nema vožnji.
        [...original, ...ghostTrips, ...variants.map((v) => tripFromVariant(v, 0, ''))],
      ),
    [stops, original, ghostTrips, variants],
  )

  const errors = useMemo(() => {
    const result = new Map<string, string>()
    for (const trip of editor.trips) {
      const error = validateTrip(trip, (id) => names.get(id) ?? '?')
      if (error) {
        result.set(trip.key, error)
      }
    }
    return result
  }, [editor.trips, names])
  const invalid = useMemo(() => new Set(errors.keys()), [errors])

  const pending = useMemo(() => changes(original, editor.trips), [original, editor.trips])
  const dirty = pending.upserts.length + pending.deletes.length > 0

  // Dan voznog reda: od prvog do zadnjeg vremena, zaokruženo na sat.
  const span = useMemo<View>(() => {
    const all = [...original, ...ghostTrips]
    if (all.length === 0) {
      return [4 * hour, 25 * hour]
    }
    const start = Math.min(...all.map((t) => t.stopTimes[0].arrivalTime))
    const end = Math.max(...all.map((t) => t.stopTimes.at(-1)!.departureTime))
    // Sat prije i poslije, da stanu i nove vožnje na rubovima dana.
    return [
      Math.max(0, Math.floor(start / hour) * hour - hour),
      Math.ceil(end / hour) * hour + hour,
    ]
  }, [original, ghostTrips])
  const [viewState, setView] = useState<View | null>(null)
  const view = clampView(viewState ?? span, span)

  // Nove vožnje nastaju po odabranoj varijanti; linija bez varijanti kopira postojeću vožnju.
  const templateSource = visible.length > 0 ? visible : ghostTrips
  const mainTemplate = active ? null : templateTrip(templateSource)
  const preview = active
    ? rowIndexes(
        rowIds,
        active.stops.map((s) => s.stopId),
      ).map((row, i) => ({ row, offset: variantOffsets(active).departure[i] }))
    : mainTemplate
      ? rowIndexes(
          rowIds,
          mainTemplate.stopTimes.map((st) => st.stopId),
        ).map((row, i) => ({
          row,
          offset: mainTemplate.stopTimes[i].departureTime - firstDeparture(mainTemplate),
        }))
      : null
  const canCreate = active !== null || mainTemplate !== null
  // Trajanje vožnje predloška: zadano trajanje novih okvirnih vožnji u taktu.
  const templateDuration = active
    ? (variantOffsets(active).arrival.at(-1) ?? 0)
    : mainTemplate
      ? lastArrival(mainTemplate) - firstDeparture(mainTemplate)
      : 0

  /** Nove vožnje s polascima; uz <paramref name="duration"/> i s dolaskom na terminus (okvirno). */
  const create = (departures: number[], duration?: number) => {
    const created = departures.flatMap((t) => {
      const template = active ? null : templateTrip(templateSource, t)
      const trip = active
        ? tripFromVariant(active, t, dayType.id)
        : template
          ? tripFrom(template, t, dayType.id)
          : null
      if (!trip) {
        return []
      }
      return [duration === undefined ? trip : stretchTrip(trip, t, t + duration)]
    })
    if (created.length === 0) {
      return
    }
    editor.apply(
      (trips) => [...trips, ...created],
      created.map((t) => t.key),
    )
  }

  /** Nacrtana vožnja ide u vozni red, a crtanje se nastavlja sljedećom. */
  const finishDrawing = (points: { index: number; time: number }[]) => {
    if (!active || points.length === 0) {
      return
    }
    const trip = drawnTrip(active, points, dayType.id)
    editor.apply((trips) => [...trips, trip], [trip.key])
    setAnchors([])
  }

  const drawing: Drawing | null =
    active && anchors !== null
      ? {
          rows: rowIndexes(
            rowIds,
            active.stops.map((s) => s.stopId),
          ),
          anchors,
          preview: anchors.length > 0 ? drawnTrip(active, anchors, dayType.id) : null,
          names: active.stops.map((s) => stopName(s.stopId)),
        }
      : null

  const shiftSelected = (delta: number) =>
    editor.apply((trips) =>
      trips.map((t) => (editor.selected.includes(t.key) ? shiftTrip(t, delta) : t)),
    )

  const deleteSelected = () =>
    editor.apply((trips) => trips.filter((t) => !editor.selected.includes(t.key)), [])

  const copySelected = (interval: number, times: number) => {
    const sources = editor.trips.filter((t) => editor.selected.includes(t.key))
    const created = sources.flatMap((source) =>
      Array.from({ length: times }, (_, i) =>
        tripFrom(source, firstDeparture(source) + interval * (i + 1), source.serviceCalendarId),
      ),
    )
    editor.apply(
      (trips) => [...trips, ...created],
      created.map((t) => t.key),
    )
  }

  /** Kopije s istim vremenima u drugom tipu dana; tamo se vide nakon spremanja. */
  const copyToDayType = (calendarId: string, keys: string[] | null) => {
    const sources = keys ? editor.trips.filter((t) => keys.includes(t.key)) : visible
    const created = sources.map((source) => tripFrom(source, firstDeparture(source), calendarId))
    if (created.length === 0) {
      return
    }
    editor.apply((trips) => [...trips, ...created])
    const target = dayTypes.find((d) => d.id === calendarId)?.label ?? 'drugi tip dana'
    notifications.show({
      message: `${created.length} ${created.length === 1 ? 'vožnja kopirana' : 'vožnji kopirano'} u „${target}”. Nakon spremanja ih uredi u tom tipu dana.`,
    })
  }

  // Nespremljene izmjene: upozorenje pri odlasku sa stranice ili promjeni tipa dana.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => dirty && currentLocation !== nextLocation,
  )
  useEffect(() => {
    if (!dirty) {
      return
    }
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  const submit = () =>
    save.mutate(
      { directionId: direction, upserts: pending.upserts, deletes: pending.deletes },
      {
        onSuccess: () =>
          notifications.show({
            color: 'green',
            message: `Spremljeno: ${pending.upserts.length} novih ili izmijenjenih, ${pending.deletes.length} obrisanih vožnji.`,
          }),
      },
    )

  const saveError = save.error instanceof ApiError ? save.error : null
  const zoom = (factor: number) => {
    const center = (view[0] + view[1]) / 2
    const half = ((view[1] - view[0]) * factor) / 2
    setView(clampView([center - half, center + half], span))
  }

  /** Odabire sljedeću ili prethodnu vožnju po polasku; bez odabira prvu ili zadnju. */
  const selectNext = (step: 1 | -1) => {
    const ordered = [...visible].sort((a, b) => firstDeparture(a) - firstDeparture(b))
    if (ordered.length === 0) {
      return
    }
    const current = ordered.findIndex((t) => editor.selected.includes(t.key))
    const index =
      current === -1
        ? step === 1
          ? 0
          : ordered.length - 1
        : Math.min(Math.max(current + step, 0), ordered.length - 1)
    editor.select([ordered[index].key])
  }

  // Tipkovnica: pomak, brisanje, poništavanje, spremanje.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // Spremanje radi i iz polja za unos, i ne otvara spremanje stranice u pregledniku.
      if (isCtrl(event, 's')) {
        event.preventDefault()
        if (dirty && invalid.size === 0 && !save.isPending) {
          submit()
        }
        return
      }
      if (isTyping(event.target)) {
        return
      }
      const ctrl = event.ctrlKey || event.metaKey
      if (anchors !== null && ['Enter', 'Escape', 'Backspace'].includes(event.key)) {
        // Crtanje: Enter završava vožnju, Backspace briše zadnju točku, Esc odustaje.
        if (event.key === 'Enter') {
          finishDrawing(anchors)
        } else if (event.key === 'Backspace') {
          setAnchors(anchors.slice(0, -1))
        } else {
          setAnchors(anchors.length > 0 ? [] : null)
        }
      } else if (ctrl && event.key.toLowerCase() === 'z' && !event.shiftKey) {
        editor.undo()
      } else if (
        ctrl &&
        (event.key.toLowerCase() === 'y' || (event.key.toLowerCase() === 'z' && event.shiftKey))
      ) {
        editor.redo()
      } else if (isCtrl(event, 'a')) {
        editor.select(visible.map((t) => t.key))
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        selectNext(event.key === 'ArrowUp' ? -1 : 1)
      } else if (!ctrl && (event.key === '+' || event.key === '=')) {
        zoom(0.5)
      } else if (!ctrl && event.key === '-') {
        zoom(2)
      } else if (!ctrl && event.key === '0') {
        setView(span)
      } else if (!ctrl && event.key.toLowerCase() === 'n' && active) {
        setAnchors([])
      } else if (
        editor.selected.length > 0 &&
        (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
      ) {
        const step = (event.shiftKey ? 5 : 1) * 60
        shiftSelected(event.key === 'ArrowLeft' ? -step : step)
      } else if (
        editor.selected.length > 0 &&
        (event.key === 'Delete' || event.key === 'Backspace')
      ) {
        deleteSelected()
      } else if (event.key === 'Escape') {
        editor.select([])
      } else {
        return
      }
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <>
      <Group justify="space-between">
        <Group gap="xs">
          <Badge color={dayType.color} variant="light" size="lg" tt="none">
            {tripsText(visible.length)}
          </Badge>
          <Text size="sm" c="dimmed">
            {formatTime(view[0] % (24 * hour))} – {formatTime(view[1] % (24 * hour))}
          </Text>
        </Group>
        <Group gap="xs">
          <Tooltip label="Približi (+)">
            <ActionIcon variant="default" onClick={() => zoom(0.5)} aria-label="Približi">
              <IconZoomIn size={16} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Udalji (−)">
            <ActionIcon variant="default" onClick={() => zoom(2)} aria-label="Udalji">
              <IconZoomOut size={16} />
            </ActionIcon>
          </Tooltip>
          <Button size="xs" variant="default" onClick={() => setView(span)}>
            Cijeli dan
          </Button>
          <Divider orientation="vertical" />
          <Tooltip label="Poništi (Ctrl+Z)">
            <ActionIcon
              variant="default"
              onClick={editor.undo}
              disabled={!editor.canUndo}
              aria-label="Poništi"
            >
              <IconArrowBackUp size={16} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Ponovi (Ctrl+Y)">
            <ActionIcon
              variant="default"
              onClick={editor.redo}
              disabled={!editor.canRedo}
              aria-label="Ponovi"
            >
              <IconArrowForwardUp size={16} />
            </ActionIcon>
          </Tooltip>
          <Button
            leftSection={<IconDeviceFloppy size={16} />}
            onClick={submit}
            loading={save.isPending}
            disabled={!dirty || invalid.size > 0}
          >
            Spremi{dirty ? ` (${pending.upserts.length + pending.deletes.length})` : ''}
          </Button>
        </Group>
      </Group>

      <Paper withBorder p="xs">
        {variants.length === 0 ? (
          <Text size="sm" c="dimmed">
            Linija u ovom smjeru nema varijanti, pa nove vožnje kopiraju vremena postojećih.
            Varijante se dodaju na stranici linije.
          </Text>
        ) : (
          <Stack gap="xs">
            <Group gap="xs" align="center">
              <Text size="sm" c="dimmed">
                Varijante:
              </Text>
              <Chip.Group multiple value={shownVariants} onChange={setShownVariants}>
                <Group gap={6}>
                  {variants.map((v) => (
                    <Chip key={v.id} value={v.id} size="xs" variant="outline">
                      {v.name} ({v.tripCount})
                    </Chip>
                  ))}
                </Group>
              </Chip.Group>
            </Group>
            <Group gap="xs" align="center">
              <Text size="sm" c="dimmed">
                Nove vožnje po:
              </Text>
              <Select
                size="xs"
                w={280}
                data={variants.map((v) => ({ value: v.id, label: v.name }))}
                value={activeId}
                onChange={(value) => {
                  setActiveId(value)
                  setAnchors((current) => (current === null ? null : []))
                }}
                allowDeselect={false}
              />
              <Button
                size="xs"
                variant={anchors !== null ? 'filled' : 'default'}
                leftSection={<IconPencil size={14} />}
                onClick={() => setAnchors(anchors === null ? [] : null)}
              >
                {anchors !== null ? 'Završi crtanje' : 'Nacrtaj vožnju'}
              </Button>
              <Tooltip
                label={
                  dirty
                    ? 'Prvo spremi ili poništi izmjene'
                    : 'Povratak za svaki polazak suprotnog smjera, s okretom na terminusu'
                }
              >
                <Button
                  size="xs"
                  variant="default"
                  leftSection={<IconArrowsExchange size={14} />}
                  disabled={dirty}
                  onClick={() => setMirrorOpened(true)}
                >
                  Preslikaj iz suprotnog smjera
                </Button>
              </Tooltip>
            </Group>
          </Stack>
        )}
      </Paper>

      {anchors !== null && active && (
        <Alert color="blue" variant="light" p="xs">
          <Text size="sm">
            Klikni polazak na prvoj stanici ({stopName(active.stops[0].stopId)}), pa po želji
            vremena na sljedećim stanicama, i završi klikom na zadnjoj stanici (
            {stopName(active.stops.at(-1)!.stopId)}) ili tipkom Enter. Stanice između računaju se po
            vremenima vožnje varijante. Backspace briše zadnju točku, Esc odustaje.
          </Text>
        </Alert>
      )}

      {invalid.size > 0 && (
        <Alert color="red" variant="light">
          {invalid.size} vožnji ima neispravna vremena (crveno). Ispravi ih prije spremanja.
        </Alert>
      )}
      {save.isError && (
        <Alert color="red" variant="light" title="Spremanje nije uspjelo">
          <Text size="sm">{errorMessage(save.error)}</Text>
          {saveError && Object.values(saveError.fieldErrors).length > 0 && (
            <List size="sm" mt="xs">
              {[...new Set(Object.values(saveError.fieldErrors).flat())]
                .slice(0, 8)
                .map((message) => (
                  <List.Item key={message}>{message}</List.Item>
                ))}
            </List>
          )}
          {saveError?.status === 409 && (
            <Button size="xs" mt="xs" variant="light" onClick={onReload}>
              Učitaj ponovno (izmjene se odbacuju)
            </Button>
          )}
        </Alert>
      )}

      {stops.some((s) => !s.isActive) && (
        <Alert color="red" variant="light" p="xs">
          <Text size="sm">
            Stanice označene crvenom točkom su neaktivne: vožnje ih preskaču (izvoz, polasci, vozni
            red), a ostale stanice zadržavaju svoja vremena.
          </Text>
        </Alert>
      )}

      {stops.length === 0 ? (
        <Alert color="yellow" variant="light">
          Linija u ovom smjeru nema ni varijanti ni vožnji, pa nema redoslijeda stanica. Dodaj
          varijantu na stranici linije, pa ovdje dodaj vožnje.
        </Alert>
      ) : (
        <Grid gap="md">
          <Grid.Col span={{ base: 12, lg: 9 }}>
            <Paper withBorder p="xs">
              <ScheduleChart
                stops={stops}
                positions={positions}
                trips={visible}
                ghosts={ghostTrips}
                ghostColor={ghostColor}
                color={dayType.color}
                selected={editor.selected}
                invalid={invalid}
                view={view}
                span={span}
                onViewChange={setView}
                onSelect={editor.select}
                onShiftTrips={(keys, delta) =>
                  editor.apply((trips) =>
                    trips.map((t) => (keys.includes(t.key) ? shiftTrip(t, delta) : t)),
                  )
                }
                onShiftStop={(key, index, delta, cascade) =>
                  editor.apply((trips) =>
                    trips.map((t) =>
                      t.key === key ? moveStop(t, index, delta, cascade, approximate) : t,
                    ),
                  )
                }
                approximate={approximate}
                onCreate={canCreate ? (departure) => create([departure]) : null}
                preview={preview}
                drawing={drawing}
                onDrawPoint={(index, time) => {
                  const next = [...(anchors ?? []), { index, time }]
                  if (active && index === active.stops.length - 1) {
                    finishDrawing(next)
                  } else {
                    setAnchors(next)
                  }
                }}
              />
            </Paper>
          </Grid.Col>
          <Grid.Col span={{ base: 12, lg: 3 }}>
            <TripPanel
              trips={visible}
              selected={editor.selected}
              errors={errors}
              stopName={stopName}
              calendars={dayTypes.map((d) => ({ value: d.id, label: d.label }))}
              dayTypeId={dayType.id}
              onChange={(key, update) =>
                editor.apply((trips) => trips.map((t) => (t.key === key ? update(t) : t)))
              }
              onChangeSelected={(update) =>
                editor.apply((trips) =>
                  trips.map((t) => (editor.selected.includes(t.key) ? update(t) : t)),
                )
              }
              onShift={shiftSelected}
              onCopy={copy.open}
              onCopyTo={copyToDayType}
              onDelete={deleteSelected}
              onTakt={takt.open}
              canCreate={canCreate}
              approximate={approximate}
            />
          </Grid.Col>
        </Grid>
      )}

      <CopyDialog
        opened={copyOpened}
        count={editor.selected.length}
        onClose={copy.close}
        onCopy={copySelected}
      />
      <MirrorDialog
        opened={mirrorOpened && !dirty}
        onClose={closeMirror}
        onSaved={closeMirror}
        routeId={routeId}
        direction={direction}
        variants={variants}
        initialTarget={searchParams.get('mirror')}
        initialSource={searchParams.get('from')}
        dayTypes={dayTypes}
      />
      <TaktDialog
        opened={taktOpened}
        onClose={takt.close}
        onCreate={create}
        existing={visible.map(firstDeparture)}
        template={active?.name ?? null}
        duration={approximate ? templateDuration : null}
      />

      <Modal
        opened={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        title="Nespremljene izmjene"
        size="sm"
      >
        <Stack gap="md">
          <Text size="sm">
            Grafikon ima {pending.upserts.length + pending.deletes.length} nespremljenih izmjena.
            Ako nastaviš, izgubit će se.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => blocker.reset?.()}>
              Ostani
            </Button>
            <Button color="red" onClick={() => blocker.proceed?.()}>
              Odbaci izmjene
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  )
}

/** Tip dana u segmentiranoj kontroli: točka u boji, naziv i broj vožnji. */
function DayTypeLabel({ option }: { option: DayTypeOption }) {
  return (
    <Group gap={6} wrap="nowrap" opacity={option.count === 0 ? 0.6 : 1}>
      <Box
        w={8}
        h={8}
        style={{ borderRadius: '50%', background: `var(--mantine-color-${option.color}-filled)` }}
      />
      <span>{option.name}</span>
      <Badge
        size="xs"
        variant="light"
        color={option.count === 0 ? 'gray' : option.color}
        circle={option.count < 10}
      >
        {option.count}
      </Badge>
    </Group>
  )
}

/** Sezone u izborniku: aktualne gore, istekle u svojoj skupini. */
function seasonData(groups: DayTypeGroup[]): ComboboxData {
  const item = (g: DayTypeGroup) => ({ value: g.id, label: g.name })
  const active = groups.filter((g) => g.status !== 'expired')
  const expired = groups.filter((g) => g.status === 'expired')
  return expired.length === 0
    ? active.map(item)
    : [
        { group: 'Aktualne', items: active.map(item) },
        { group: 'Istekle', items: expired.map(item) },
      ]
}

/** Tipovi dana za usporedbu, grupirani po sezoni, bez odabranog. */
function compareData(groups: DayTypeGroup[], calendarId: string | null): ComboboxData {
  return [
    { value: 'none', label: 'ništa' },
    ...groups
      .map((g) => ({
        group: g.name,
        items: g.options
          .filter((d) => d.id !== calendarId)
          .map((d) => ({ value: d.id, label: d.label })),
      }))
      .filter((g) => g.items.length > 0),
  ]
}

function tripsText(count: number): string {
  const rem10 = count % 10
  const rem100 = count % 100
  const word =
    rem10 === 1 && rem100 !== 11
      ? 'vožnja'
      : rem10 >= 2 && rem10 <= 4 && (rem100 < 12 || rem100 > 14)
        ? 'vožnje'
        : 'vožnji'
  return `${count} ${word}`
}

/** Današnji datum (YYYY-MM-DD) u zoni preglednika. */
function todayIso(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}
