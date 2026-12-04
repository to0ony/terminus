import 'maplibre-gl/dist/maplibre-gl.css'
import { Box, Text, Tooltip, useComputedColorScheme } from '@mantine/core'
import { Map } from 'maplibre-gl'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { mapStyleUrl, useMapStyle } from '@/components/map/mapStyles'
import '@/components/map/maplibreWorker'

const size = 72

interface StopMiniMapProps {
  stop: { id: string; name: string; latitude?: number | null; longitude?: number | null }
}

/**
 * Mala kvadratna karta s položajem stanice, da se stanice istog imena (npr.
 * po jedna za svaki smjer) razlikuju na prvi pogled. Klik otvara stanicu.
 */
export function StopMiniMap({ stop }: StopMiniMapProps) {
  const container = useRef<HTMLDivElement>(null)
  const colorScheme = useComputedColorScheme('light')
  const [style] = useMapStyle()
  const styleUrl = mapStyleUrl(style, colorScheme)
  const { latitude, longitude } = stop
  const placed = latitude != null && longitude != null

  useEffect(() => {
    if (!placed) {
      return
    }
    const map = new Map({
      container: container.current!,
      style: styleUrl,
      center: [longitude, latitude],
      zoom: 16,
      interactive: false,
      attributionControl: false,
    })
    return () => map.remove()
  }, [placed, latitude, longitude, styleUrl])

  const frame = {
    width: size,
    height: size,
    flexShrink: 0,
    position: 'relative' as const,
    overflow: 'hidden',
    borderRadius: 'var(--mantine-radius-sm)',
    border: '1px solid var(--mantine-color-default-border)',
  }

  if (!placed) {
    return (
      <Box
        style={{ ...frame, display: 'grid', placeItems: 'center' }}
        bg="var(--mantine-color-default-hover)"
      >
        <Text size="xs" c="dimmed" ta="center" lh={1.2}>
          bez položaja
        </Text>
      </Box>
    )
  }

  return (
    <Tooltip label={`${stop.name} · otvori stanicu u novoj kartici`} openDelay={300}>
      <Box
        component={Link}
        to={`/stops/${stop.id}`}
        target="_blank"
        rel="noopener"
        aria-label={`Stanica ${stop.name} na karti`}
        style={{ ...frame, display: 'block' }}
      >
        <div ref={container} style={{ position: 'absolute', inset: 0 }} />
        {/* Stanica je u središtu karte. */}
        <span
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: 12,
            height: 12,
            margin: -6,
            borderRadius: '50%',
            background: 'var(--mantine-color-red-6)',
            border: '2px solid white',
            boxShadow: '0 0 0 1px rgba(0,0,0,0.3)',
            pointerEvents: 'none',
          }}
        />
      </Box>
    </Tooltip>
  )
}
