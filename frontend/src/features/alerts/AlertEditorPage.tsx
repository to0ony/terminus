import {
  ActionIcon,
  Alert as Callout,
  Button,
  Grid,
  Group,
  List,
  Menu,
  Modal,
  Paper,
  Select,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import {
  IconAlertTriangle,
  IconArrowBackUp,
  IconCopy,
  IconDeviceFloppy,
  IconDots,
  IconPlayerStop,
  IconSend,
  IconTrash,
} from '@tabler/icons-react'
import dayjs from 'dayjs'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useBlocker, useNavigate, useParams, useSearchParams } from 'react-router'
import { ApiError } from '@/api/errors'
import { PageBreadcrumbs } from '@/components/PageBreadcrumbs'
import { QueryError } from '@/components/QueryError'
import { EditorSkeleton } from '@/components/Skeletons'
import { StatusBadge } from '@/components/StatusBadge'
import { useRoute } from '@/features/routes/queries'
import { useStop } from '@/features/stops/queries'
import { showError } from '@/lib/notify'
import { AlertCard } from './AlertCard'
import {
  type AlertForm,
  emptyEntity,
  emptyForm,
  type EntityValue,
  fieldErrors,
  publishProblems,
  toForm,
  toRequest,
} from './alertForm'
import { EntityPicker } from './EntityPicker'
import {
  causeLabels,
  effectLabels,
  selectData,
  severityColors,
  severityLabels,
  stateLabels,
  stateStatus,
} from './labels'
import { formatPeriod, relevantPeriod } from './periods'
import { PeriodsEditor } from './PeriodsEditor'
import {
  type Alert,
  useAlert,
  useDeleteAlert,
  useDuplicateAlert,
  useEndAlert,
  usePublishAlert,
  useSaveAlert,
  useUnpublishAlert,
} from './queries'
import { TextsEditor } from './TextsEditor'

/**
 * Nova obavijest (/alerts/new, uz ?route= ili ?stop= već odabrana linija ili
 * stanica) ili postojeća (/alerts/:alertId).
 */
export function AlertEditorPage() {
  const { alertId } = useParams()
  return alertId ? <ExistingAlert id={alertId} /> : <NewAlert />
}

function ExistingAlert({ id }: { id: string }) {
  const alert = useAlert(id)
  if (alert.isPending) {
    return <EditorSkeleton />
  }
  if (alert.isError) {
    return <QueryError error={alert.error} onRetry={() => void alert.refetch()} />
  }
  return <Editor key={id} alert={alert.data} initial={toForm(alert.data)} />
}

function NewAlert() {
  const [params] = useSearchParams()
  const routeId = params.get('route')
  const stopId = params.get('stop')
  if (routeId) {
    return <NewForRoute routeId={routeId} />
  }
  if (stopId) {
    return <NewForStop stopId={stopId} />
  }
  return <Editor initial={emptyForm(dayjs().startOf('minute').format())} />
}

function NewForRoute({ routeId }: { routeId: string }) {
  const route = useRoute(routeId)
  if (route.isPending) {
    return <EditorSkeleton />
  }
  const entities = route.data ? [emptyEntity({ routeId, route: route.data })] : []
  return <Editor initial={emptyForm(dayjs().startOf('minute').format(), entities)} />
}

function NewForStop({ stopId }: { stopId: string }) {
  const stop = useStop(stopId)
  if (stop.isPending) {
    return <EditorSkeleton />
  }
  const entities = stop.data ? [emptyEntity({ stopId, stop: stop.data })] : []
  return (
    <Editor
      initial={{ ...emptyForm(dayjs().startOf('minute').format(), entities), effect: 'StopMoved' }}
    />
  )
}

function Editor({ alert, initial }: { alert?: Alert; initial: AlertForm }) {
  const navigate = useNavigate()
  const [form, setForm] = useState(initial)
  const [saved, setSaved] = useState(() => JSON.stringify(initial))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [problems, setProblems] = useState<string[]>([])
  const dirty = JSON.stringify(form) !== saved

  const save = useSaveAlert(alert?.id)
  const publish = usePublishAlert()
  const unpublish = useUnpublishAlert()
  const end = useEndAlert()
  const duplicate = useDuplicateAlert()
  const remove = useDeleteAlert()
  const busy =
    save.isPending || publish.isPending || unpublish.isPending || end.isPending || remove.isPending

  const set = <K extends keyof AlertForm>(key: K, value: AlertForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  // Nespremljene izmjene: upozorenje pri odlasku; spremanje i brisanje ga preskaču.
  const leaving = useRef(false)
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !leaving.current && currentLocation.pathname !== nextLocation.pathname,
  )
  useEffect(() => {
    if (!dirty) {
      return
    }
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  const failed = (title: string, error: unknown) => {
    if (error instanceof ApiError && Object.keys(error.fieldErrors).length > 0) {
      setErrors(fieldErrors(error.fieldErrors))
      setProblems(Object.values(error.fieldErrors).flat())
      return
    }
    showError(title, error)
  }

  /** Sprema sadržaj; vraća spremljenu obavijest ili null ako nije uspjelo. */
  const store = async (): Promise<Alert | null> => {
    setErrors({})
    setProblems([])
    try {
      const result = await save.mutateAsync(toRequest(form))
      setSaved(JSON.stringify(form))
      return result
    } catch (error) {
      failed('Spremanje nije uspjelo', error)
      return null
    }
  }

  const goTo = (id: string) => {
    leaving.current = true
    void navigate(`/alerts/${id}`, { replace: true })
  }

  const saveOnly = async () => {
    const result = await store()
    if (result) {
      notifications.show({ color: 'green', message: 'Obavijest je spremljena.' })
      if (!alert) {
        goTo(result.id)
      }
    }
  }

  const saveAndPublish = async () => {
    const missing = publishProblems(form)
    if (missing.length > 0) {
      setProblems(missing)
      return
    }
    const result = dirty || !alert ? await store() : alert
    if (!result) {
      return
    }
    try {
      await publish.mutateAsync(result.id)
      notifications.show({ color: 'green', message: 'Obavijest je objavljena.' })
      if (!alert) {
        goTo(result.id)
      }
    } catch (error) {
      failed('Objava nije uspjela', error)
      if (!alert) {
        goTo(result.id)
      }
    }
  }

  const confirmEnd = () =>
    modals.openConfirmModal({
      title: 'Završiti obavijest sada?',
      children: (
        <Text size="sm">
          Obavijest odmah nestaje iz feeda i s javnih stranica. Razdoblja koja tek dolaze se brišu.
        </Text>
      ),
      labels: { confirm: 'Završi sada', cancel: 'Odustani' },
      confirmProps: { color: 'red' },
      onConfirm: () =>
        end.mutate(alert!.id, {
          onSuccess: (result) => {
            setForm(toForm(result))
            setSaved(JSON.stringify(toForm(result)))
            notifications.show({ message: 'Obavijest je završena.' })
          },
          onError: (error) => showError('Završavanje nije uspjelo', error),
        }),
    })

  const toDraft = () =>
    unpublish.mutate(alert!.id, {
      onSuccess: () => notifications.show({ message: 'Obavijest je vraćena u skicu.' }),
      onError: (error) => showError('Nije uspjelo', error),
    })

  const copy = () =>
    duplicate.mutate(alert!.id, {
      onSuccess: (result) => {
        notifications.show({ color: 'green', message: 'Napravljena je kopija kao skica.' })
        leaving.current = true
        void navigate(`/alerts/${result.id}`)
      },
      onError: (error) => showError('Kopiranje nije uspjelo', error),
    })

  const confirmDelete = () =>
    modals.openConfirmModal({
      title: 'Obrisati obavijest?',
      children: <Text size="sm">Obavijest se briše trajno, a objavljena nestaje i iz feeda.</Text>,
      labels: { confirm: 'Obriši', cancel: 'Odustani' },
      confirmProps: { color: 'red' },
      onConfirm: () =>
        remove.mutate(alert!.id, {
          onSuccess: () => {
            notifications.show({ message: 'Obavijest je obrisana.' })
            leaving.current = true
            void navigate('/alerts')
          },
          onError: (error) => showError('Brisanje nije uspjelo', error),
        }),
    })

  const state = alert?.state ?? 'Draft'
  const published = alert?.status === 'Published'
  const primary = form.texts[0]
  const period = relevantPeriod(form.periods)
  const title = alert ? alert.texts[0]?.header || 'Obavijest' : 'Nova obavijest'

  return (
    <Stack gap="md">
      <PageBreadcrumbs items={[{ label: 'Obavijesti', to: '/alerts' }, { label: title }]} />

      <Group justify="space-between" align="flex-start">
        <Stack gap={4}>
          <Title order={2}>{title}</Title>
          <Group gap="xs">
            <StatusBadge status={stateStatus[state]}>{stateLabels[state]}</StatusBadge>
            {alert?.publishedAt && (
              <Text size="sm" c="dimmed">
                Objavljeno {dayjs(alert.publishedAt).format('D. M. YYYY. HH:mm')}
                {alert.publishedBy && ` · ${alert.publishedBy}`}
              </Text>
            )}
            {dirty && (
              <Text size="sm" c="orange">
                Nespremljene izmjene
              </Text>
            )}
          </Group>
        </Stack>
        <Group gap="sm">
          {published ? (
            <>
              {state === 'Active' && (
                <Button
                  variant="default"
                  color="red"
                  leftSection={<IconPlayerStop size={16} />}
                  onClick={confirmEnd}
                  disabled={busy || dirty}
                >
                  Završi sada
                </Button>
              )}
              <Button
                leftSection={<IconDeviceFloppy size={16} />}
                onClick={() => void saveOnly()}
                loading={save.isPending}
                disabled={!dirty || busy}
              >
                Spremi izmjene
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="default"
                leftSection={<IconDeviceFloppy size={16} />}
                onClick={() => void saveOnly()}
                loading={save.isPending && !publish.isPending}
                disabled={(alert !== undefined && !dirty) || busy}
              >
                Spremi skicu
              </Button>
              <Button
                leftSection={<IconSend size={16} />}
                onClick={() => void saveAndPublish()}
                loading={publish.isPending}
                disabled={busy}
              >
                {dirty || !alert ? 'Spremi i objavi' : 'Objavi'}
              </Button>
            </>
          )}
          {alert && (
            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <ActionIcon variant="default" size={36} aria-label="Ostale radnje">
                  <IconDots size={16} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                {published && (
                  <Menu.Item
                    leftSection={<IconArrowBackUp size={14} />}
                    onClick={toDraft}
                    disabled={dirty}
                  >
                    Vrati u skicu
                  </Menu.Item>
                )}
                <Menu.Item leftSection={<IconCopy size={14} />} onClick={copy}>
                  Kopiraj kao novu
                </Menu.Item>
                <Menu.Divider />
                <Menu.Item
                  color="red"
                  leftSection={<IconTrash size={14} />}
                  onClick={confirmDelete}
                >
                  Obriši…
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          )}
        </Group>
      </Group>

      {problems.length > 0 && (
        <Callout
          color="red"
          variant="light"
          icon={<IconAlertTriangle />}
          title="Obavijest još nije spremna"
          withCloseButton
          onClose={() => setProblems([])}
        >
          <List size="sm" spacing={2}>
            {[...new Set(problems)].map((problem) => (
              <List.Item key={problem}>{problem}</List.Item>
            ))}
          </List>
        </Callout>
      )}

      <Grid gap="md">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Stack gap="md">
            <Section title="Što se događa">
              <Group gap="sm" grow align="flex-start">
                <Select
                  label="Posljedica za putnike"
                  data={selectData(effectLabels)}
                  value={form.effect}
                  onChange={(value) => value && set('effect', value as AlertForm['effect'])}
                  allowDeselect={false}
                />
                <Select
                  label="Uzrok"
                  data={selectData(causeLabels)}
                  value={form.cause}
                  onChange={(value) => value && set('cause', value as AlertForm['cause'])}
                  allowDeselect={false}
                />
                <Select
                  label="Ozbiljnost"
                  data={selectData(severityLabels)}
                  value={form.severity}
                  onChange={(value) => value && set('severity', value as AlertForm['severity'])}
                  allowDeselect={false}
                  leftSection={<SeverityDot color={severityColors[form.severity]} />}
                />
              </Group>
            </Section>

            <Section title="Tekst za putnike">
              <TextsEditor
                value={form.texts}
                onChange={(texts) => set('texts', texts)}
                errors={errors}
              />
            </Section>

            <Section
              title="Na što se odnosi"
              description="Obavijest se prikazuje uz svaku odabranu stavku."
            >
              <EntityPicker
                value={form.entities}
                onChange={(entities: EntityValue[]) => set('entities', entities)}
                error={errors.entities}
              />
            </Section>

            <Section
              title="Kada"
              description="Vrijeme je lokalno. Bez kraja obavijest vrijedi do daljnjega."
            >
              <PeriodsEditor
                value={form.periods}
                onChange={(periods) => set('periods', periods)}
                errors={errors}
              />
            </Section>
          </Stack>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Stack gap="sm" pos="sticky" top={72}>
            <Text size="sm" fw={600}>
              Ovako je vide putnici
            </Text>
            <AlertCard
              severity={form.severity}
              effect={form.effect}
              header={primary?.header ?? ''}
              description={primary?.description}
              url={primary?.url}
              when={period ? formatPeriod(period) : undefined}
              routes={uniqueRoutes(form.entities)}
            />
            <Text size="xs" c="dimmed">
              {published
                ? 'Objavljena obavijest je u GTFS-RT feedu i na javnim stranicama dok neko razdoblje traje ili tek počinje.'
                : 'Skica nije javna. Nakon objave ide u GTFS-RT feed i na javne stranice.'}
            </Text>
          </Stack>
        </Grid.Col>
      </Grid>

      <Modal
        opened={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        title="Nespremljene izmjene"
        size="sm"
      >
        <Stack gap="md">
          <Text size="sm">Obavijest ima nespremljenih izmjena. Ako nastaviš, izgubit će se.</Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => blocker.reset?.()}>
              Ostani
            </Button>
            <Button color="red" onClick={() => blocker.proceed?.()}>
              Odbaci izmjene
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  )
}

function Section({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <div>
          <Text fw={600}>{title}</Text>
          {description && (
            <Text size="sm" c="dimmed">
              {description}
            </Text>
          )}
        </div>
        {children}
      </Stack>
    </Paper>
  )
}

function SeverityDot({ color }: { color: string }) {
  return (
    <span
      style={{
        width: 10,
        height: 10,
        borderRadius: '50%',
        background: `var(--mantine-color-${color}-6)`,
      }}
    />
  )
}

/** Linije za pregled, svaka jednom (linija može biti uz više stanica). */
function uniqueRoutes(entities: AlertForm['entities']) {
  const routes = entities.flatMap((e) => (e.route ? [e.route] : []))
  return routes.filter((route, index) => routes.findIndex((r) => r.id === route.id) === index)
}
