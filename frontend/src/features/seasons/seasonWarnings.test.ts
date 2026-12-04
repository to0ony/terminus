import { describe, expect, it } from 'vitest'
import type { Season } from './queries'
import { seasonWarnings } from './seasonWarnings'

const season = (name: string, startDate: string, endDate: string) =>
  ({ id: name, name, startDate, endDate }) as Season

describe('seasonWarnings', () => {
  it('is quiet for back-to-back seasons far from their end', () => {
    const seasons = [
      season('2026', '2026-01-01', '2026-12-31'),
      season('2027', '2027-01-01', '2027-12-31'),
    ]
    expect(seasonWarnings(seasons, '2026-12-04')).toEqual([])
  })

  it('finds days between two seasons', () => {
    const seasons = [
      season('2026', '2026-01-01', '2026-12-31'),
      season('2027', '2027-01-07', '2027-12-31'),
    ]
    const [gap] = seasonWarnings(seasons, '2026-12-04')
    expect(gap.kind).toBe('gap')
    expect(gap.text).toContain('Od 1. 1. 2027. do 6. 1. 2027.')
  })

  it('finds overlapping seasons', () => {
    const seasons = [
      season('Zima', '2026-10-01', '2027-03-31'),
      season('Ljeto', '2027-03-15', '2027-09-30'),
    ]
    expect(seasonWarnings(seasons, '2026-12-04').map((w) => w.kind)).toEqual(['overlap'])
  })

  it('warns when the last season ends soon with nothing after it', () => {
    const seasons = [season('2026', '2026-01-01', '2026-12-31')]
    expect(seasonWarnings(seasons, '2026-12-04').map((w) => w.kind)).toEqual(['noNext'])
    expect(seasonWarnings(seasons, '2026-06-01')).toEqual([])
  })

  it('reports a gap that has already started', () => {
    const seasons = [
      season('2026', '2026-01-01', '2026-12-31'),
      season('2027', '2027-01-10', '2027-12-31'),
    ]
    const [gap] = seasonWarnings(seasons, '2027-01-03')
    expect(gap.text).toContain('Od 3. 1. 2027. do 9. 1. 2027.')
  })

  it('ignores expired seasons and warns when no season runs yet', () => {
    const seasons = [season('2027', '2027-02-01', '2027-12-31')]
    expect(seasonWarnings(seasons, '2027-01-15').map((w) => w.kind)).toEqual(['noCurrent'])
  })
})
