import { Anchor, Text } from '@mantine/core'
import { Link } from 'react-router'
import type { DataColumn } from '@/components/DataTable/tableModel'
import { formatNumber } from '@/lib/format'
import type { RouteTableRow } from './queries'
import { RouteBadge } from './RouteBadge'
import { RouteTypeIcon } from './RouteTypeIcon'
import { Validity } from './Validity'
import { StatusBadge } from '@/components/StatusBadge'

const dateFormat = new Intl.DateTimeFormat('hr-HR', { dateStyle: 'short' })

const dimmed = (value: string) => (
  <Text size="sm" c="dimmed">
    {value}
  </Text>
)

const count = (value: number) => (value > 0 ? formatNumber(value) : dimmed('—'))

/**
 * Stupci tablice linija; prijevoznik je zadano vidljiv samo kad ih ima više.
 * „Vrijedi” je razdoblje kalendara po kojima voze vožnje linije.
 */
export function routeColumns(showAgency: boolean): DataColumn<RouteTableRow>[] {
  return [
    {
      id: 'badge',
      header: 'Linija',
      sortKey: 'ShortName',
      alwaysVisible: true,
      width: 90,
      mobile: 'leading',
      cell: ({ route }) => <RouteBadge route={route} />,
    },
    {
      id: 'name',
      header: 'Naziv',
      sortKey: 'LongName',
      alwaysVisible: true,
      mobile: 'title',
      cell: ({ route }) => (
        <Anchor component={Link} to={`/routes/${route.id}`} c="inherit" size="sm" fw={500}>
          {route.longName ?? route.description ?? route.code}
        </Anchor>
      ),
    },
    {
      id: 'code',
      header: 'GTFS ID',
      sortKey: 'Code',
      hiddenByDefault: true,
      cell: ({ route }) => dimmed(route.code),
    },
    {
      id: 'type',
      header: 'Vrsta',
      sortKey: 'RouteType',
      align: 'center',
      width: 80,
      cell: ({ route }) => <RouteTypeIcon routeType={route.routeType} />,
    },
    {
      id: 'agency',
      header: 'Prijevoznik',
      sortKey: 'Agency',
      hiddenByDefault: !showAgency,
      cell: ({ agencyName }) => agencyName || dimmed('—'),
    },
    {
      id: 'variants',
      header: 'Varijante',
      sortKey: 'VariantCount',
      align: 'right',
      width: 110,
      cell: ({ variantCount }) => count(variantCount),
    },
    {
      id: 'validity',
      header: 'Vrijedi',
      sortKey: 'ValidTo',
      mobile: 'meta',
      cell: ({ route, validFrom, validTo }) => (
        <Validity from={validFrom} to={validTo} active={route.isActive} />
      ),
    },
    {
      id: 'status',
      header: 'Status',
      sortKey: 'IsActive',
      width: 110,
      cell: ({ route }) => (
        <StatusBadge status={route.isActive ? 'ok' : 'neutral'}>
          {route.isActive ? 'Aktivna' : 'Neaktivna'}
        </StatusBadge>
      ),
    },
    {
      id: 'updated',
      header: 'Izmijenjeno',
      sortKey: 'UpdatedAt',
      hiddenByDefault: true,
      cell: ({ route }) => dimmed(dateFormat.format(new Date(route.updatedAt))),
    },
  ]
}
