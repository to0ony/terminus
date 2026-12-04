import { Anchor, Box, Group, Stack, Text, UnstyledButton } from '@mantine/core'
import { IconAlertTriangle, IconChevronDown, IconChevronUp } from '@tabler/icons-react'
import { useState } from 'react'
import { severityColors } from '@/features/alerts/labels'
import { formatPeriod } from '@/features/alerts/periods'
import type { PublicAlert } from '@/features/alerts/queries'
import { RouteBadge } from '@/features/routes/RouteBadge'

/**
 * Obavijesti u panelu karte, kao upozorenja na Google kartama: naslov uvijek,
 * a opis i poveznica nakon klika.
 */
export function LiveAlertList({ alerts, limit }: { alerts: PublicAlert[]; limit?: number }) {
  const [all, setAll] = useState(false)
  if (alerts.length === 0) {
    return null
  }
  const shown = limit && !all ? alerts.slice(0, limit) : alerts
  return (
    <Stack gap={6}>
      {shown.map((alert) => (
        <LiveAlert key={alert.id} alert={alert} />
      ))}
      {shown.length < alerts.length && (
        <UnstyledButton onClick={() => setAll(true)} px={6}>
          <Text size="xs" c="blue.7" fw={500}>
            Još {alerts.length - shown.length}{' '}
            {alerts.length - shown.length === 1 ? 'obavijest' : 'obavijesti'}
          </Text>
        </UnstyledButton>
      )}
    </Stack>
  )
}

function LiveAlert({ alert }: { alert: PublicAlert }) {
  const [open, setOpen] = useState(false)
  const color = severityColors[alert.severity]
  const more = Boolean(alert.description || alert.url)

  return (
    <Box
      p={8}
      bg={`var(--mantine-color-${color}-light)`}
      style={{ borderRadius: 8, borderLeft: `3px solid var(--mantine-color-${color}-6)` }}
    >
      <UnstyledButton
        onClick={() => setOpen(!open)}
        disabled={!more}
        w="100%"
        aria-expanded={more ? open : undefined}
      >
        <Group gap={8} wrap="nowrap" align="flex-start">
          <IconAlertTriangle
            size={18}
            color={`var(--mantine-color-${color}-6)`}
            style={{ flexShrink: 0, marginTop: 1 }}
          />
          <Box style={{ flex: 1, minWidth: 0 }}>
            <Text size="sm" fw={600} lh={1.3}>
              {alert.header}
            </Text>
            {alert.routes.length > 0 && (
              <Group gap={4} mt={4}>
                {alert.routes.map((route) => (
                  <RouteBadge key={route.id} route={route} size="xs" />
                ))}
              </Group>
            )}
            <Text size="xs" c="dimmed" mt={4}>
              {formatPeriod({ start: alert.start, end: alert.end })}
            </Text>
          </Box>
          {more &&
            (open ? (
              <IconChevronUp size={16} style={{ flexShrink: 0 }} />
            ) : (
              <IconChevronDown size={16} style={{ flexShrink: 0 }} />
            ))}
        </Group>
      </UnstyledButton>
      {open && (
        <Stack gap={4} mt={6} pl={26}>
          {alert.description && (
            <Text size="sm" style={{ whiteSpace: 'pre-line' }}>
              {alert.description}
            </Text>
          )}
          {alert.url && (
            <Anchor href={alert.url} target="_blank" rel="noopener" size="sm">
              Više informacija
            </Anchor>
          )}
        </Stack>
      )}
    </Box>
  )
}
