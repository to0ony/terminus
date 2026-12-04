import { Button, Group, Menu, Select, Stack, Text, TextInput, Title } from '@mantine/core'
import { useDebouncedCallback, useDisclosure } from '@mantine/hooks'
import { notifications } from '@mantine/notifications'
import {
  IconBuildingCommunity,
  IconCircleCheck,
  IconCircleOff,
  IconFileTypePdf,
  IconFileZip,
  IconFilterOff,
  IconPlus,
  IconRoute,
  IconSearch,
  IconX,
} from '@tabler/icons-react'
import { useMemo, useRef, useState } from 'react'
import { BulkBar } from '@/components/DataTable/BulkBar'
import { ColumnsMenu } from '@/components/DataTable/ColumnsMenu'
import { DataTable } from '@/components/DataTable/DataTable'
import { TableFooter } from '@/components/DataTable/TableFooter'
import { useColumns } from '@/components/DataTable/useColumns'
import { useTableParams } from '@/components/DataTable/useTableParams'
import { TableSkeleton } from '@/components/Skeletons'
import { QueryError } from '@/components/QueryError'
import { useAgencies } from '@/features/agencies/queries'
import { formatNumber } from '@/lib/format'
import {
  type Route,
  type RouteSortField,
  type RouteTableParams,
  useRouteTable,
  useSetRoutesActive,
  useSetRoutesAgency,
} from './queries'
import { routeColumns } from './routeColumns'
import { RouteDialog } from './RouteDialog'
import { RoutesPdfDialog } from './RoutesPdfDialog'
import { routeLabel } from './routeLabel'
import { routeTypeOptions } from './routeTypes'
import { showError } from '@/lib/notify'
import { EmptyState } from '@/components/EmptyState'
import { Link } from 'react-router'
import { showUndo } from '@/lib/undo'

const yesNo = (yes: string, no: string) => [
  { value: 'true', label: yes },
  { value: 'false', label: no },
]

/** Filtri u adresi; „Očisti filtre” briše sve njih. */
const filterKeys = ['q', 'agency', 'type', 'active', 'trips', 'alerts']

const boolParam = (value: string | null) => (value ? value === 'true' : undefined)

/** Najviše linija u jednom PDF-u (kao na backendu). */
const maxPdfRoutes = 100

/** 1 linija, 2–4 linije, 5 linija (i 11–14 linija). */
const routesNoun = (count: number) =>
  [2, 3, 4].includes(count % 10) && ![12, 13, 14].includes(count % 100) ? 'linije' : 'linija'

/**
 * Linije: tablica s filtrima, slaganjem i izborom stupaca (stanje u adresi), a
 * odabrane linije se mogu aktivirati, deaktivirati, premjestiti prijevozniku ili
 * ispisati u PDF.
 */
export function RoutesPage() {
  const table = useTableParams(50)
  const searchRef = useRef<HTMLInputElement>(null)
  const [search, setSearch] = useState(table.get('q') ?? '')
  const [newOpened, newRoute] = useDisclosure(false)
  const [pdfOpened, pdf] = useDisclosure(false)
  // Odabrane linije, i s drugih stranica tablice.
  const [selected, setSelected] = useState<Map<string, Route>>(new Map())
  const agencies = useAgencies()
  const showAgency = (agencies.data?.length ?? 0) > 1
  const allColumns = useMemo(() => routeColumns(showAgency), [showAgency])
  const columns = useColumns('routes', allColumns)
  const setActive = useSetRoutesActive()
  const setAgency = useSetRoutesAgency()

  const applySearch = useDebouncedCallback(
    (value: string) => table.setFilter('q', value.trim()),
    300,
  )

  const clearFilters = () => {
    setSearch('')
    table.clearFilters(filterKeys)
  }

  const params: RouteTableParams = {
    Search: table.get('q') ?? undefined,
    AgencyId: table.get('agency') ?? undefined,
    RouteType: table.get('type') ? Number(table.get('type')) : undefined,
    IsActive: boolParam(table.get('active')),
    HasTrips: boolParam(table.get('trips')),
    HasActiveAlert: boolParam(table.get('alerts')),
    SortBy: (table.sort.key as RouteSortField | null) ?? undefined,
    SortDescending: table.sort.descending || undefined,
    Page: table.page,
    PageSize: table.pageSize,
  }
  const routes = useRouteTable(params)
  const filtered = filterKeys.some((key) => table.get(key))
  const totalPages = routes.data ? Math.ceil(routes.data.totalCount / table.pageSize) : 0

  const changeSelection = (ids: Set<string>) => {
    const onPage = new Map(routes.data?.items.map((row) => [row.route.id, row.route]))
    setSelected(
      new Map(
        [...ids].flatMap((id) => {
          const route = selected.get(id) ?? onPage.get(id)
          return route ? [[id, route] as const] : []
        }),
      ),
    )
  }

  const restored = () => notifications.show({ message: 'Vraćeno kako je bilo.' })

  const failed = (error: Error) => showError('Linije nisu promijenjene', error)

  // Skupne izmjene se odmah izvrše; obavijest nudi „Poništi”, koje vraća
  // prijašnje stanje svake linije (aktivnost ili prijevoznika).
  const applyActive = (isActive: boolean) => {
    const before = [...selected.values()]
    setActive.mutate(
      { ids: before.map((r) => r.id), isActive },
      {
        onSuccess: ({ changed }) => {
          setSelected(new Map())
          if (changed === 0) {
            notifications.show({
              message: `Odabrane linije su već ${isActive ? 'aktivne' : 'neaktivne'}.`,
            })
            return
          }
          const ids = before.filter((r) => r.isActive !== isActive).map((r) => r.id)
          showUndo({
            message: isActive
              ? `Aktivirano: ${changed} ${routesNoun(changed)}.`
              : `Deaktivirano: ${changed} ${routesNoun(changed)}. Ne izvoze se u GTFS; vožnje ostaju.`,
            onUndo: () =>
              setActive.mutate(
                { ids, isActive: !isActive },
                { onSuccess: () => restored(), onError: failed },
              ),
          })
        },
        onError: failed,
      },
    )
  }

  const moveToAgency = (agency: { id: string; name: string }) => {
    const before = [...selected.values()]
    setAgency.mutate(
      { ids: before.map((r) => r.id), agencyId: agency.id },
      {
        onSuccess: ({ changed }) => {
          setSelected(new Map())
          if (changed === 0) {
            notifications.show({ message: `Odabrane linije već vozi ${agency.name}.` })
            return
          }
          const previous = new Map<string, string[]>()
          for (const route of before.filter((r) => r.agencyId !== agency.id)) {
            previous.set(route.agencyId, [...(previous.get(route.agencyId) ?? []), route.id])
          }
          showUndo({
            message: `${agency.name}: premješteno ${changed} ${routesNoun(changed)}.`,
            onUndo: () =>
              void Promise.all(
                [...previous].map(([agencyId, ids]) => setAgency.mutateAsync({ ids, agencyId })),
              ).then(restored, failed),
          })
        },
        onError: failed,
      },
    )
  }

  const filterSelect = (key: string, label: string, data: { value: string; label: string }[]) => (
    <Select
      placeholder={label}
      aria-label={label}
      data={data}
      value={table.get(key)}
      onChange={(value) => table.setFilter(key, value)}
      clearable
      w={{ base: '100%', xs: 170 }}
    />
  )

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end">
        <Group gap="sm" align="baseline">
          <Title order={2}>Linije</Title>
          {routes.data && (
            <Text c="dimmed" size="sm">
              {formatNumber(routes.data.totalCount)} linija
            </Text>
          )}
        </Group>
        <Button leftSection={<IconPlus size={16} />} onClick={newRoute.open}>
          Nova linija
        </Button>
      </Group>
      <RouteDialog opened={newOpened} onClose={newRoute.close} />

      <Group gap="sm" align="flex-end">
        <TextInput
          ref={searchRef}
          placeholder="Oznaka ili naziv"
          aria-label="Pretraži linije"
          leftSection={<IconSearch size={16} />}
          value={search}
          onChange={(event) => {
            setSearch(event.currentTarget.value)
            applySearch(event.currentTarget.value)
          }}
          w={{ base: '100%', xs: 240 }}
        />
        {showAgency &&
          filterSelect(
            'agency',
            'Svi prijevoznici',
            agencies.data?.map((a) => ({ value: a.id, label: a.name })) ?? [],
          )}
        {filterSelect('type', 'Sve vrste', routeTypeOptions)}
        {filterSelect('active', 'Aktivne i neaktivne', yesNo('Aktivne', 'Neaktivne'))}
        {filterSelect('trips', 'S vožnjama i bez', yesNo('S vožnjama', 'Bez vožnji'))}
        {filterSelect(
          'alerts',
          'S obavijestima i bez',
          yesNo('S aktivnom obavijesti', 'Bez obavijesti'),
        )}
        <Group gap="xs" ml="auto">
          {filtered && (
            <Button variant="subtle" leftSection={<IconX size={14} />} onClick={clearFilters}>
              Očisti filtre
            </Button>
          )}
          <ColumnsMenu columns={columns} />
        </Group>
      </Group>

      {routes.isPending ? (
        <TableSkeleton rows={10} />
      ) : routes.isError ? (
        <QueryError error={routes.error} onRetry={() => void routes.refetch()} />
      ) : routes.data.items.length === 0 ? (
        filtered ? (
          <EmptyState
            icon={<IconFilterOff size={22} />}
            actions={
              <Button variant="light" onClick={clearFilters}>
                Očisti filtre
              </Button>
            }
          >
            Nijedna linija ne odgovara filtrima.
          </EmptyState>
        ) : (
          <EmptyState
            icon={<IconRoute size={22} />}
            actions={
              <>
                <Button
                  variant="light"
                  leftSection={<IconPlus size={16} />}
                  onClick={newRoute.open}
                >
                  Nova linija
                </Button>
                <Button
                  variant="default"
                  leftSection={<IconFileZip size={16} />}
                  component={Link}
                  to="/gtfs"
                >
                  Uvezi GTFS
                </Button>
              </>
            }
          >
            Još nema linija. Dodaj prvu ručno ili uvezi postojeći GTFS feed.
          </EmptyState>
        )
      ) : (
        <>
          <DataTable
            rows={routes.data.items}
            columns={columns.visible}
            getRowId={(row) => row.route.id}
            getRowHref={(row) => `/routes/${row.route.id}`}
            selection={new Set(selected.keys())}
            onSelectionChange={changeSelection}
            sort={table.sort}
            onSortChange={table.setSort}
            stale={routes.isPlaceholderData}
            onSearchKey={() => searchRef.current?.focus()}
            onPageKey={(step) => {
              const page = table.page + step
              if (page >= 1 && page <= totalPages) {
                table.setPage(page)
              }
            }}
          />
          <TableFooter
            totalCount={routes.data.totalCount}
            page={table.page}
            pageSize={table.pageSize}
            onPage={table.setPage}
            onPageSize={table.setPageSize}
          />
        </>
      )}

      <BulkBar count={selected.size} noun={routesNoun} onClear={() => setSelected(new Map())}>
        <Button
          size="xs"
          variant="light"
          color="green"
          leftSection={<IconCircleCheck size={14} />}
          loading={setActive.isPending && setActive.variables.isActive}
          onClick={() => applyActive(true)}
        >
          Aktiviraj
        </Button>
        <Button
          size="xs"
          variant="light"
          color="red"
          leftSection={<IconCircleOff size={14} />}
          loading={setActive.isPending && !setActive.variables.isActive}
          onClick={() => applyActive(false)}
        >
          Deaktiviraj
        </Button>
        {showAgency && (
          <Menu position="top">
            <Menu.Target>
              <Button
                size="xs"
                variant="light"
                leftSection={<IconBuildingCommunity size={14} />}
                loading={setAgency.isPending}
              >
                Prijevoznik
              </Button>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>Premjesti prijevozniku</Menu.Label>
              {agencies.data?.map((agency) => (
                <Menu.Item key={agency.id} onClick={() => moveToAgency(agency)}>
                  {agency.name}
                </Menu.Item>
              ))}
            </Menu.Dropdown>
          </Menu>
        )}
        <Button
          size="xs"
          variant="light"
          leftSection={<IconFileTypePdf size={14} />}
          disabled={selected.size > maxPdfRoutes}
          title={
            selected.size > maxPdfRoutes
              ? `Najviše ${maxPdfRoutes} linija u jednom PDF-u`
              : undefined
          }
          onClick={pdf.open}
        >
          PDF
        </Button>
      </BulkBar>
      <RoutesPdfDialog
        routes={[...selected.values()].map((route) => ({ id: route.id, label: routeLabel(route) }))}
        opened={pdfOpened}
        onClose={pdf.close}
      />
    </Stack>
  )
}
