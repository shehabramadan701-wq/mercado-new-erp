// كل أوامر الشغل في قائمة واحدة: أوامر النظام (اللي جاية من الطلبات) + أوامر اللوحة
// كل أمر بيتفتح ويتحفظ في بياناته هو، فمفيش أرقام بتتنقل بين الاتنين.
import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { AppProvider, useApp } from '../../data/AppContext'
import { boardStore, mainStore } from '../../data/stores'
import { makeAccess } from '../../logic/access'
import JobDetails from '../jobs/JobDetails'

// بيرجع [{j, a, store}] للأوامر اللي المستخدم يشوفها. بتتنادى من صفحات النظام الرئيسي
// everything = كل الأوامر من غير فلترة (اللي بينادي بيفلتر بنفسه)
export function useAllJobs(everything = false) {
  const { data, a } = useApp()
  const board = useSyncExternalStore(boardStore.subscribe, boardStore.get)
  return useMemo(() => {
    const pick = (d, access, store) => (everything || access.accounting() ? d.jobs : access.visibleJobs()).map((j) => ({ j, a: access, store }))
    return [...pick(data, a, mainStore), ...pick(board, makeAccess(board, a.user), boardStore)]
  }, [data, board, a, everything])
}

export function InStore({ store, children }) {
  const { a, notify } = useApp()
  const accessFor = useCallback((d) => makeAccess(d, a.user), [a.user])
  return <AppProvider store={store} accessFor={accessFor} notify={notify}>{children}</AppProvider>
}

export function JobWindow({ entry, onClose }) {
  if (!entry) return null
  return <InStore store={entry.store}><JobDetails jobId={entry.j.id} onClose={onClose} /></InStore>
}
