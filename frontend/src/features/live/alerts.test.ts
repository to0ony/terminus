import { describe, expect, it } from 'vitest'
import type { PublicAlert } from '@/features/alerts/queries'
import {
  alertedStopsOfRoute,
  alertsAtStop,
  alertsForDeparture,
  alertsForRoute,
  alertStopPoints,
} from './alerts'

const target = (t: Partial<PublicAlert['targets'][number]>): PublicAlert['targets'][number] => ({
  agencyId: null,
  routeId: null,
  routeType: null,
  directionId: null,
  stopId: null,
  ...t,
})

const alert = (
  id: string,
  severity: string,
  targets: PublicAlert['targets'][number][],
): PublicAlert =>
  ({
    id,
    cause: 'Construction',
    effect: 'Detour',
    severity,
    language: 'hr',
    header: id,
    description: null,
    url: null,
    start: '2026-12-04T00:00:00Z',
    end: null,
    routes: [],
    targets,
    stops: targets
      .filter((t) => t.stopId)
      .map((t) => ({
        id: t.stopId!,
        code: t.stopId!,
        name: t.stopId!,
        platformCode: null,
        latitude: 44,
        longitude: 18,
      })),
  }) as PublicAlert

const skipsHan = alert('skip', 'Warning', [target({ routeId: 'r6', stopId: 'han' })])
const line9 = alert('line9', 'Severe', [target({ routeId: 'r9' })])
const network = alert('network', 'Info', [target({ agencyId: 'a' })])
const closed = alert('closed', 'Warning', [target({ stopId: 'trg' })])
const all = [skipsHan, line9, network, closed]

describe('alertsAtStop', () => {
  it('shows stop, route-through and network alerts, most severe first', () => {
    const ids = alertsAtStop(all, new Set(['han']), new Set(['r6', 'r9'])).map((a) => a.id)
    expect(ids).toEqual(['line9', 'skip', 'network'])
  })

  it('needs the route of a route-at-stop selector to stop there', () => {
    expect(alertsAtStop([skipsHan], new Set(['han']), new Set(['r9']))).toEqual([])
  })
})

describe('alertsForDeparture', () => {
  it('marks only departures of the named route at the named stop', () => {
    const stopIds = new Set(['han'])
    expect(alertsForDeparture(all, { routeId: 'r6', stopId: 'han' }, stopIds)).toEqual([skipsHan])
    expect(alertsForDeparture(all, { routeId: 'r6', stopId: 'other' }, new Set(['other']))).toEqual(
      [],
    )
    expect(alertsForDeparture(all, { routeId: 'r9', stopId: 'han' }, stopIds)).toEqual([line9])
  })
})

describe('alertsForRoute', () => {
  it('ignores network-wide alerts', () => {
    expect(alertsForRoute(all, 'r6')).toEqual([skipsHan])
  })
})

describe('alertedStopsOfRoute', () => {
  it('marks stops the route skips and stops closed for everyone', () => {
    expect([...alertedStopsOfRoute(all, 'r6')]).toEqual([
      ['han', 'Warning'],
      ['trg', 'Warning'],
    ])
    expect([...alertedStopsOfRoute(all, 'r9')]).toEqual([['trg', 'Warning']])
  })
})

describe('alertStopPoints', () => {
  it('marks each named stop once with its most severe alert', () => {
    const severe = alert('severe', 'Severe', [target({ stopId: 'han' })])
    expect(alertStopPoints([skipsHan, severe, closed]).map((p) => [p.id, p.severity])).toEqual([
      ['han', 'Severe'],
      ['trg', 'Warning'],
    ])
  })
})
