import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, useLocation } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { useTableParams } from './useTableParams'

function wrapper(url: string) {
  return ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
  )
}

function useParamsAndUrl() {
  const table = useTableParams()
  const location = useLocation()
  return { table, search: location.search }
}

describe('useTableParams', () => {
  beforeEach(() => sessionStorage.clear())

  it('remembers the filters of a list and restores them on a bare address', async () => {
    const first = renderHook(useParamsAndUrl, { wrapper: wrapper('/routes') })
    act(() => first.result.current.table.setFilter('q', 'bolnica'))
    await waitFor(() => expect(first.result.current.search).toBe('?q=bolnica'))
    first.unmount()

    const again = renderHook(useParamsAndUrl, { wrapper: wrapper('/routes') })
    // Već prvi prikaz vidi zapamćeni filtar (početna vrijednost polja pretrage).
    expect(again.result.current.table.get('q')).toBe('bolnica')
    await waitFor(() => expect(again.result.current.search).toBe('?q=bolnica'))
  })

  it('keeps an explicit address and forgets cleared filters', async () => {
    sessionStorage.setItem('terminus-table:/stops', 'q=centar')
    const linked = renderHook(useParamsAndUrl, { wrapper: wrapper('/stops?q=kolodvor') })
    expect(linked.result.current.table.get('q')).toBe('kolodvor')

    act(() => linked.result.current.table.clearFilters(['q']))
    await waitFor(() => expect(linked.result.current.search).toBe(''))
    expect(sessionStorage.getItem('terminus-table:/stops')).toBeNull()
  })
})
