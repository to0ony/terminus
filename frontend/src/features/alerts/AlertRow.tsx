import { Group, Paper, Stack, Text, UnstyledButton } from '@mantine/core'
import dayjs from 'dayjs'
import { createElement } from 'react'
import { Link } from 'react-router'
import { StatusBadge } from '@/components/StatusBadge'
import { RouteBadge } from '@/features/routes/RouteBadge'
import { effectIcons } from './effectIcons'
import { causeLabels, effectLabels, severityColors, stateLabels, stateStatus } from './labels'
import { formatPeriod, relevantPeriod } from './periods'
import type { Alert } from './queries'

/** Koliko stavki na koje se obavijest odnosi stane u redak. */
const shownTargets = 4

/** Obavijest u popisu: ozbiljnost, naslov, na što se odnosi, kada i stanje. */
export function AlertRow({ alert, showState = true }: { alert: Alert; showState?: boolean }) {
  const text = alert.texts[0]
  const period = relevantPeriod(alert.periods.map((p) => ({ start: p.start, end: p.end ?? null })))
  const color = severityColors[alert.severity]
  // Linija na više stanica je jedna značka; stanice uz nju ne idu u redak.
  const seen = new Set<string>()
  const targets = alert.entities.flatMap((entity, index) => {
    const key =
      entity.route?.id ?? entity.stop?.id ?? entity.agency?.id ?? `type-${entity.routeType}`
    if (seen.has(key)) {
      return []
    }
    seen.add(key)
    if (entity.route) {
      return <RouteBadge key={index} route={entity.route} size="sm" />
    }
    const label = entity.stop
      ? entity.stop.name
      : entity.agency
        ? 'Cijela mreža'
        : entity.routeType !== null && entity.routeType !== undefined
          ? 'Vrsta prijevoza'
          : '?'
    return (
      <Text key={index} size="xs" c="dimmed" span>
        {label}
      </Text>
    )
  })

  return (
    <UnstyledButton component={Link} to={`/alerts/${alert.id}`} w="100%">
      <Paper withBorder p="sm" style={{ borderLeft: `4px solid var(--mantine-color-${color}-6)` }}>
        <Group justify="space-between" wrap="nowrap" align="flex-start">
          <Group gap="sm" wrap="nowrap" align="flex-start" style={{ minWidth: 0 }}>
            {createElement(effectIcons[alert.effect], {
              size: 20,
              color: `var(--mantine-color-${color}-6)`,
              style: { flexShrink: 0, marginTop: 2 },
            })}
            <Stack gap={4} style={{ minWidth: 0 }}>
              <Text fw={600} truncate>
                {text?.header ?? 'Bez naslova'}
              </Text>
              <Text size="xs" c="dimmed">
                {effectLabels[alert.effect]} · {causeLabels[alert.cause]}
                {period && ` · ${formatPeriod(period)}`}
              </Text>
              {targets.length > 0 && (
                <Group gap={6}>
                  {targets.slice(0, shownTargets)}
                  {targets.length > shownTargets && (
                    <Text size="xs" c="dimmed" span>
                      +{targets.length - shownTargets}
                    </Text>
                  )}
                </Group>
              )}
            </Stack>
          </Group>
          <Stack gap={4} align="flex-end" style={{ flexShrink: 0 }}>
            {showState && (
              <StatusBadge status={stateStatus[alert.state]}>
                {stateLabels[alert.state]}
              </StatusBadge>
            )}
            <Text size="xs" c="dimmed">
              {dayjs(alert.updatedAt).format('D. M. YYYY.')}
            </Text>
          </Stack>
        </Group>
      </Paper>
    </UnstyledButton>
  )
}
