import type { CSSProperties } from 'react'
import { usePublicAlerts } from '@/features/alerts/queries'
import classes from './BoardPage.module.css'

// Iste boje ozbiljnosti kao u dashboardu (Mantine 6), čitljive na obje podloge.
const severityColors: Record<string, string> = {
  Severe: '#e03131',
  Warning: '#e8590c',
  Info: '#1c7ed6',
  UnknownSeverity: '#868e96',
}

/**
 * Obavijesti koje sada vrijede za stanicu i linije kroz nju, najozbiljnije
 * prve. Bez obavijesti (ili kad se ne učitaju) ne prikazuje ništa.
 */
export function BoardAlerts({ stopCode }: { stopCode: string }) {
  const alerts = usePublicAlerts({ stop: stopCode })
  const items = alerts.data ?? []
  if (items.length === 0) {
    return null
  }

  return (
    <ul className={classes.alerts} aria-label="Obavijesti">
      {items.map((alert) => (
        <li
          key={alert.id}
          className={classes.alert}
          style={{ '--alert-color': severityColors[alert.severity] } as CSSProperties}
        >
          <span className={classes.alertHeader}>
            {alert.routes.map((route) => (
              <span
                key={route.id}
                className={classes.alertRoute}
                style={
                  route.color
                    ? { background: `#${route.color}`, color: `#${route.textColor ?? '000000'}` }
                    : { border: '1px solid var(--board-line)' }
                }
              >
                {route.shortName ?? route.code}
              </span>
            ))}
            {alert.header}
          </span>
          {alert.description && <p className={classes.alertText}>{alert.description}</p>}
        </li>
      ))}
    </ul>
  )
}
