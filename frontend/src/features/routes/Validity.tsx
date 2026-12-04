import { Group, Text, Tooltip } from '@mantine/core'
import dayjs from 'dayjs'
import { expiryWarningDays } from '@/features/dashboard/validity'
import { formatDate } from '@/lib/format'
import { StatusBadge } from '@/components/StatusBadge'

/**
 * Razdoblje voznog reda linije (kalendari njezinih vožnji). Istekao ili onaj
 * koji uskoro istječe označen je kao na Pregledu; bez vožnji crtica.
 */
export function Validity({
  from,
  to,
  active = false,
}: {
  from: string | null
  to: string | null
  /** Aktivna linija bez vožnji je upozorenje: u GTFS-u ne vozi ništa. */
  active?: boolean
}) {
  if ((!from || !to) && active) {
    return (
      <Tooltip label="Linija je aktivna, ali nema nijednu vožnju.">
        <StatusBadge size="xs" status="warning">
          bez vožnji
        </StatusBadge>
      </Tooltip>
    )
  }
  if (!from || !to) {
    return (
      <Text size="sm" c="dimmed">
        —
      </Text>
    )
  }
  const daysLeft = dayjs(to).diff(dayjs().startOf('day'), 'day')
  return (
    <Group gap={6} wrap="nowrap">
      <Text size="sm" style={{ whiteSpace: 'nowrap' }}>
        {formatDate(from)} – {formatDate(to)}
      </Text>
      {daysLeft < 0 ? (
        <StatusBadge size="xs" status="error">
          isteklo
        </StatusBadge>
      ) : (
        daysLeft < expiryWarningDays && (
          <Tooltip label={`Vozni red vrijedi još ${daysLeft + 1} d.`}>
            <StatusBadge size="xs" status="warning">
              uskoro istječe
            </StatusBadge>
          </Tooltip>
        )
      )}
    </Group>
  )
}
