import { Badge, Group, Kbd, SimpleGrid, Stack, Table, Text } from '@mantine/core'
import { sectionsFor } from './shortcuts'

/** Prečaci po odjeljcima; odjeljak trenutne stranice je prvi i označen. */
export function ShortcutsList({ pathname }: { pathname: string }) {
  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
      {sectionsFor(pathname).map(({ section, current }) => (
        <Stack key={section.title} gap={6}>
          <Group gap="xs">
            <Text fw={600} size="sm">
              {section.title}
            </Text>
            {current && (
              <Badge size="xs" variant="light" tt="none">
                ova stranica
              </Badge>
            )}
          </Group>
          <Table verticalSpacing={4} horizontalSpacing={0} withRowBorders={false}>
            <Table.Tbody>
              {section.items.map((item) => (
                <Table.Tr key={item.keys + item.text}>
                  <Table.Td w="45%" style={{ verticalAlign: 'top' }}>
                    <Kbd size="xs">{item.keys}</Kbd>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{item.text}</Text>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Stack>
      ))}
    </SimpleGrid>
  )
}
