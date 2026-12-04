/** Prečac: tipke (ili radnja mišem) i što radi. */
export interface Shortcut {
  keys: string
  text: string
}

export interface ShortcutSection {
  title: string
  /** Stranice na kojima prečaci vrijede; prazno za cijelu aplikaciju. */
  paths: RegExp[]
  items: Shortcut[]
}

/** Svi prečaci aplikacije, po stranicama. */
export const shortcutSections: ShortcutSection[] = [
  {
    title: 'Svugdje',
    paths: [],
    items: [
      { keys: 'Ctrl+K', text: 'brza pretraga linija, stanica i stranica' },
      { keys: '?', text: 'ovaj popis prečaca' },
    ],
  },
  {
    title: 'Grafikon voznog reda',
    paths: [/^\/routes\/[^/]+\/schedule/],
    items: [
      { keys: 'Klik', text: 'odabir vožnje (Ctrl+klik dodaje)' },
      { keys: 'Povuci crtu', text: 'pomak cijele vožnje' },
      { keys: 'Povuci točkicu', text: 'vrijeme na stanici; sa Shiftom i sve iza' },
      { keys: 'Povuci zadnju točkicu', text: 'okvirna linija: dolazak na terminus' },
      { keys: 'Klik u retku prve stanice', text: 'nova vožnja' },
      { keys: 'Povuci po praznom', text: 'odabir okvirom' },
      { keys: '↑ ↓', text: 'prethodna / sljedeća vožnja' },
      { keys: 'Ctrl+A', text: 'odabire sve vožnje' },
      { keys: '← →', text: '±1 min (Shift ±5)' },
      { keys: 'Del', text: 'briše odabrane' },
      { keys: 'N', text: 'crtanje nove vožnje (Enter završava, Esc odustaje)' },
      { keys: 'Ctrl+Z / Ctrl+Y', text: 'poništi / ponovi' },
      { keys: 'Ctrl+S', text: 'spremi' },
      { keys: '+ / − / 0', text: 'približi, udalji, cijeli dan' },
      { keys: 'Kotačić', text: 'zum; Shift+kotačić pomak' },
    ],
  },
  {
    title: 'Uređivač varijante',
    paths: [/^\/routes\/[^/]+\/variants\//],
    items: [
      { keys: '↑ ↓', text: 'odabir stanice' },
      { keys: 'Alt+↑ ↓', text: 'premještanje odabrane stanice' },
      { keys: 'Del', text: 'uklanjanje odabrane stanice' },
      { keys: '/', text: 'traži stanicu za dodavanje' },
      { keys: 'F', text: 'odabrana stanica na karti' },
      { keys: 'Esc', text: 'poništi odabir' },
      { keys: 'Ctrl+S', text: 'spremi' },
    ],
  },
]

/** Odjeljci za stranicu: prvo oni te stranice, pa opći, pa ostali. */
export function sectionsFor(pathname: string): { section: ShortcutSection; current: boolean }[] {
  const matches = (s: ShortcutSection) => s.paths.some((p) => p.test(pathname))
  return [
    ...shortcutSections.filter(matches).map((section) => ({ section, current: true })),
    ...shortcutSections.filter((s) => !matches(s)).map((section) => ({ section, current: false })),
  ]
}
