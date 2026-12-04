import { Anchor, Group, Paper, Stack, Text, ThemeIcon } from '@mantine/core'
import { IconExternalLink } from '@tabler/icons-react'
import { RouteBadge } from '@/features/routes/RouteBadge'
import { effectIcons } from './effectIcons'
import { type AlertEffect, type AlertSeverity, effectLabels, severityColors } from './labels'

interface AlertCardProps {
  severity: AlertSeverity
  effect: AlertEffect
  header: string
  description?: string | null
  url?: string | null
  /** Kada vrijedi, već oblikovano. */
  when?: string
  routes?: {
    code: string
    shortName?: string | null
    color?: string | null
    textColor?: string | null
  }[]
}

/**
 * Obavijest kako je vidi putnik: boja ozbiljnosti s lijeve strane, ikona
 * posljedice, naslov i opis. Ista u pregledu uređivača i na javnoj ploči.
 */
export function AlertCard({
  severity,
  effect,
  header,
  description,
  url,
  when,
  routes = [],
}: AlertCardProps) {
  const color = severityColors[severity]
  const EffectIcon = effectIcons[effect]

  return (
    <Paper withBorder p="sm" style={{ borderLeft: `4px solid var(--mantine-color-${color}-6)` }}>
      <Group gap="sm" align="flex-start" wrap="nowrap">
        <ThemeIcon variant="light" color={color} radius="xl" size="lg">
          <EffectIcon size={18} />
        </ThemeIcon>
        <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
          {routes.length > 0 && (
            <Group gap={4}>
              {routes.map((route) => (
                <RouteBadge
                  key={route.code}
                  route={{
                    ...route,
                    shortName: route.shortName ?? null,
                    color: route.color ?? null,
                    textColor: route.textColor ?? null,
                  }}
                  size="sm"
                />
              ))}
            </Group>
          )}
          <Text fw={600} style={{ overflowWrap: 'anywhere' }}>
            {header || 'Naslov obavijesti'}
          </Text>
          {description && (
            <Text size="sm" style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
              {description}
            </Text>
          )}
          <Text size="xs" c="dimmed">
            {effectLabels[effect]}
            {when && ` · ${when}`}
          </Text>
          {url && (
            <Anchor href={url} target="_blank" rel="noreferrer" size="sm">
              <Group gap={4} wrap="nowrap" component="span">
                Više informacija <IconExternalLink size={14} />
              </Group>
            </Anchor>
          )}
        </Stack>
      </Group>
    </Paper>
  )
}
