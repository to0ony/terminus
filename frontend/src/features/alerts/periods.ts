import dayjs, { type Dayjs } from 'dayjs'

/** Razdoblje obavijesti u uređivaču; vremena su ISO s odmakom, kraj null = do daljnjega. */
export interface PeriodValue {
  start: string
  end: string | null
}

export type PeriodPreset = 'today' | 'tomorrow' | 'weekend' | 'open'

export const presetLabels: Record<PeriodPreset, string> = {
  today: 'Od sada do kraja dana',
  tomorrow: 'Sutra cijeli dan',
  weekend: 'Ovaj vikend',
  open: 'Od sada do daljnjega',
}

const iso = (value: Dayjs) => value.format()

/**
 * Gotovi rasponi u lokalnom vremenu preglednika. "Od sada" počinje s cijelom
 * minutom, a dan završava u ponoć (kraj nije uključen).
 */
export function presetPeriod(preset: PeriodPreset, now: Dayjs = dayjs()): PeriodValue {
  const minute = now.startOf('minute')
  const midnight = now.startOf('day')
  switch (preset) {
    case 'today':
      return { start: iso(minute), end: iso(midnight.add(1, 'day')) }
    case 'tomorrow':
      return { start: iso(midnight.add(1, 'day')), end: iso(midnight.add(2, 'day')) }
    case 'weekend': {
      // Subota je 6, nedjelja 0; tijekom vikenda počinje odmah.
      const day = now.day()
      const saturday =
        day === 6
          ? midnight
          : day === 0
            ? midnight.subtract(1, 'day')
            : midnight.add(6 - day, 'day')
      const start = saturday.isBefore(now) ? minute : saturday
      return { start: iso(start), end: iso(saturday.add(2, 'day')) }
    }
    case 'open':
      return { start: iso(minute), end: null }
  }
}

function formatMoment(value: Dayjs, withDate: boolean): string {
  return withDate ? value.format('D. M. YYYY. HH:mm') : value.format('HH:mm')
}

/**
 * Razdoblje za čitanje: "10. 12. 2026. 08:00 – 16:00", cijeli dani bez sati
 * ("10. 12. – 12. 12. 2026.") i "od … do daljnjega".
 */
export function formatPeriod(period: PeriodValue): string {
  const start = dayjs(period.start)
  if (period.end === null) {
    return `od ${formatMoment(start, true)} do daljnjega`
  }

  const end = dayjs(period.end)
  const wholeDays = start.isSame(start.startOf('day')) && end.isSame(end.startOf('day'))
  if (wholeDays) {
    const last = end.subtract(1, 'day')
    if (last.isSame(start, 'day')) {
      return start.format('D. M. YYYY.')
    }
    return last.isSame(start, 'year')
      ? `${start.format('D. M.')} – ${last.format('D. M. YYYY.')}`
      : `${start.format('D. M. YYYY.')} – ${last.format('D. M. YYYY.')}`
  }

  return `${formatMoment(start, true)} – ${formatMoment(end, !end.isSame(start, 'day'))}`
}

/** Prvo razdoblje koje nije završilo; inače zadnje. */
export function relevantPeriod<T extends PeriodValue>(
  periods: T[],
  now: Dayjs = dayjs(),
): T | undefined {
  return periods.find((p) => p.end === null || dayjs(p.end).isAfter(now)) ?? periods.at(-1)
}
