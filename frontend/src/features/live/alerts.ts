import type { PublicAlert } from '@/features/alerts/queries'

type Target = PublicAlert['targets'][number]

const severityRank: Record<string, number> = { Severe: 3, Warning: 2, Info: 1 }

/** Najozbiljnija prva (API ih već tako šalje, ali filtri mogu promijeniti redoslijed). */
const bySeverity = (a: PublicAlert, b: PublicAlert) =>
  (severityRank[b.severity] ?? 0) - (severityRank[a.severity] ?? 0)

/**
 * Obavijesti koje putnik na stanici treba vidjeti: za stanicu (ili njezin
 * kolodvor ili perone), za linije koje tu staju i za cijelu mrežu. Selektor
 * vrijedi ako se sva njegova polja slažu, kao u GTFS-RT.
 */
export function alertsAtStop(
  alerts: PublicAlert[],
  stopIds: ReadonlySet<string>,
  routeIds: ReadonlySet<string>,
): PublicAlert[] {
  const applies = (t: Target) =>
    (t.stopId === null || stopIds.has(t.stopId)) && (t.routeId === null || routeIds.has(t.routeId))
  return alerts.filter((a) => a.targets.some(applies)).sort(bySeverity)
}

/**
 * Obavijesti koje pogađaju baš ovaj polazak: navode njegovu liniju (bez
 * stanice ili s ovom stanicom). Mreža i vrsta prijevoza ovdje se ne broje,
 * inače bi oznaku imao svaki polazak.
 */
export function alertsForDeparture(
  alerts: PublicAlert[],
  departure: { routeId: string; stopId: string },
  stopIds: ReadonlySet<string>,
): PublicAlert[] {
  return alerts.filter((a) =>
    a.targets.some(
      (t) =>
        t.routeId === departure.routeId &&
        (t.stopId === null || t.stopId === departure.stopId || stopIds.has(t.stopId)),
    ),
  )
}

/** Obavijesti linije (i one za cijelu liniju na pojedinim stanicama). */
export function alertsForRoute(alerts: PublicAlert[], routeId: string): PublicAlert[] {
  return alerts.filter((a) => a.targets.some((t) => t.routeId === routeId)).sort(bySeverity)
}

/**
 * Stanice na trasi linije koje obavijest pogađa (za tu liniju ili za sve na
 * stanici), s najozbiljnijom ozbiljnosti: oznaka u popisu stanica vožnje.
 */
export function alertedStopsOfRoute(alerts: PublicAlert[], routeId: string): Map<string, string> {
  const stops = new Map<string, string>()
  for (const alert of [...alerts].sort(bySeverity)) {
    for (const t of alert.targets) {
      if (
        t.stopId !== null &&
        (t.routeId === null || t.routeId === routeId) &&
        !stops.has(t.stopId)
      ) {
        stops.set(t.stopId, alert.severity)
      }
    }
  }
  return stops
}

export interface AlertStopPoint {
  id: string
  latitude: number
  longitude: number
  severity: string
}

/** Stanice koje obavijesti izričito navode, s najozbiljnijom obavijesti za oznaku na karti. */
export function alertStopPoints(alerts: PublicAlert[]): AlertStopPoint[] {
  const points = new Map<string, AlertStopPoint>()
  for (const alert of [...alerts].sort(bySeverity)) {
    for (const stop of alert.stops) {
      if (stop.latitude === null || stop.longitude === null || points.has(stop.id)) {
        continue
      }
      points.set(stop.id, {
        id: stop.id,
        latitude: stop.latitude,
        longitude: stop.longitude,
        severity: alert.severity,
      })
    }
  }
  return [...points.values()]
}
