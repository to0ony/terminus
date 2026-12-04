import { describe, expect, it } from 'vitest'
import type { Season } from '@/features/seasons/queries'
import { counterpart, dayTypeGroups, defaultDayType } from './dayTypes'

function season(id: string, year: number, names: string[]): Season {
  return {
    id,
    name: `Vozni red ${year}`,
    startDate: `${year}-01-01`,
    endDate: `${year}-12-31`,
    holidayCountry: null,
    holidayMode: 'Regular',
    holidayCalendarId: null,
    dayTypes: names.map((name, i) => ({ id: `${id}-${i}`, name })),
    days: [],
    periods: [],
    createdAt: '',
    updatedAt: '',
  } as unknown as Season
}

const seasons = [
  season('s27', 2027, ['Radni dan', 'Vikend']),
  season('s25', 2025, ['Radni dan']),
  season('s26', 2026, ['Radni dan', 'Vikend', 'Raspust']),
]
const calendars = [
  { id: 'gtfs', name: 'Posebni datumi 1', seasonId: null },
  { id: 'empty', name: 'Prazan', seasonId: null },
]
const counts = { 's26-0': 5, 's26-1': 1, 's27-0': 0, gtfs: 2 }

describe('dayTypeGroups', () => {
  it('orders seasons by start, marks their status and adds other calendars with trips', () => {
    const groups = dayTypeGroups(seasons, calendars, counts, '2026-12-04')
    expect(groups.map((g) => [g.id, g.status])).toEqual([
      ['s25', 'expired'],
      ['s26', 'current'],
      ['s27', 'upcoming'],
      ['other', 'other'],
    ])
    expect(groups[3].options.map((o) => o.id)).toEqual(['gtfs'])
    expect(groups[1].options[0]).toMatchObject({ name: 'Radni dan', count: 5 })
    expect(groups[2].startDate).toBe('2027-01-01')
    expect(groups[3].startDate).toBeNull()
  })
})

describe('defaultDayType', () => {
  it('takes the busiest day type of the current season', () => {
    const groups = dayTypeGroups(seasons, calendars, counts, '2026-12-04')
    expect(defaultDayType(groups)?.id).toBe('s26-0')
  })

  it('falls back to the busiest anywhere when the season has no trips yet', () => {
    const groups = dayTypeGroups(seasons, calendars, counts, '2027-03-01')
    expect(defaultDayType(groups)?.id).toBe('s26-0')
  })
})

describe('counterpart', () => {
  const groups = dayTypeGroups(seasons, calendars, counts, '2026-12-04')
  const find = (id: string) => groups.flatMap((g) => g.options).find((o) => o.id === id)!

  it('prefers the same day type in the next season', () => {
    expect(counterpart(groups, find('s26-0'))?.id).toBe('s27-0')
  })

  it('falls back to the nearest earlier season', () => {
    expect(counterpart(groups, find('s27-1'))?.id).toBe('s26-1')
    expect(counterpart(groups, find('s27-0'))?.id).toBe('s26-0')
  })

  it('has none for a day type only one season has', () => {
    expect(counterpart(groups, find('s26-2'))).toBeNull()
  })
})
