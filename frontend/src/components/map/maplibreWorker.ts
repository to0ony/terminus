import { setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'

// MapLibre traži worker pokraj svog modula, a Vite ga pakira drugamo; ovako
// worker postaje zasebna datoteka i u razvoju i u buildu. Uvozi ga svaka
// komponenta koja stvara kartu.
setWorkerUrl(workerUrl)
