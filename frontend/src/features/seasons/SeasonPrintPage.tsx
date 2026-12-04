import { Anchor, Button, Text } from '@mantine/core'
import { IconArrowLeft, IconPrinter } from '@tabler/icons-react'
import { type CSSProperties, type ReactNode, useLayoutEffect } from 'react'
import { Link, useParams } from 'react-router'
import { DetailSkeleton } from '@/components/Skeletons'
import { QueryError } from '@/components/QueryError'
import { useAgencies } from '@/features/agencies/queries'
import { useSettings } from '@/features/settings/queries'
import { formatDate } from '@/lib/format'
import { type Season, useSeason } from './queries'
import { cellStyle, marker, noServiceStyle } from './dayStyles'
import {
  type DayKind,
  dayMap,
  dayModeLabel,
  dayState,
  dayTypeColor,
  isoWeek,
  monthsOf,
  monthWeeks,
  weekdayLabel,
} from './seasonDays'
import classes from './SeasonPrintPage.module.css'

const monthFormat = new Intl.DateTimeFormat('hr', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const regionNames = new Intl.DisplayNames(['hr'], { type: 'region' })

/** Kratki nazivi dana u zaglavlju mjeseca, od ponedjeljka. */
const weekdayHeads = ['Po', 'Ut', 'Sr', 'Če', 'Pe', 'Su', 'Ne']

/**
 * Kalendar sezone za ispis i spremanje u PDF iz preglednika: A4 položeno,
 * svih 12 mjeseci na jednoj stranici, s legendom tipova dana i oznaka te
 * popisom razdoblja i iznimki s napomenama (na papiru nema tooltipa).
 */
export function SeasonPrintPage() {
  const { seasonId = '' } = useParams()
  const season = useSeason(seasonId)
  const settings = useSettings()
  const agencies = useAgencies()
  useLightScheme()

  if (season.isPending) {
    return <DetailSkeleton />
  }
  if (season.isError) {
    return <QueryError error={season.error} onRetry={() => void season.refetch()} />
  }

  const name = settings.data?.displayName ?? agencies.data?.[0]?.name ?? null
  const logo = settings.data?.pdfLogoEnabled ? settings.data.logoUrl : null

  return (
    <div className={classes.page}>
      <div className={classes.bar}>
        <Anchor component={Link} to={`/seasons/${seasonId}`} size="sm">
          <IconArrowLeft size={14} style={{ verticalAlign: -2 }} /> Natrag na sezonu
        </Anchor>
        <Button leftSection={<IconPrinter size={16} />} onClick={() => window.print()}>
          Ispiši / spremi kao PDF
        </Button>
        <Text size="sm" c="dimmed">
          U prozoru za ispis odaberi „Spremi kao PDF” i isključi zaglavlja i podnožja.
        </Text>
      </div>
      <SeasonSheet season={season.data} name={name} logo={logo} />
    </div>
  )
}

function SeasonSheet({
  season,
  name,
  logo,
}: {
  season: Season
  name: string | null
  logo: string | null
}) {
  const days = dayMap(season)
  const indexOf = new Map(season.dayTypes.map((t, i) => [t.id, i]))
  const exceptions = season.days.filter((d) => d.source !== 'Period')
  const hasNoService = season.days.some((d) => d.mode === 'NoService')

  const dayStyle = (date: string): CSSProperties => {
    const state = dayState(season, days, date)
    if (state.kind === 'outside') {
      return { color: '#b0bec5' }
    }
    return state.dayType
      ? printCellStyle(state.kind, dayTypeColor(indexOf.get(state.dayType.id) ?? 0))
      : noServiceStyle
  }

  return (
    <div className={classes.sheet}>
      <header className={classes.header}>
        {logo && <img src={logo} alt="" className={classes.logo} />}
        <div>
          <h1 className={classes.title}>{season.name}</h1>
          <p className={classes.subtitle}>
            {name ? `${name} · ` : ''}
            {holidayText(season)}
          </p>
        </div>
        <div className={classes.period}>
          {formatDate(season.startDate)} – {formatDate(season.endDate)}
        </div>
      </header>

      <div className={classes.legend}>
        {season.dayTypes.map((t, index) => (
          <span key={t.id} className={classes.legendItem}>
            <span
              className={classes.swatch}
              style={{ background: `var(--mantine-color-${dayTypeColor(index)}-filled)` }}
            />
            <b>{t.name}</b>
            <span className={classes.muted}>{weekdayLabel(t)}</span>
          </span>
        ))}
        <span className={classes.legendBreak} />
        <LegendSample label="redovno" style={printCellStyle('regular', dayTypeColor(0))} />
        {season.periods.length > 0 && (
          <LegendSample label="razdoblje" style={printCellStyle('period', dayTypeColor(0))} />
        )}
        <LegendSample label="praznik" style={printCellStyle('holiday', dayTypeColor(0))} mark="★" />
        <LegendSample
          label="ručna iznimka"
          style={printCellStyle('manual', dayTypeColor(0))}
          mark="●"
        />
        {hasNoService && <LegendSample label="ne vozi" style={noServiceStyle} />}
        <span className={`${classes.legendItem} ${classes.muted}`}>
          broj lijevo od tjedna je ISO tjedan
        </span>
      </div>

      <div className={classes.months}>
        {monthsOf(season.startDate, season.endDate).map((month) => (
          <section key={month} className={classes.month}>
            <h2 className={classes.monthTitle}>
              {monthFormat.format(new Date(`${month}T00:00:00Z`))}
            </h2>
            <div className={classes.grid}>
              <span />
              {weekdayHeads.map((d) => (
                <span key={d} className={classes.weekday}>
                  {d}
                </span>
              ))}
              {monthWeeks(month).map((week) => (
                <Week key={week.find(Boolean)} week={week} dayStyle={dayStyle} days={days} />
              ))}
            </div>
          </section>
        ))}
      </div>

      {(season.periods.length > 0 || exceptions.length > 0) && (
        <div className={classes.notes}>
          <div>
            <h3 className={classes.notesTitle}>Razdoblja</h3>
            {season.periods.length === 0 ? (
              <span className={classes.muted}>Nema razdoblja.</span>
            ) : (
              <ul className={classes.list}>
                {season.periods.map((p) => (
                  <li key={p.id}>
                    <span>
                      <b>{p.name}</b> {shortDate(p.startDate)} – {shortDate(p.endDate)}:{' '}
                      {nameOf(season, p.replacedCalendarId)}{' '}
                      {p.mode === 'NoService' ? 'ne vozi' : `→ ${nameOf(season, p.calendarId)}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h3 className={classes.notesTitle}>Praznici i iznimke</h3>
            {exceptions.length === 0 ? (
              <span className={classes.muted}>Nema iznimki.</span>
            ) : (
              <ul className={`${classes.list} ${classes.exceptions}`}>
                {exceptions.map((d) => (
                  <li key={d.date}>
                    <span className={classes.mark}>{d.source === 'Holiday' ? '★' : '●'}</span>
                    <span>
                      <b>{shortDate(d.date)}</b> {d.note ? `${d.note} · ` : ''}
                      {dayModeLabel(season, d)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      <footer className={classes.footer}>
        <span>{name ?? ''}</span>
        <span>Ispisano {formatDate(todayIso())}</span>
      </footer>
    </div>
  )
}

function Week({
  week,
  dayStyle,
  days,
}: {
  week: (string | null)[]
  dayStyle: (date: string) => CSSProperties
  days: ReturnType<typeof dayMap>
}) {
  const first = week.find((d): d is string => d !== null)!
  return (
    <>
      <span className={classes.week}>{isoWeek(first)}</span>
      {week.map((date, i) => {
        if (!date) {
          return <span key={i} />
        }
        const day = days.get(date)
        return (
          <span key={date} className={classes.day} style={dayStyle(date)}>
            {Number(date.slice(8))}
            {day && day.source !== 'Period' && (
              <span style={marker}>{day.source === 'Holiday' ? '★' : '●'}</span>
            )}
          </span>
        )
      })}
    </>
  )
}

function LegendSample({
  label,
  style,
  mark,
}: {
  label: string
  style: CSSProperties
  mark?: ReactNode
}) {
  return (
    <span className={classes.legendItem}>
      <span className={classes.day} style={{ ...style, width: '6mm' }}>
        7{mark && <span style={marker}>{mark}</span>}
      </span>
      {label}
    </span>
  )
}

/**
 * Kao na zaslonu, ali je crta redovnog dana tanja i na samom dnu ćelije, da
 * na malom papiru ne dira znamenke.
 */
function printCellStyle(kind: DayKind, color: string): CSSProperties {
  const style = cellStyle(kind, color)
  return kind === 'regular'
    ? { ...style, backgroundSize: '55% 0.5mm', backgroundPosition: 'center bottom' }
    : style
}

/**
 * Ispis je uvijek svijetao: dok je stranica otvorena, aplikacija je u
 * svijetloj temi, a po izlasku se vraća prijašnja.
 */
function useLightScheme() {
  useLayoutEffect(() => {
    const root = document.documentElement
    const previous = root.getAttribute('data-mantine-color-scheme')
    root.setAttribute('data-mantine-color-scheme', 'light')
    return () => {
      if (previous) {
        root.setAttribute('data-mantine-color-scheme', previous)
      }
    }
  }, [])
}

function holidayText(season: Season): string {
  if (!season.holidayCountry) {
    return 'bez automatskih praznika'
  }
  const country = regionNames.of(season.holidayCountry) ?? season.holidayCountry
  const rule =
    season.holidayMode === 'NoService'
      ? 'ne vozi'
      : season.holidayMode === 'RunsAs'
        ? `vozi kao ${nameOf(season, season.holidayCalendarId)}`
        : 'vozi normalno'
  return `praznici: ${country}, ${rule}`
}

function nameOf(season: Season, calendarId: string | null): string {
  return season.dayTypes.find((t) => t.id === calendarId)?.name ?? '?'
}

/** "24. 12." */
function shortDate(date: string): string {
  return `${Number(date.slice(8))}. ${Number(date.slice(5, 7))}.`
}

function todayIso(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}
