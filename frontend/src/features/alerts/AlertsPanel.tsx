import { Anchor, Badge, Button, Group, Paper, Stack, Text } from '@mantine/core'
import { IconPlus } from '@tabler/icons-react'
import { Link } from 'react-router'
import { AlertRow } from './AlertRow'
import { useAlerts } from './queries'

/**
 * Obavijesti linije ili stanice koje nisu završile (aktivne, zakazane, skice)
 * i gumb za novu, s već odabranom linijom ili stanicom.
 */
export function AlertsPanel({ routeId, stopId }: { routeId?: string; stopId?: string }) {
  const alerts = useAlerts({ RouteId: routeId, StopId: stopId, PageSize: 50 })
  const current = (alerts.data?.items ?? []).filter((a) => a.state !== 'Ended')
  const newLink = `/alerts/new?${routeId ? `route=${routeId}` : `stop=${stopId}`}`

  return (
    <Paper withBorder p="md">
      <Group justify="space-between" mb={current.length > 0 ? 'sm' : 0}>
        <Group gap="xs">
          <Text fw={600} size="sm">
            Obavijesti za putnike
          </Text>
          {current.length > 0 && (
            <Badge size="sm" variant="light" circle>
              {current.length}
            </Badge>
          )}
          {current.length === 0 && !alerts.isPending && (
            <Text size="sm" c="dimmed">
              nema aktivnih ni zakazanih
            </Text>
          )}
        </Group>
        <Group gap="xs">
          {(alerts.data?.totalCount ?? 0) > current.length && (
            <Anchor component={Link} to="/alerts?state=Ended" size="sm">
              Završene
            </Anchor>
          )}
          <Button
            component={Link}
            to={newLink}
            size="xs"
            variant="light"
            leftSection={<IconPlus size={14} />}
          >
            Nova obavijest
          </Button>
        </Group>
      </Group>
      {current.length > 0 && (
        <Stack gap="xs">
          {current.map((alert) => (
            <AlertRow key={alert.id} alert={alert} />
          ))}
        </Stack>
      )}
    </Paper>
  )
}
