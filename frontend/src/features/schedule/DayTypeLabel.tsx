import { Badge, Box, Group } from '@mantine/core'
import type { DayTypeOption } from './dayTypes'

/** Tip dana: točka u boji, naziv i broj vožnji; bez vožnji je prigušen. */
export function DayTypeLabel({ option }: { option: DayTypeOption }) {
  return (
    <Group gap={6} wrap="nowrap" opacity={option.count === 0 ? 0.6 : 1}>
      <Box
        w={8}
        h={8}
        style={{ borderRadius: '50%', background: `var(--mantine-color-${option.color}-filled)` }}
      />
      <span>{option.name}</span>
      <Badge
        size="xs"
        variant="light"
        color={option.count === 0 ? 'gray' : option.color}
        circle={option.count < 10}
      >
        {option.count}
      </Badge>
    </Group>
  )
}
