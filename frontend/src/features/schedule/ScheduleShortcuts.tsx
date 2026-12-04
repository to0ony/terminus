import { Button, Group, Paper, Stack, Text } from '@mantine/core'
import { useMemo } from 'react'
import { Link } from 'react-router'
import { StatusBadge } from '@/components/StatusBadge'
import { useCalendars } from '@/features/calendars/queries'
import { useSeasons } from '@/features/seasons/queries'
import { DayTypeLabel } from './DayTypeLabel'
import { dayTypeGroups, noCalendar, seasonBadgeText, seasonStatus, todayIso } from './dayTypes'
import { useSchedule } from './queries'

interface ScheduleShortcutsProps {
  routeId: string
  /** Smjer koji je odabran na stranici linije; grafikon se otvara u njemu. */
  direction?: string
}

/**
 * Prečaci u grafikon voznog reda: tipovi dana aktualnih sezona s brojem
 * vožnji linije (oba smjera), klik otvara grafikon tog tipa dana.
 */
export function ScheduleShortcuts({ routeId, direction }: ScheduleShortcutsProps) {
  const seasons = useSeasons()
  const calendars = useCalendars({ PageSize: 100 })
  const counts = useSchedule(routeId, null, noCalendar)
  const groups = useMemo(
    () =>
      dayTypeGroups(
        seasons.data ?? [],
        calendars.data?.items ?? [],
        counts.data?.tripCounts ?? {},
        todayIso(),
      ).filter((g) => g.status !== 'expired'),
    [seasons.data, calendars.data, counts.data],
  )

  if (!counts.data || groups.length === 0) {
    return null
  }

  const link = (calendarId: string) =>
    `/routes/${routeId}/schedule?cal=${calendarId}${direction === undefined ? '' : `&dir=${direction}`}`

  return (
    <Paper withBorder p="sm">
      <Stack gap="xs">
        <Text size="sm" fw={600}>
          Grafikon po tipu dana
        </Text>
        {groups.map((group) => (
          <Group key={group.id} gap="xs">
            <Text size="sm" c="dimmed" w={170} truncate title={group.name}>
              {group.name}
            </Text>
            {group.options.map((option) => (
              <Button
                key={option.id}
                component={Link}
                to={link(option.id)}
                variant="default"
                size="xs"
              >
                <DayTypeLabel option={option} />
              </Button>
            ))}
            {group.status !== 'other' && group.status !== 'current' && (
              <StatusBadge status={seasonStatus[group.status]}>
                {seasonBadgeText(group)}
              </StatusBadge>
            )}
          </Group>
        ))}
      </Stack>
    </Paper>
  )
}
