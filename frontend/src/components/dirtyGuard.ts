import { createContext, useContext, useEffect, useState } from 'react'

/** Obrazac u GuardedModalu javlja ima li nespremljenih izmjena. */
export const DirtyContext = createContext<(dirty: boolean) => void>(() => {})

/** Javlja GuardedModalu ima li obrazac nespremljenih izmjena; izvan njega ne radi ništa. */
export function useReportDirty(dirty: boolean) {
  const report = useContext(DirtyContext)
  useEffect(() => {
    report(dirty)
    return () => report(false)
  }, [dirty, report])
}

/**
 * Izmjene kao razlika od početnih vrijednosti obrasca (zapamćenih pri prvom
 * prikazu), za obrasce sa stanjem u useState.
 */
export function useDirtyValues(values: unknown) {
  const current = JSON.stringify(values)
  const [initial] = useState(current)
  useReportDirty(current !== initial)
}
