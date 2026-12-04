import { ActionIcon, Button, Group, Menu, Stack, Text, Tooltip } from '@mantine/core'
import { DateTimePicker } from '@mantine/dates'
import { IconCalendarPlus, IconX } from '@tabler/icons-react'
import dayjs from 'dayjs'
import { type PeriodPreset, type PeriodValue, presetLabels, presetPeriod } from './periods'

interface PeriodsEditorProps {
  value: PeriodValue[]
  onChange: (value: PeriodValue[]) => void
  /** Greške po razdoblju ("periods.0.end") i za cijeli popis ("periods"). */
  errors: Record<string, string>
}

// DateTimePicker radi s lokalnim vremenom bez zone; obavijest pamti ISO s odmakom.
const toPicker = (iso: string) => dayjs(iso).format('YYYY-MM-DD HH:mm:ss')
const fromPicker = (value: string) => dayjs(value).format()

/** Razdoblja obavijesti s gotovim rasponima; prazan kraj znači do daljnjega. */
export function PeriodsEditor({ value, onChange, errors }: PeriodsEditorProps) {
  const update = (index: number, period: PeriodValue) =>
    onChange(value.map((p, i) => (i === index ? period : p)))

  return (
    <Stack gap="xs">
      {value.map((period, index) => (
        <Group key={index} gap="xs" align="flex-start" wrap="nowrap">
          <DateTimePicker
            size="xs"
            label={index === 0 ? 'Od' : undefined}
            aria-label="Od"
            valueFormat="D. M. YYYY. HH:mm"
            value={toPicker(period.start)}
            onChange={(next) => next && update(index, { ...period, start: fromPicker(next) })}
            w={190}
          />
          <DateTimePicker
            size="xs"
            label={index === 0 ? 'Do' : undefined}
            aria-label="Do"
            placeholder="do daljnjega"
            clearable
            valueFormat="D. M. YYYY. HH:mm"
            value={period.end ? toPicker(period.end) : null}
            onChange={(next) => update(index, { ...period, end: next ? fromPicker(next) : null })}
            error={errors[`periods.${index}.end`]}
            w={190}
          />
          {value.length > 1 && (
            <Tooltip label="Ukloni razdoblje">
              <ActionIcon
                variant="subtle"
                color="gray"
                mt={index === 0 ? 24 : 2}
                aria-label="Ukloni razdoblje"
                onClick={() => onChange(value.filter((_, i) => i !== index))}
              >
                <IconX size={16} />
              </ActionIcon>
            </Tooltip>
          )}
        </Group>
      ))}
      {value.length === 0 && (
        <Text size="sm" c={errors.periods ? 'red' : 'dimmed'}>
          {errors.periods ?? 'Bez razdoblja obavijest se ne može objaviti.'}
        </Text>
      )}
      {value.length > 0 && errors.periods && (
        <Text size="xs" c="red">
          {errors.periods}
        </Text>
      )}
      <Group gap="xs">
        <Menu position="bottom-start" withinPortal>
          <Menu.Target>
            <Button size="xs" variant="default" leftSection={<IconCalendarPlus size={14} />}>
              {value.length === 0 ? 'Dodaj razdoblje' : 'Još jedno razdoblje'}
            </Button>
          </Menu.Target>
          <Menu.Dropdown>
            {(Object.keys(presetLabels) as PeriodPreset[]).map((preset) => (
              <Menu.Item key={preset} onClick={() => onChange([...value, presetPeriod(preset)])}>
                {presetLabels[preset]}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
        {value.length === 1 && (
          <Menu position="bottom-start" withinPortal>
            <Menu.Target>
              <Button size="xs" variant="subtle">
                Postavi raspon
              </Button>
            </Menu.Target>
            <Menu.Dropdown>
              {(Object.keys(presetLabels) as PeriodPreset[]).map((preset) => (
                <Menu.Item key={preset} onClick={() => onChange([presetPeriod(preset)])}>
                  {presetLabels[preset]}
                </Menu.Item>
              ))}
            </Menu.Dropdown>
          </Menu>
        )}
      </Group>
    </Stack>
  )
}
