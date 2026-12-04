import { modals } from '@mantine/modals'
import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { isTyping } from '@/lib/keyboard'
import { ShortcutsList } from './ShortcutsList'

/** Otvara popis prečaca; prvo oni stranice na kojoj je korisnik. */
export function openShortcuts(pathname: string) {
  modals.open({
    modalId: 'shortcuts',
    title: 'Prečaci tipkovnice',
    size: 'xl',
    children: <ShortcutsList pathname={pathname} />,
  })
}

/** Tipka „?” izvan polja za unos otvara popis prečaca. */
export function useShortcutsHotkey() {
  const { pathname } = useLocation()
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === '?' && !isTyping(event.target) && !event.ctrlKey && !event.metaKey) {
        event.preventDefault()
        openShortcuts(pathname)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pathname])
}
