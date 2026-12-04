import { formatDate } from '@/lib/format'
import type { Season } from './queries'

/** Koliko dana prije kraja zadnje sezone upozorava da nema sljedeće. */
export const nextSeasonWarningDays = 60

export interface SeasonWarning {
  kind: 'gap' | 'overlap' | 'noNext' | 'noCurrent'
  text: string
}

const dayMs = 86_400_000

function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * dayMs).toISOString().slice(0, 10)
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / dayMs)
}

/**
 * Problemi u slijedu sezona od danas nadalje: dani bez ijedne sezone između
 * dviju, sezone koje se preklapaju (vožnje bi vozile dvaput), zadnja sezona
 * uskoro završava bez sljedeće, ili danas ne vrijedi nijedna.
 */
export function seasonWarnings(seasons: Season[], today: string): SeasonWarning[] {
  const sorted = [...seasons].sort((a, b) => a.startDate.localeCompare(b.startDate))
  const relevant = sorted.filter((s) => s.endDate >= today)
  if (relevant.length === 0) {
    return []
  }
  const warnings: SeasonWarning[] = []

  if (!relevant.some((s) => s.startDate <= today)) {
    const previous = sorted.filter((s) => s.endDate < today).at(-1)
    if (!previous) {
      warnings.push({
        kind: 'noCurrent',
        text: `Danas ne vrijedi nijedna sezona; prva („${relevant[0].name}”) počinje ${formatDate(relevant[0].startDate)}.`,
      })
    } else {
      relevant.unshift(previous)
    }
  }

  for (let i = 1; i < relevant.length; i++) {
    const a = relevant[i - 1]
    const b = relevant[i]
    const firstFree = addDays(a.endDate, 1)
    if (firstFree < b.startDate) {
      const lastFree = addDays(b.startDate, -1)
      const from = firstFree < today ? today : firstFree
      warnings.push({
        kind: 'gap',
        text:
          from === lastFree
            ? `${formatDate(from)} nije ni u jednoj sezoni (između „${a.name}” i „${b.name}”).`
            : `Od ${formatDate(from)} do ${formatDate(lastFree)} nema sezone (između „${a.name}” i „${b.name}”).`,
      })
    } else if (b.startDate <= a.endDate) {
      const end = a.endDate < b.endDate ? a.endDate : b.endDate
      warnings.push({
        kind: 'overlap',
        text: `„${a.name}” i „${b.name}” se preklapaju od ${formatDate(b.startDate)} do ${formatDate(end)}; vožnje oba tipa dana vozile bi istovremeno.`,
      })
    }
  }

  const last = relevant.reduce((a, b) => (b.endDate > a.endDate ? b : a))
  if (daysBetween(today, last.endDate) < nextSeasonWarningDays) {
    warnings.push({
      kind: 'noNext',
      text: `Zadnja sezona („${last.name}”) završava ${formatDate(last.endDate)}, a sljedeća još nije napravljena.`,
    })
  }
  return warnings
}
