import { Modal, type ModalProps, Text } from '@mantine/core'
import { modals } from '@mantine/modals'
import { useCallback, useRef } from 'react'
import { DirtyContext } from './dirtyGuard'

/**
 * Modal s obrascem: zatvaranje (X, Esc, klik izvan) uz nespremljene izmjene
 * pita „Odbaci izmjene?”. Obrazac ih javlja s useDirtyValues ili
 * useReportDirty; „Odustani” i spremanje zatvaraju bez pitanja.
 */
export function GuardedModal({ onClose, children, ...props }: ModalProps) {
  const dirty = useRef(false)
  const report = useCallback((value: boolean) => {
    dirty.current = value
  }, [])

  const close = () => {
    if (!dirty.current) {
      onClose()
      return
    }
    modals.openConfirmModal({
      title: 'Odbaci izmjene?',
      children: <Text size="sm">Izmjene u obrascu nisu spremljene i bit će izgubljene.</Text>,
      labels: { confirm: 'Odbaci izmjene', cancel: 'Nastavi uređivanje' },
      confirmProps: { color: 'red' },
      onConfirm: () => {
        dirty.current = false
        onClose()
      },
    })
  }

  return (
    <Modal {...props} onClose={close}>
      <DirtyContext.Provider value={report}>{children}</DirtyContext.Provider>
    </Modal>
  )
}
