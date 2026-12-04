import {
  Alert,
  Button,
  Checkbox,
  Group,
  Input,
  List,
  Modal,
  SegmentedControl,
  Stack,
  Switch,
  Text,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconAlertCircle, IconDownload } from '@tabler/icons-react'
import { useState } from 'react'
import { ApiError, errorMessage } from '@/api/errors'
import { saveFile } from '@/lib/download'
import { type RoutePdfRequest, useRoutesPdf } from './queries'

type Paper = NonNullable<RoutePdfRequest['paper']>
type Language = NonNullable<RoutePdfRequest['language']>

interface RoutesPdfDialogProps {
  /** Odabrane linije, redom kojim idu u PDF. */
  routes: { id: string; label: string }[]
  opened: boolean
  onClose: () => void
}

/**
 * PDF odabranih linija u jednoj datoteci: za svaku vozni red po tipovima dana,
 * shema linije ili oboje, svaki od nove stranice.
 */
export function RoutesPdfDialog({ routes, opened, onClose }: RoutesPdfDialogProps) {
  const pdf = useRoutesPdf()
  const many = routes.length > 1

  const [content, setContent] = useState<string[]>(['timetable'])
  const [paper, setPaper] = useState<Paper>('A4')
  const [language, setLanguage] = useState<Language>('Hr')
  const [showMinutes, setShowMinutes] = useState(false)

  const timetable = content.includes('timetable')
  const diagram = content.includes('diagram')

  const close = () => {
    pdf.reset()
    onClose()
  }

  const submit = () =>
    pdf.mutate(
      {
        ids: routes.map((r) => r.id),
        timetable,
        diagram,
        paper,
        language,
        showMinutes: diagram && showMinutes,
      },
      {
        onSuccess: (file) => {
          saveFile(file)
          if (file.skipped > 0) {
            notifications.show({
              color: 'yellow',
              message: `${file.skipped} od ${routes.length} linija nema ništa za ispis (vožnji ni varijante sa stanicama), pa nisu u PDF-u.`,
            })
          }
          close()
        },
      },
    )

  const problems = pdf.error instanceof ApiError ? pdf.error.problems : []
  const names = routes
    .slice(0, 5)
    .map((r) => r.label)
    .join(', ')

  return (
    <Modal
      opened={opened}
      onClose={close}
      title={many ? `PDF linija (${routes.length})` : `PDF · ${routes[0]?.label ?? ''}`}
      size="md"
    >
      <Stack gap="md">
        {many && (
          <Text size="sm" c="dimmed">
            Sve odabrane linije u jednom PDF-u, svaka od nove stranice: {names}
            {routes.length > 5 ? ' …' : ''}. Linije bez ičega za ispis se preskaču.
          </Text>
        )}

        <Checkbox.Group
          label="Što ispisati"
          value={content}
          onChange={setContent}
          error={content.length === 0 ? 'Odaberi barem jedno.' : undefined}
        >
          <Stack gap={8} mt="xs">
            <Checkbox
              value="timetable"
              label="Vozni red linije"
              description="Svaki tip dana na svojoj stranici: stanice u redovima, vožnje u stupcima, za oba smjera."
            />
            <Checkbox
              value="diagram"
              label="Shema linije"
              description="Stanice svih varijanti oba smjera kao točke na vodoravnoj crti."
            />
          </Stack>
        </Checkbox.Group>

        {diagram && (
          <>
            <Input.Wrapper label="Format sheme">
              <SegmentedControl
                fullWidth
                value={paper}
                onChange={(value) => setPaper(value as Paper)}
                data={[
                  { value: 'A4', label: 'A4' },
                  { value: 'A3', label: 'A3' },
                ]}
              />
            </Input.Wrapper>

            <Input.Wrapper label="Jezik sheme">
              <SegmentedControl
                fullWidth
                value={language}
                onChange={(value) => setLanguage(value as Language)}
                data={[
                  { value: 'Hr', label: 'Hrvatski' },
                  { value: 'En', label: 'English' },
                ]}
              />
            </Input.Wrapper>

            <Switch
              label="Minute vožnje uz stanice na shemi"
              description="Uz svaku stanicu minute od polazne stanice, za oba smjera."
              checked={showMinutes}
              onChange={(event) => setShowMinutes(event.currentTarget.checked)}
            />
          </>
        )}

        {pdf.isError && (
          <Alert color="red" variant="light" icon={<IconAlertCircle />} title="PDF nije izrađen">
            <Text size="sm">{errorMessage(pdf.error)}</Text>
            {problems.length > 0 && (
              <List size="sm" mt="xs" spacing={4}>
                {problems.map((problem) => (
                  <List.Item key={problem}>{problem}</List.Item>
                ))}
              </List>
            )}
          </Alert>
        )}

        <Group justify="flex-end">
          <Button variant="default" onClick={close}>
            Odustani
          </Button>
          <Button
            leftSection={<IconDownload size={16} />}
            loading={pdf.isPending}
            disabled={content.length === 0}
            onClick={submit}
          >
            Preuzmi PDF
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
