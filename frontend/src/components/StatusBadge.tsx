import { Badge, type BadgeProps } from '@mantine/core'
import type { ReactNode } from 'react'

/**
 * Značenje boje statusa; uvijek isto u cijeloj aplikaciji:
 * ok (aktivno, trenutno), warning (uskoro, buduće), error (isteklo, greška),
 * neutral (neaktivno, prošlo).
 */
export type Status = 'ok' | 'warning' | 'error' | 'neutral'

const colors: Record<Status, string> = {
  ok: 'green',
  warning: 'orange',
  error: 'red',
  neutral: 'gray',
}

interface StatusBadgeProps extends Omit<BadgeProps, 'color' | 'variant'> {
  status: Status
  children: ReactNode
}

/**
 * Status kao značka s točkom na neutralnoj podlozi. Obojene značke (light i
 * filled) ostaju za podatke, npr. tipove dana, pa se status s njima ne miješa.
 */
export function StatusBadge({ status, children, ...props }: StatusBadgeProps) {
  return (
    <Badge variant="dot" color={colors[status]} tt="none" {...props}>
      {children}
    </Badge>
  )
}
