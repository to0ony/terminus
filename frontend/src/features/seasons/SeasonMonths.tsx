import { Box, Group, Paper, SimpleGrid, Text } from '@mantine/core'
import { Month } from '@mantine/dates'
import type { CSSProperties, ReactNode } from 'react'
import type { Season } from './queries'
import { type DayKind, dayMap, dayState, dayTypeColor, monthsOf } from './seasonDays'

const monthFormat = new Intl.DateTimeFormat('hr', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

interface SeasonMonthsProps {
  season: Season
  onDayClick: (date: string) => void
}

/**
 * Svi mjeseci sezone. Redovni dan ima samo crtu u boji tipa dana, pa se
 * odstupanja ističu: razdoblje je blago obojano, praznik i ručna iznimka
 * punom bojom (sa zvjezdicom i točkom), a dan bez vožnje je šrafiran. Lijevo
 * od svakog tjedna je njegov broj.
 */
export function SeasonMonths({ season, onDayClick }: SeasonMonthsProps) {
  const days = dayMap(season)
  const indexOf = new Map(season.dayTypes.map((t, i) => [t.id, i]))
  const today = todayIso()

  const dayStyle = (date: string): CSSProperties => {
    const state = dayState(season, days, date)
    if (state.kind === 'outside') {
      return { opacity: 0.35 }
    }
    const look = state.dayType
      ? cellStyle(state.kind, dayTypeColor(indexOf.get(state.dayType.id) ?? 0))
      : noServiceStyle
    return date === today ? { ...look, ...todayStyle } : look
  }

  return (
    <SimpleGrid cols={{ base: 1, xs: 2, lg: 3 }} spacing="md">
      {monthsOf(season.startDate, season.endDate).map((month) => (
        <Paper key={month} withBorder p="sm">
          <Text fw={600} size="sm" mb={6} tt="capitalize">
            {monthFormat.format(new Date(`${month}T00:00:00Z`))}
          </Text>
          <Month
            month={month}
            locale="hr"
            firstDayOfWeek={1}
            hideOutsideDates
            weekendDays={[]}
            withWeekNumbers
            fullWidth
            size="sm"
            getDayProps={(date) => {
              const outside = date < season.startDate || date > season.endDate
              return {
                'data-date': date,
                style: dayStyle(date),
                disabled: outside,
                onClick: outside ? undefined : () => onDayClick(date),
                title: days.get(date)?.note ?? undefined,
              }
            }}
            renderDay={(date) => {
              const day = days.get(date)
              return (
                <Box pos="relative" w="100%" h="100%" style={centered}>
                  {Number(date.slice(8))}
                  {day && day.source !== 'Period' && (
                    <Box component="span" style={marker} aria-hidden>
                      {day.source === 'Holiday' ? '★' : '●'}
                    </Box>
                  )}
                </Box>
              )
            }}
          />
        </Paper>
      ))}
    </SimpleGrid>
  )
}

/** Legenda oznaka kalendara, s uzorcima u boji prvog tipa dana. */
export function SeasonLegend() {
  const color = dayTypeColor(0)
  const items: { label: string; style: CSSProperties; mark?: ReactNode }[] = [
    { label: 'redovno', style: cellStyle('regular', color) },
    { label: 'razdoblje', style: cellStyle('period', color) },
    { label: 'praznik', style: cellStyle('holiday', color), mark: '★' },
    { label: 'ručna iznimka', style: cellStyle('manual', color), mark: '●' },
    { label: 'ne vozi', style: noServiceStyle },
    { label: 'danas', style: { ...cellStyle('regular', color), ...todayStyle } },
  ]

  return (
    <Group gap="md" style={{ rowGap: 6 }}>
      {items.map((item) => (
        <Group key={item.label} gap={6} wrap="nowrap">
          <Box
            w={22}
            h={18}
            fz={11}
            pos="relative"
            style={{ ...centered, ...item.style, borderRadius: 4 }}
            aria-hidden
          >
            7
            {item.mark && (
              <Box component="span" style={marker}>
                {item.mark}
              </Box>
            )}
          </Box>
          <Text size="xs" c="dimmed">
            {item.label}
          </Text>
        </Group>
      ))}
    </Group>
  )
}

/**
 * Izgled dana koji vozi: redovni dan samo crtu u boji tipa dana, dan
 * razdoblja blagu boju, a praznik i ručna iznimka punu boju.
 */
function cellStyle(kind: DayKind, color: string): CSSProperties {
  switch (kind) {
    case 'period':
      return {
        background: `var(--mantine-color-${color}-light)`,
        color: `var(--mantine-color-${color}-light-color)`,
      }
    case 'holiday':
    case 'manual':
      return {
        background: `var(--mantine-color-${color}-filled)`,
        color: 'var(--mantine-color-white)',
        fontWeight: 700,
      }
    default:
      // Kratka ravna crta ispod broja.
      return {
        backgroundImage: `linear-gradient(var(--mantine-color-${color}-filled), var(--mantine-color-${color}-filled))`,
        backgroundSize: '60% 3px',
        backgroundPosition: 'center calc(100% - 3px)',
        backgroundRepeat: 'no-repeat',
      }
  }
}

/** Dan bez vožnje: šrafiran i prekrižen, da se ne zamijeni s danom koji vozi. */
const noServiceStyle: CSSProperties = {
  background:
    'repeating-linear-gradient(135deg, var(--mantine-color-red-light) 0 3px, transparent 3px 6px)',
  color: 'var(--mantine-color-red-light-color)',
  textDecoration: 'line-through',
  fontWeight: 700,
}

/** Današnji dan: okvir u boji teksta, različit od svih oznaka vožnje. */
const todayStyle: CSSProperties = {
  outline: '2px solid var(--mantine-color-text)',
  outlineOffset: -2,
}

/** Današnji datum (YYYY-MM-DD) u zoni preglednika. */
function todayIso(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

const centered: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
}

const marker: CSSProperties = {
  position: 'absolute',
  top: 0,
  right: 2,
  fontSize: 9,
  lineHeight: 1,
}
