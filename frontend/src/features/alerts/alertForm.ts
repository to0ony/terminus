import type { AlertCause, AlertEffect, AlertSeverity } from './labels'
import type { PeriodValue } from './periods'
import type { Alert, AlertEntity, AlertRequest } from './queries'

export interface TextValue {
  language: string
  header: string
  description: string
  url: string
}

/**
 * Selektor u uređivaču: Id-evi za spremanje i, kad su poznati, nazivi za
 * prikaz (kod novog odabira ili iz odgovora backenda).
 */
export interface EntityValue {
  agencyId: string | null
  routeId: string | null
  routeType: number | null
  directionId: number | null
  stopId: string | null
  agency?: AlertEntity['agency']
  route?: AlertEntity['route']
  stop?: AlertEntity['stop']
}

export interface AlertForm {
  cause: AlertCause
  effect: AlertEffect
  severity: AlertSeverity
  texts: TextValue[]
  periods: PeriodValue[]
  entities: EntityValue[]
}

/** Glavni jezik nove obavijesti. */
export const primaryLanguage = 'hr'

export const emptyText = (language: string): TextValue => ({
  language,
  header: '',
  description: '',
  url: '',
})

export function emptyEntity(values: Partial<EntityValue>): EntityValue {
  return {
    agencyId: null,
    routeId: null,
    routeType: null,
    directionId: null,
    stopId: null,
    ...values,
  }
}

/** Nova obavijest: radovi s obilaskom, upozorenje, od sada do daljnjega. */
export function emptyForm(start: string, entities: EntityValue[] = []): AlertForm {
  return {
    cause: 'Construction',
    effect: 'Detour',
    severity: 'Warning',
    texts: [emptyText(primaryLanguage)],
    periods: [{ start, end: null }],
    entities,
  }
}

export function toForm(alert: Alert): AlertForm {
  return {
    cause: alert.cause,
    effect: alert.effect,
    severity: alert.severity,
    texts: alert.texts.map((t) => ({
      language: t.language,
      header: t.header,
      description: t.description ?? '',
      url: t.url ?? '',
    })),
    periods: alert.periods.map((p) => ({ start: p.start, end: p.end ?? null })),
    entities: alert.entities.map((e) => ({
      agencyId: e.agencyId ?? null,
      routeId: e.routeId ?? null,
      routeType: e.routeType ?? null,
      directionId: e.directionId ?? null,
      stopId: e.stopId ?? null,
      agency: e.agency,
      route: e.route,
      stop: e.stop,
    })),
  }
}

const orNull = (value: string) => (value.trim() === '' ? null : value.trim())

export function toRequest(form: AlertForm): AlertRequest {
  return {
    cause: form.cause,
    effect: form.effect,
    severity: form.severity,
    texts: form.texts.map((t) => ({
      language: t.language,
      header: t.header.trim(),
      description: orNull(t.description),
      url: orNull(t.url),
    })),
    periods: form.periods.map((p) => ({ start: p.start, end: p.end })),
    entities: form.entities.map((e) => ({
      agencyId: e.agencyId,
      routeId: e.routeId,
      routeType: e.routeType,
      directionId: e.directionId,
      stopId: e.stopId,
    })),
  }
}

/** Isti selektor (po Id-evima) već postoji. */
export function sameEntity(a: EntityValue, b: EntityValue): boolean {
  return (
    a.agencyId === b.agencyId &&
    a.routeId === b.routeId &&
    a.routeType === b.routeType &&
    a.directionId === b.directionId &&
    a.stopId === b.stopId
  )
}

/** Što obrazac mora imati prije objave; prazno ako je spreman. */
export function publishProblems(form: AlertForm, now: Date = new Date()): string[] {
  const problems: string[] = []
  if (form.texts.some((t) => t.header.trim() === '')) {
    problems.push('Upiši naslov.')
  }
  if (form.entities.length === 0) {
    problems.push('Dodaj liniju, stanicu ili cijelu mrežu.')
  }
  if (form.periods.length === 0) {
    problems.push('Dodaj razdoblje.')
  } else if (form.periods.every((p) => p.end !== null && new Date(p.end) <= now)) {
    problems.push('Sva razdoblja su već prošla.')
  }
  if (form.periods.some((p) => p.end !== null && new Date(p.end) <= new Date(p.start))) {
    problems.push('Kraj razdoblja mora biti nakon početka.')
  }
  return problems
}

/**
 * Greške backenda po poljima ("texts[0].Header", "periods[1].End") pod
 * ključevima koje koristi uređivač: "texts.0.header", "periods.1.end".
 */
export function fieldErrors(errors: Record<string, string[]>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(errors).map(([key, messages]) => [
      key
        .replace(/\[(\d+)\]/g, '.$1')
        .split('.')
        .map((part) => (part ? part[0].toLowerCase() + part.slice(1) : part))
        .join('.'),
      messages.join(' '),
    ]),
  )
}
