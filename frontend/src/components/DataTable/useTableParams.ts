import { useEffect, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import type { SortState } from './tableModel'

export const pageSizes = [25, 50, 100]

/** Parametri koji otvaraju nešto jednokratno, pa se ne pamte (npr. dodavanje stanice). */
const transient = ['add']

const storageKey = (path: string) => `terminus-table:${path}`

/** Adresa bez jednokratnih parametara, za pamćenje. */
function persistable(params: URLSearchParams): string {
  const copy = new URLSearchParams(params)
  transient.forEach((key) => copy.delete(key))
  return copy.toString()
}

/**
 * Stanje tablice u adresi: filtri (po nazivu), `sort` i `desc`, `page` i
 * `size`. Promjena filtra ili redoslijeda vraća na prvu stranicu, pa se prikaz
 * može podijeliti poveznicom i preživi osvježavanje. Zadnje stanje se pamti u
 * kartici preglednika: povratak na popis iz izbornika ili breadcrumbsa (adresa
 * bez parametara) vraća filtre, redoslijed i stranicu.
 */
export function useTableParams(defaultPageSize = 25) {
  const [urlParams, setSearchParams] = useSearchParams()
  const { pathname, key } = useLocation()

  // Prazna adresa pri otvaranju vraća zapamćeno stanje. Vrijedi već u prvom
  // prikazu (npr. za početnu vrijednost polja pretrage), a efekt ga upiše u adresu.
  const [saved] = useState(() => {
    const value = sessionStorage.getItem(storageKey(pathname))
    return value && persistable(urlParams) === '' ? new URLSearchParams(value) : null
  })
  // Dok adresa nije promijenjena (svaka promjena daje novi key), vrijedi zapamćeno.
  const [openedKey] = useState(key)
  const restoring = saved !== null && key === openedKey
  const searchParams = restoring ? saved : urlParams

  useEffect(() => {
    if (restoring) {
      setSearchParams(
        (params) => {
          saved.forEach((value, key) => params.set(key, value))
          return params
        },
        { replace: true },
      )
      return
    }
    const current = persistable(urlParams)
    if (current) {
      sessionStorage.setItem(storageKey(pathname), current)
    } else {
      sessionStorage.removeItem(storageKey(pathname))
    }
  }, [pathname, urlParams, saved, restoring, setSearchParams])

  const update = (change: (params: URLSearchParams) => void, keepPage = false) =>
    setSearchParams(
      (params) => {
        change(params)
        if (!keepPage) {
          params.delete('page')
        }
        return params
      },
      { replace: true },
    )

  const size = Number(searchParams.get('size'))
  const pageSize = pageSizes.includes(size) ? size : defaultPageSize
  const sort: SortState = {
    key: searchParams.get('sort'),
    descending: searchParams.get('desc') === '1',
  }

  return {
    get: (key: string) => searchParams.get(key),
    setFilter: (key: string, value: string | null) =>
      update((params) => (value ? params.set(key, value) : params.delete(key))),
    /** Briše sve filtre; redoslijed i veličina stranice ostaju. */
    clearFilters: (keys: string[]) => update((params) => keys.forEach((key) => params.delete(key))),
    sort,
    setSort: ({ key, descending }: SortState) =>
      update((params) => {
        if (key) {
          params.set('sort', key)
        } else {
          params.delete('sort')
        }
        if (descending) {
          params.set('desc', '1')
        } else {
          params.delete('desc')
        }
      }),
    page: Number(searchParams.get('page')) || 1,
    setPage: (page: number) =>
      update(
        (params) => (page > 1 ? params.set('page', String(page)) : params.delete('page')),
        true,
      ),
    pageSize,
    setPageSize: (value: number) =>
      update((params) =>
        value === defaultPageSize ? params.delete('size') : params.set('size', String(value)),
      ),
  }
}
