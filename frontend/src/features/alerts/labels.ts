import type { Status } from '@/components/StatusBadge'

// Iste vrijednosti kao enumi u backendu (GTFS-RT Alert).
export type AlertCause =
  | 'UnknownCause'
  | 'OtherCause'
  | 'TechnicalProblem'
  | 'Strike'
  | 'Demonstration'
  | 'Accident'
  | 'Holiday'
  | 'Weather'
  | 'Maintenance'
  | 'Construction'
  | 'PoliceActivity'
  | 'MedicalEmergency'
  | 'SpecialEvent'

export type AlertEffect =
  | 'NoService'
  | 'ReducedService'
  | 'SignificantDelays'
  | 'Detour'
  | 'AdditionalService'
  | 'ModifiedService'
  | 'OtherEffect'
  | 'UnknownEffect'
  | 'StopMoved'
  | 'NoEffect'
  | 'AccessibilityIssue'

export type AlertSeverity = 'UnknownSeverity' | 'Info' | 'Warning' | 'Severe'

export type AlertState = 'Draft' | 'Active' | 'Upcoming' | 'Ended'

/** Uzroci redom kojim se nude: najčešći prvi, nepoznat na kraju. */
export const causeLabels: Record<AlertCause, string> = {
  Construction: 'Radovi',
  Maintenance: 'Održavanje',
  TechnicalProblem: 'Tehnički kvar',
  Accident: 'Prometna nesreća',
  Weather: 'Vremenske prilike',
  SpecialEvent: 'Javno događanje',
  Demonstration: 'Prosvjed',
  Strike: 'Štrajk',
  Holiday: 'Praznik',
  PoliceActivity: 'Intervencija policije',
  MedicalEmergency: 'Hitna medicinska intervencija',
  OtherCause: 'Drugi uzrok',
  UnknownCause: 'Nije navedeno',
}

/** Posljedice za putnike, najčešće prve. */
export const effectLabels: Record<AlertEffect, string> = {
  Detour: 'Obilazak',
  NoService: 'Ne vozi',
  ReducedService: 'Rjeđe vozi',
  SignificantDelays: 'Veća kašnjenja',
  StopMoved: 'Premještena stanica',
  ModifiedService: 'Izmijenjen vozni red',
  AdditionalService: 'Dodatne vožnje',
  AccessibilityIssue: 'Otežan pristup',
  NoEffect: 'Bez utjecaja na vožnju',
  OtherEffect: 'Druga posljedica',
  UnknownEffect: 'Nije navedeno',
}

export const severityLabels: Record<AlertSeverity, string> = {
  Info: 'Informacija',
  Warning: 'Upozorenje',
  Severe: 'Ozbiljno',
  UnknownSeverity: 'Bez oznake',
}

/** Boja ozbiljnosti (Mantine); ista na popisu, u pregledu i na javnoj ploči. */
export const severityColors: Record<AlertSeverity, string> = {
  Info: 'blue',
  Warning: 'orange',
  Severe: 'red',
  UnknownSeverity: 'gray',
}

export const stateLabels: Record<AlertState, string> = {
  Active: 'Aktivna',
  Upcoming: 'Zakazana',
  Draft: 'Skica',
  Ended: 'Završena',
}

/** Aktivna je trenutna (ok), zakazana buduća (warning), ostalo neutralno. */
export const stateStatus: Record<AlertState, Status> = {
  Active: 'ok',
  Upcoming: 'warning',
  Draft: 'neutral',
  Ended: 'neutral',
}

export const languageLabels: Record<string, string> = {
  hr: 'Hrvatski',
  en: 'Engleski',
  de: 'Njemački',
  it: 'Talijanski',
}

export function selectData<T extends string>(labels: Record<T, string>) {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }))
}
