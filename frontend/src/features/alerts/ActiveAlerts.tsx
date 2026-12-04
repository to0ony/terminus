import { Anchor, Group, Stack, Text } from '@mantine/core'
import { Link } from 'react-router'
import { AlertRow } from './AlertRow'
import { useAlerts } from './queries'

const shown = 3

/** Aktivne obavijesti na Pregledu; bez njih se ne prikazuje ništa. */
export function ActiveAlerts() {
  const alerts = useAlerts({ State: 'Active', PageSize: shown })
  const items = alerts.data?.items ?? []
  if (items.length === 0) {
    return null
  }

  const total = alerts.data?.totalCount ?? items.length
  return (
    <Stack gap="xs">
      <Group justify="space-between">
        <Text fw={600}>Aktivne obavijesti za putnike</Text>
        <Anchor component={Link} to="/alerts" size="sm">
          {total > shown ? `Sve aktivne (${total})` : 'Obavijesti'}
        </Anchor>
      </Group>
      {items.map((alert) => (
        <AlertRow key={alert.id} alert={alert} showState={false} />
      ))}
    </Stack>
  )
}
