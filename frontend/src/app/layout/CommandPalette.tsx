import { Group, Kbd, Text, UnstyledButton } from '@mantine/core'
import { useDebouncedValue, useOs } from '@mantine/hooks'
import { createSpotlight, Spotlight } from '@mantine/spotlight'
import { IconChartLine, IconMapPin, IconSearch } from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { api } from '@/api/client'
import { unwrap } from '@/api/errors'
import { routeListQuery } from '@/features/routes/queries'
import { RouteBadge } from '@/features/routes/RouteBadge'
import { navigation } from './navigation'
import classes from './CommandPalette.module.css'

const [store, palette] = createSpotlight()

/**
 * Označi prvi rezultat (kao Mantineov selectAction, koji paket ne izvozi):
 * atribut data-selected za prikaz i Enter, indeks u stanju za strelice.
 */
function selectFirst() {
  const list = store.getState().listId
  const actions = list ? document.querySelectorAll(`#${list} [data-action]`) : []
  if (actions.length === 0) {
    return
  }
  document.querySelector(`#${list} [data-selected]`)?.removeAttribute('data-selected')
  actions[0].setAttribute('data-selected', 'true')
  store.updateState((state) => ({ ...state, selected: 0 }))
}

/** Koliko linija i stanica pretraga nudi. */
const limit = 8

/** "grafikon 7" vodi na grafikon linije umjesto na njezinu stranicu. */
const schedulePrefix = /^grafikon\s+/i

/**
 * Brza pretraga (Ctrl+K): stranice, linije i stanice po oznaci ili nazivu.
 * Upit "grafikon <linija>" otvara grafikon voznog reda linije.
 */
export function CommandPalette() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [debounced] = useDebouncedValue(query.trim(), 200)
  const toSchedule = schedulePrefix.test(debounced)
  const term = debounced.replace(schedulePrefix, '')
  const searching = term.length > 0

  const routes = useQuery({
    ...routeListQuery({ Search: term, PageSize: limit }),
    enabled: searching,
  })
  const stops = useQuery({
    queryKey: ['stops', 'palette', term],
    queryFn: async () =>
      unwrap(await api.GET('/api/stops', { params: { query: { Search: term, PageSize: limit } } })),
    enabled: searching && !toSchedule,
  })

  const needle = query.trim().toLocaleLowerCase('hr')
  const pages = toSchedule
    ? []
    : navigation.filter((item) => item.label.toLocaleLowerCase('hr').includes(needle))
  const routeItems = searching ? (routes.data?.items ?? []) : []
  const stopItems = searching && !toSchedule ? (stops.data?.items ?? []) : []
  const loading = searching && (routes.isFetching || stops.isFetching)
  const count = pages.length + routeItems.length + stopItems.length

  // Prvi rezultat je odabran, pa Enter odmah otvara najbolji pogodak.
  useEffect(() => {
    if (count > 0) {
      selectFirst()
    }
  }, [count, debounced])

  return (
    <Spotlight.Root
      store={store}
      query={query}
      onQueryChange={setQuery}
      shortcut={['mod + K']}
      scrollable
      maxHeight={440}
    >
      <Spotlight.Search
        placeholder="Traži linije, stanice i stranice…"
        leftSection={<IconSearch size={18} stroke={1.5} />}
      />
      <Spotlight.ActionsList>
        {pages.length > 0 && (
          <Spotlight.ActionsGroup label="Stranice">
            {pages.map((item) => (
              <Spotlight.Action
                key={item.to}
                label={item.label}
                leftSection={<item.icon size={18} stroke={1.5} />}
                onClick={() => void navigate(item.to)}
              />
            ))}
          </Spotlight.ActionsGroup>
        )}
        {routeItems.length > 0 && (
          <Spotlight.ActionsGroup label={toSchedule ? 'Grafikon linije' : 'Linije'}>
            {routeItems.map((route) => (
              <Spotlight.Action
                key={route.id}
                onClick={() =>
                  void navigate(toSchedule ? `/routes/${route.id}/schedule` : `/routes/${route.id}`)
                }
              >
                <Group gap="sm" wrap="nowrap" w="100%">
                  <RouteBadge route={route} size="sm" />
                  <Text size="sm" truncate>
                    {route.longName ?? ''}
                  </Text>
                  {toSchedule && <IconChartLine size={16} className={classes.trailing} />}
                </Group>
              </Spotlight.Action>
            ))}
          </Spotlight.ActionsGroup>
        )}
        {stopItems.length > 0 && (
          <Spotlight.ActionsGroup label="Stanice">
            {stopItems.map((stop) => (
              <Spotlight.Action
                key={stop.id}
                label={stop.platformCode ? `${stop.name} · peron ${stop.platformCode}` : stop.name}
                description={stop.publicCode ?? stop.code}
                leftSection={<IconMapPin size={18} stroke={1.5} />}
                onClick={() => void navigate(`/stops/${stop.id}`)}
              />
            ))}
          </Spotlight.ActionsGroup>
        )}
        {count === 0 && (
          <Spotlight.Empty>{loading ? 'Tražim…' : 'Ništa nije pronađeno.'}</Spotlight.Empty>
        )}
      </Spotlight.ActionsList>
      <Spotlight.Footer>
        <Text size="xs" c="dimmed">
          ↑ ↓ odabir · Enter otvara · „grafikon 7” otvara grafikon linije 7
        </Text>
      </Spotlight.Footer>
    </Spotlight.Root>
  )
}

/** Gumb u zaglavlju: vidljiv ulaz u pretragu, s prečacem. */
export function SearchButton() {
  const os = useOs()
  const mod = os === 'macos' ? '⌘' : 'Ctrl'
  return (
    <UnstyledButton className={classes.button} onClick={palette.open} aria-label="Traži">
      <Group gap="xs" wrap="nowrap">
        <IconSearch size={16} stroke={1.5} />
        <Text size="sm" c="dimmed" visibleFrom="sm" style={{ flex: 1 }}>
          Traži…
        </Text>
        <Kbd size="xs" visibleFrom="sm">
          {mod} K
        </Kbd>
      </Group>
    </UnstyledButton>
  )
}
