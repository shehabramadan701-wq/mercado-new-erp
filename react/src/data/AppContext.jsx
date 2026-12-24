// بيوصّل البيانات والصلاحيات لكل الشاشات
// useApp() بيرجع: data (البيانات)، a (صلاحيات المستخدم)، commit/save (الحفظ)، notify (رسالة سريعة)
import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from 'react'

const AppContext = createContext(null)

function storageMessage(e) {
  return e?.name === 'QuotaExceededError' ? 'تعذر الحفظ في المتصفح (المساحة امتلأت). صدّر نسخة احتياطية.' : e?.message || 'تعذر الحفظ'
}

export function AppProvider({ store, accessFor, notify, children }) {
  const data = useSyncExternalStore(store.subscribe, store.get)
  const a = useMemo(() => accessFor(data), [accessFor, data])

  // commit: يحفظ أو يرمي الخطأ (للفورمات اللي بتعرض الخطأ جوّاها)
  const commit = useCallback(
    (change, okMessage) => {
      try {
        let result
        store.update((draft) => {
          result = change(draft)
        })
        if (okMessage) notify(okMessage)
        return result
      } catch (e) {
        throw new Error(storageMessage(e))
      }
    },
    [store, notify],
  )

  // save: يحفظ ولو فيه خطأ يظهره كرسالة ويرجّع false
  const save = useCallback(
    (change, okMessage) => {
      try {
        commit(change, okMessage)
        return true
      } catch (e) {
        notify(e.message, 'bad')
        return false
      }
    },
    [commit, notify],
  )

  const value = useMemo(() => ({ data, a, commit, save, notify, store }), [data, a, commit, save, notify, store])
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export const useApp = () => useContext(AppContext)

// زرار أو جزء بيظهر للي معاه الصلاحية بس: <Can k="matAdd">…</Can>
export function Can({ k, children }) {
  return useApp().a.can(k) ? children : null
}
