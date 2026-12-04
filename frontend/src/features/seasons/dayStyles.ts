import type { CSSProperties } from 'react'
import type { DayKind } from './seasonDays'

/**
 * Izgled dana koji vozi: redovni dan samo crtu u boji tipa dana, dan
 * razdoblja blagu boju, a praznik i ručna iznimka punu boju.
 */
export function cellStyle(kind: DayKind, color: string): CSSProperties {
  switch (kind) {
    case 'period':
      return {
        background: `var(--mantine-color-${color}-light)`,
        color: `var(--mantine-color-${color}-light-color)`,
      }
    case 'holiday':
    case 'manual':
      return {
        background: `var(--mantine-color-${color}-filled)`,
        color: 'var(--mantine-color-white)',
        fontWeight: 700,
      }
    default:
      // Kratka ravna crta ispod broja.
      return {
        backgroundImage: `linear-gradient(var(--mantine-color-${color}-filled), var(--mantine-color-${color}-filled))`,
        backgroundSize: '60% 3px',
        backgroundPosition: 'center calc(100% - 3px)',
        backgroundRepeat: 'no-repeat',
      }
  }
}

/** Dan bez vožnje: šrafiran i prekrižen, da se ne zamijeni s danom koji vozi. */
export const noServiceStyle: CSSProperties = {
  background:
    'repeating-linear-gradient(135deg, var(--mantine-color-red-light) 0 3px, transparent 3px 6px)',
  color: 'var(--mantine-color-red-light-color)',
  textDecoration: 'line-through',
  fontWeight: 700,
}

export const centered: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
}

export const marker: CSSProperties = {
  position: 'absolute',
  top: 0,
  right: 2,
  fontSize: 9,
  lineHeight: 1,
}
