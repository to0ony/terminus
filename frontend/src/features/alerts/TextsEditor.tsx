import { ActionIcon, Button, Group, Stack, Tabs, Textarea, TextInput, Tooltip } from '@mantine/core'
import { IconLanguage, IconX } from '@tabler/icons-react'
import { useState } from 'react'
import { emptyText, type TextValue } from './alertForm'
import { languageLabels } from './labels'

/** Isto ograničenje kao u backendu. */
export const maxHeaderLength = 200

interface TextsEditorProps {
  value: TextValue[]
  onChange: (value: TextValue[]) => void
  errors: Record<string, string>
}

/** Tekst po jezicima, svaki u svojoj kartici; prvi jezik je glavni i ne uklanja se. */
export function TextsEditor({ value, onChange, errors }: TextsEditorProps) {
  const [active, setActive] = useState(value[0]?.language ?? 'hr')
  const missing = Object.keys(languageLabels).filter((l) => !value.some((t) => t.language === l))
  const update = (index: number, text: Partial<TextValue>) =>
    onChange(value.map((t, i) => (i === index ? { ...t, ...text } : t)))

  return (
    <Tabs value={active} onChange={(tab) => tab && setActive(tab)} keepMounted={false}>
      <Group justify="space-between" wrap="nowrap" gap="xs">
        <Tabs.List style={{ flex: 1 }}>
          {value.map((text, index) => (
            <Tabs.Tab
              key={text.language}
              value={text.language}
              color={
                Object.keys(errors).some((k) => k.startsWith(`texts.${index}.`)) ? 'red' : undefined
              }
              rightSection={
                index > 0 && (
                  <Tooltip label="Ukloni jezik">
                    <ActionIcon
                      component="span"
                      size="xs"
                      variant="subtle"
                      color="gray"
                      aria-label="Ukloni jezik"
                      onClick={(event) => {
                        event.stopPropagation()
                        onChange(value.filter((_, i) => i !== index))
                        setActive(value[0].language)
                      }}
                    >
                      <IconX size={12} />
                    </ActionIcon>
                  </Tooltip>
                )
              }
            >
              {languageLabels[text.language] ?? text.language}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        {missing.length > 0 && (
          <Button
            size="xs"
            variant="subtle"
            leftSection={<IconLanguage size={14} />}
            onClick={() => {
              onChange([...value, emptyText(missing[0])])
              setActive(missing[0])
            }}
          >
            {languageLabels[missing[0]]}
          </Button>
        )}
      </Group>
      {value.map((text, index) => (
        <Tabs.Panel key={text.language} value={text.language} pt="sm">
          <Stack gap="sm">
            <TextInput
              label="Naslov"
              description={`Kratko i jasno, npr. „Linija 7 ne staje na Trgu“ · ${text.header.length}/${maxHeaderLength}`}
              withAsterisk
              maxLength={maxHeaderLength}
              value={text.header}
              onChange={(event) => update(index, { header: event.currentTarget.value })}
              error={errors[`texts.${index}.header`]}
              data-autofocus={index === 0 || undefined}
            />
            <Textarea
              label="Opis"
              description="Što se događa, do kada i kako putnici mogu zaobići."
              autosize
              minRows={3}
              maxRows={10}
              value={text.description}
              onChange={(event) => update(index, { description: event.currentTarget.value })}
              error={errors[`texts.${index}.description`]}
            />
            <TextInput
              label="Poveznica"
              placeholder="https://…"
              value={text.url}
              onChange={(event) => update(index, { url: event.currentTarget.value })}
              error={errors[`texts.${index}.url`] ?? errors[`texts.${index}.language`]}
            />
          </Stack>
        </Tabs.Panel>
      ))}
    </Tabs>
  )
}
