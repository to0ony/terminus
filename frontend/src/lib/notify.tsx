import { Button, CopyButton, List, Stack, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { ApiError, errorMessage } from '@/api/errors'

/** Koliko dugo obavijest o uspjehu ostaje vidljiva. */
export const successDelay = 3000

/**
 * Greška ostaje dok je korisnik ne zatvori (uspjeh nestaje sam), s popisom
 * problema iz odgovora i gumbom za kopiranje, da se može poslati dalje.
 */
export function showError(title: string, error: unknown, id?: string) {
  const message = errorMessage(error)
  const problems = error instanceof ApiError ? error.problems : []
  const details = [title, message, ...problems.map((p) => `- ${p}`)].join('\n')
  notifications.show({
    id,
    color: 'red',
    title,
    autoClose: false,
    message: (
      <Stack gap={6} align="flex-start">
        <Text size="sm">{message}</Text>
        {problems.length > 0 && (
          <List size="sm" spacing={2}>
            {problems.map((p) => (
              <List.Item key={p}>{p}</List.Item>
            ))}
          </List>
        )}
        <CopyButton value={details}>
          {({ copied, copy }) => (
            <Button size="compact-xs" variant="subtle" color="gray" onClick={copy}>
              {copied ? 'Kopirano' : 'Kopiraj detalje'}
            </Button>
          )}
        </CopyButton>
      </Stack>
    ),
  })
}
