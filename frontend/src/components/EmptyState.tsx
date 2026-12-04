import { Group, Paper, Stack, Text, ThemeIcon } from '@mantine/core'
import type { ReactNode } from 'react'

interface EmptyStateProps {
  icon: ReactNode
  children: ReactNode
  /** Gumbi sljedećeg koraka; prazno stanje uvijek kaže što dalje. */
  actions?: ReactNode
}

/** Prazan popis: ikona, kratko objašnjenje i akcija koja vodi dalje. */
export function EmptyState({ icon, children, actions }: EmptyStateProps) {
  return (
    <Paper withBorder p="xl">
      <Stack align="center" gap="sm">
        <ThemeIcon variant="light" color="gray" size={44} radius="xl">
          {icon}
        </ThemeIcon>
        <Text c="dimmed" ta="center" maw={560}>
          {children}
        </Text>
        {actions && (
          <Group gap="sm" justify="center">
            {actions}
          </Group>
        )}
      </Stack>
    </Paper>
  )
}
