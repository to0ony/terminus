import type { ServiceCalendar } from '@/features/calendars/queries'
import type { Season } from '@/features/seasons/queries'
import { dayTypeColor } from '@/features/seasons/seasonDays'
import { formatDate } from '@/lib/format'

/** Tip dana koji se može odabrati na grafikonu. */
export interface DayTypeOption {
  id: string
  /** Kratki naziv ("Radni dan"), uz koji se sezona vidi iz izbornika. */
  name: string
  /** Puni naziv sa sezonom ("Radni dan · Vozni red 2026"), za poruke i popise. */
  label: string
  color: string
  count: number
  groupId: string
}

export type SeasonStatus = 'current' | 'upcoming' | 'expired' | 'other'

/** Sezona s tipovima dana; kalendari izvan sezona čine zasebnu skupinu. */
export interface DayTypeGroup {
  id: string
  name: string
  status: SeasonStatus
  /** Prvi dan sezone (YYYY-MM-DD); null za kalendare izvan sezona. */
  startDate: string | null
  options: DayTypeOption[]
}

export const otherGroupId = 'other'

export const statusLabel: Record<SeasonStatus, string> = {
  current: 'trenutna',
  upcoming: 'buduća',
  expired: 'istekla',
  other: 'izvan sezona',
}

/**
 * Sezone po datumu početka, svaka sa svojim tipovima dana, te na kraju
 * kalendari izvan sezona koji imaju vožnje ove linije.
 */
export function dayTypeGroups(
  seasons: Season[],
  calendars: Pick<ServiceCalendar, 'id' | 'name' | 'seasonId'>[],
  counts: Record<string, number>,
  today: string,
): DayTypeGroup[] {
  const groups: DayTypeGroup[] = [...seasons]
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.name.localeCompare(b.name))
    .map((season) => ({
      id: season.id,
      name: season.name,
      startDate: season.startDate,
      status:
        season.endDate < today ? 'expired' : season.startDate > today ? 'upcoming' : 'current',
      options: season.dayTypes.map((t, index) => ({
        id: t.id,
        name: t.name,
        label: `${t.name} · ${season.name}`,
        color: dayTypeColor(index),
        count: counts[t.id] ?? 0,
        groupId: season.id,
      })),
    }))

  const others = calendars
    .filter((c) => !c.seasonId && (counts[c.id] ?? 0) > 0)
    .map((c, index) => ({
      id: c.id,
      name: c.name,
      label: c.name,
      color: dayTypeColor(index),
      count: counts[c.id],
      groupId: otherGroupId,
    }))
  if (others.length > 0) {
    groups.push({
      id: otherGroupId,
      name: 'Ostali kalendari',
      status: 'other',
      startDate: null,
      options: others,
    })
  }
  return groups.filter((g) => g.options.length > 0)
}

/**
 * Zadani tip dana: onaj s najviše vožnji u trenutnoj sezoni (inače sljedećoj,
 * inače zadnjoj). Ako ta sezona još nema vožnji linije, tip s najviše vožnji
 * bilo gdje. Uvoz kalendare samo s datumima zove "Posebni datumi…", pa kod
 * jednakog broja prednost ima pravi tip dana.
 */
export function defaultDayType(groups: DayTypeGroup[]): DayTypeOption | null {
  const seasons = groups.filter((g) => g.status !== 'other')
  const preferred =
    seasons.find((g) => g.status === 'current') ??
    seasons.find((g) => g.status === 'upcoming') ??
    seasons.at(-1) ??
    groups[0]
  if (!preferred) {
    return null
  }
  const own = busiest(preferred.options)
  return own.count > 0 ? own : busiest(groups.flatMap((g) => g.options))
}

/** Tip dana s najviše vožnji; prvi od jednakih, osim "Posebnih datuma". */
export function busiest(options: DayTypeOption[]): DayTypeOption {
  return [...options].sort(
    (a, b) =>
      b.count - a.count ||
      Number(a.name.startsWith('Posebni')) - Number(b.name.startsWith('Posebni')),
  )[0]
}

/**
 * Isti tip dana (po nazivu) u drugoj sezoni, za brzu usporedbu: prvo
 * najbliža kasnija sezona, inače najbliža ranija.
 */
export function counterpart(groups: DayTypeGroup[], option: DayTypeOption): DayTypeOption | null {
  const seasons = groups.filter((g) => g.status !== 'other')
  const at = seasons.findIndex((g) => g.id === option.groupId)
  if (at < 0) {
    return null
  }
  const key = normalize(option.name)
  const order = [...seasons.slice(at + 1), ...seasons.slice(0, at).reverse()]
  for (const group of order) {
    const match = group.options.find((o) => normalize(o.name) === key)
    if (match) {
      return match
    }
  }
  return null
}

function normalize(name: string): string {
  return name.trim().toLocaleLowerCase('hr')
}

/** Kalendar koji ne postoji: raspored bez vožnji, samo s brojem vožnji po kalendaru. */
export const noCalendar = '00000000-0000-0000-0000-000000000000'

/** Status sezone kao značka: trenutna je u redu, buduća dolazi, istekla je prošla. */
export const seasonStatus = {
  current: 'ok',
  upcoming: 'warning',
  expired: 'neutral',
  other: 'neutral',
} as const

/** "trenutna", "buduća · počinje 1. 1. 2027." … */
export function seasonBadgeText(group: DayTypeGroup): string {
  return group.status === 'upcoming' && group.startDate
    ? `buduća · počinje ${formatDate(group.startDate)}`
    : statusLabel[group.status]
}

/** Današnji datum (YYYY-MM-DD) u zoni preglednika. */
export function todayIso(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}
