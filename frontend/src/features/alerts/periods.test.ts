import dayjs from 'dayjs'
import { describe, expect, it } from 'vitest'
import { formatPeriod, presetPeriod, relevantPeriod } from './periods'

// Četvrtak 10. 12. 2026. 14:37:20 u lokalnom vremenu.
const now = dayjs('2026-12-10T14:37:20')
const local = (value: string) => dayjs(value).format()

describe('presetPeriod', () => {
  it('runs from this minute to midnight', () => {
    expect(presetPeriod('today', now)).toEqual({
      start: local('2026-12-10T14:37'),
      end: local('2026-12-11T00:00'),
    })
  })

  it('covers the whole of tomorrow', () => {
    expect(presetPeriod('tomorrow', now)).toEqual({
      start: local('2026-12-11T00:00'),
      end: local('2026-12-12T00:00'),
    })
  })

  it('covers the next weekend, or the rest of the current one', () => {
    expect(presetPeriod('weekend', now)).toEqual({
      start: local('2026-12-12T00:00'),
      end: local('2026-12-14T00:00'),
    })
    expect(presetPeriod('weekend', dayjs('2026-12-13T09:00'))).toEqual({
      start: local('2026-12-13T09:00'),
      end: local('2026-12-14T00:00'),
    })
  })

  it('has no end until further notice', () => {
    expect(presetPeriod('open', now).end).toBeNull()
  })
})

describe('formatPeriod', () => {
  it('shows times on one day', () => {
    expect(formatPeriod({ start: local('2026-12-10T08:00'), end: local('2026-12-10T16:00') })).toBe(
      '10. 12. 2026. 08:00 – 16:00',
    )
  })

  it('shows whole days without times', () => {
    expect(formatPeriod({ start: local('2026-12-10'), end: local('2026-12-11') })).toBe(
      '10. 12. 2026.',
    )
    expect(formatPeriod({ start: local('2026-12-10'), end: local('2026-12-13') })).toBe(
      '10. 12. – 12. 12. 2026.',
    )
  })

  it('says until further notice', () => {
    expect(formatPeriod({ start: local('2026-12-10T08:00'), end: null })).toBe(
      'od 10. 12. 2026. 08:00 do daljnjega',
    )
  })
})

describe('relevantPeriod', () => {
  it('prefers the first period that has not ended', () => {
    const periods = [
      { start: local('2026-12-01'), end: local('2026-12-02') },
      { start: local('2026-12-20'), end: null },
    ]
    expect(relevantPeriod(periods, now)).toBe(periods[1])
    expect(relevantPeriod(periods.slice(0, 1), now)).toBe(periods[0])
  })
})
