// خريطة الصفحات
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppProvider, useApp } from './data/AppContext'
import { getUser, mainStore, setUser } from './data/stores'
import { makeAccess } from './logic/access'
import Login from './components/Login'
import Layout from './components/Layout'
import Overview from './pages/Overview'
import Today from './pages/Today'
import Requests from './pages/requests/Requests'
import Jobs from './pages/jobs/Jobs'
import Approvals from './pages/Approvals'
import Warehouse from './pages/warehouse/Warehouse'
import QuickCount from './pages/warehouse/QuickCount'
import Team from './pages/Team'
import Backup from './pages/Backup'
import NotReady from './pages/NotReady'
import Showroom from './showroom/Showroom'

// يمنع فتح صفحة من غير صلاحية
function Guard({ allow, children }) {
  const { a } = useApp()
  return allow(a) ? children : <Navigate to={a.home()} replace />
}

function Home() {
  const { a } = useApp()
  return <Navigate to={a.home()} replace />
}

export default function App() {
  const [toast, setToast] = useState(null)
  const notify = useCallback((text, tone = '') => setToast({ text, tone, at: Date.now() }), [])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 4500)
    return () => clearTimeout(t)
  }, [toast])

  const [user, setCurrent] = useState(getUser)
  const data = useSyncExternalStore(mainStore.subscribe, mainStore.get)
  const accessFor = useCallback((d) => makeAccess(d, user), [user])
  const signIn = useCallback((name) => {
    setUser(name)
    setCurrent(name)
    window.location.hash = '#/' // كل موظف يبدأ من صفحته
  }, [])

  if (!data.staff.some((p) => p.name === user)) return <Login staff={data.staff} onPick={signIn} />

  return (
    <AppProvider store={mainStore} accessFor={accessFor} notify={notify}>
      <Routes>
        <Route path="/showroom/*" element={<Guard allow={(a) => a.canShowroom()}><Showroom onSignOut={() => signIn('')} /></Guard>} />
        <Route element={<Layout onSignOut={() => signIn('')} />}>
          <Route index element={<Home />} />
          <Route path="overview" element={<Guard allow={(a) => a.isManager}><Overview /></Guard>} />
          <Route path="today" element={<Today />} />
          <Route path="requests" element={<Requests />} />
          <Route path="jobs" element={<Jobs mode="jobs" />} />
          <Route path="approvals" element={<Approvals />} />
          <Route path="design" element={<Guard allow={(a) => a.isManager || a.inDept('التصميم')}><Jobs mode="design" /></Guard>} />
          <Route path="warehouse" element={<Guard allow={(a) => a.canSeeWarehouse()}><Warehouse /></Guard>} />
          <Route path="count" element={<Guard allow={(a) => a.canCount()}><QuickCount /></Guard>} />
          <Route path="team" element={<Guard allow={(a) => a.isManager}><Team /></Guard>} />
          <Route path="backup" element={<Guard allow={(a) => a.isManager}><Backup /></Guard>} />
          <Route path="accounts/:section" element={<NotReady />} />
          <Route path="reports" element={<NotReady />} />
          <Route path="*" element={<Home />} />
        </Route>
      </Routes>
      {toast && <div className={'toast ' + toast.tone} role="status">{toast.text}</div>}
    </AppProvider>
  )
}
