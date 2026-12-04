import { createBrowserRouter } from 'react-router'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { RequireSetup } from '@/features/setup/RequireSetup'
import { PageLoader } from '@/components/PageLoader'
import { AppLayout } from './layout/AppLayout'
import { NotFoundPage } from './NotFoundPage'
import { RouteError } from './RouteError'

// Stranice se učitavaju zasebno (lazy), pa javni zaslon stanice ne učitava
// dashboard i obrnuto. Čuvari ruta i layout su u glavnom paketu.
export const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    hydrateFallbackElement: <PageLoader />,
    children: [
      {
        path: '/login',
        lazy: async () => ({ Component: (await import('@/features/auth/LoginPage')).LoginPage }),
      },
      {
        path: '/karta',
        lazy: async () => ({
          Component: (await import('@/features/live/PublicLiveMapPage')).PublicLiveMapPage,
        }),
      },
      {
        path: '/board/:stopCode',
        lazy: async () => ({ Component: (await import('@/features/board/BoardPage')).BoardPage }),
      },
      {
        element: <RequireAuth />,
        children: [
          {
            path: '/setup',
            lazy: async () => ({
              Component: (await import('@/features/setup/SetupPage')).SetupPage,
            }),
          },
          {
            element: <RequireSetup />,
            children: [
              {
                path: '/live/full',
                lazy: async () => ({
                  Component: (await import('@/features/live/LiveMapPage')).LiveMapStandalonePage,
                }),
              },
              {
                path: '/seasons/:seasonId/print',
                lazy: async () => ({
                  Component: (await import('@/features/seasons/SeasonPrintPage')).SeasonPrintPage,
                }),
              },
              {
                element: <AppLayout />,
                children: [
                  {
                    index: true,
                    lazy: async () => ({
                      Component: (await import('@/features/dashboard/DashboardPage')).DashboardPage,
                    }),
                  },
                  {
                    path: 'live',
                    lazy: async () => ({
                      Component: (await import('@/features/live/LiveMapPage')).LiveMapPage,
                    }),
                  },
                  {
                    path: 'routes',
                    lazy: async () => ({
                      Component: (await import('@/features/routes/RoutesPage')).RoutesPage,
                    }),
                  },
                  {
                    path: 'routes/:routeId',
                    lazy: async () => ({
                      Component: (await import('@/features/routes/RouteDetailPage'))
                        .RouteDetailPage,
                    }),
                  },
                  {
                    path: 'routes/:routeId/variants/:variantId',
                    lazy: async () => ({
                      Component: (await import('@/features/variants/VariantEditorPage'))
                        .VariantEditorPage,
                    }),
                  },
                  {
                    path: 'routes/:routeId/schedule',
                    lazy: async () => ({
                      Component: (await import('@/features/schedule/SchedulePage')).SchedulePage,
                    }),
                  },
                  {
                    path: 'stops',
                    lazy: async () => ({
                      Component: (await import('@/features/stops/StopsPage')).StopsPage,
                    }),
                  },
                  {
                    path: 'stops/:stopId',
                    lazy: async () => ({
                      Component: (await import('@/features/stops/StopDetailPage')).StopDetailPage,
                    }),
                  },
                  {
                    path: 'alerts',
                    lazy: async () => ({
                      Component: (await import('@/features/alerts/AlertsPage')).AlertsPage,
                    }),
                  },
                  {
                    path: 'alerts/new',
                    lazy: async () => ({
                      Component: (await import('@/features/alerts/AlertEditorPage'))
                        .AlertEditorPage,
                    }),
                  },
                  {
                    path: 'alerts/:alertId',
                    lazy: async () => ({
                      Component: (await import('@/features/alerts/AlertEditorPage'))
                        .AlertEditorPage,
                    }),
                  },
                  {
                    path: 'calendars',
                    lazy: async () => ({
                      Component: (await import('@/features/calendars/CalendarsPage')).CalendarsPage,
                    }),
                  },
                  {
                    path: 'calendars/:calendarId',
                    lazy: async () => ({
                      Component: (await import('@/features/calendars/CalendarDetailPage'))
                        .CalendarDetailPage,
                    }),
                  },
                  {
                    path: 'seasons/:seasonId',
                    lazy: async () => ({
                      Component: (await import('@/features/seasons/SeasonPage')).SeasonPage,
                    }),
                  },
                  {
                    path: 'agencies',
                    lazy: async () => ({
                      Component: (await import('@/features/agencies/AgenciesPage')).AgenciesPage,
                    }),
                  },
                  {
                    path: 'gtfs',
                    lazy: async () => ({
                      Component: (await import('@/features/gtfs/GtfsPage')).GtfsPage,
                    }),
                  },
                  {
                    path: 'settings',
                    lazy: async () => ({
                      Component: (await import('@/features/settings/SettingsPage')).SettingsPage,
                    }),
                  },
                  { path: '*', element: <NotFoundPage /> },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
])
