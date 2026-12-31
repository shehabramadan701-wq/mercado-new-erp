// خريطة الصفحات
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AppProvider, useApp } from './data/AppContext'
import { getUser, mainStore, setUser } from './data/stores'
import { makeAccess } from './logic/access'
import { inboxRole } from './logic/inbox'
import ErrorAlert, { showError } from './components/ErrorAlert'
import Login from './components/Login'
import Layout, { canExpenses } from './components/Layout'
import Overview from './pages/Overview'
import Today from './pages/Today'
import Requests from './pages/requests/Requests'
import Design from './pages/jobs/Jobs'
import Warehouse from './pages/warehouse/Warehouse'
import QuickCount from './pages/warehouse/QuickCount'
import Team from './pages/Team'
import Backup from './pages/Backup'
import Reports from './pages/Reports'
import AccountsDesk from './pages/accounts/AccountsDesk'
import JobProfits from './pages/accounts/JobProfits'
import Closing from './pages/accounts/Closing'
import Rates from './pages/accounts/Rates'
import MaterialsSheet from './pages/accounts/MaterialsSheet'
import Customers from './pages/accounts/Customers'
import Expenses from './pages/accounts/Expenses'
import Assets from './pages/accounts/Assets'
import Salaries from './pages/accounts/Salaries'
import Finance from './pages/accounts/Finance'
import Moderator from './pages/moderator/Moderator'
import Board from './pages/board/Board'
import JobPage from './pages/jobs/JobDetails'
import Messages from './pages/Messages'
import Alerts from './components/Alerts'
import Showroom from './showroom/Showroom'
import Gallery from './showroom/Gallery'

// يمنع فتح صفحة من غير صلاحية
function Guard({ allow, children }) {
  const { a } = useApp()
  return allow(a) ? children : <Navigate to={a.home()} replace />
}

function Home() {
  const { a } = useApp()
  return <Navigate to={a.home()} replace />
}


// الرسالة بتتعرض كـ popover عشان تظهر فوق أي شاشة مفتوحة (الـ dialog كان بيغطيها)
function Toast({ toast }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el?.showPopover) return
    if (el.matches(':popover-open')) el.hidePopover()
    el.showPopover()
  }, [toast])
  return <div ref={ref} popover="manual" className={'toast ' + toast.tone} role={toast.tone === 'bad' ? 'alert' : 'status'}>{toast.text}</div>
}
export default function App() {
  const [toast, setToast] = useState(null)
  const notify = useCallback((text, tone = '') => (tone === 'bad' ? showError(text) : setToast({ text, tone, at: Date.now() })), [])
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
      <Alerts />
      <Routes>
        <Route path="/showroom/*" element={<Guard allow={(a) => a.canShowroom()}><Showroom onSignOut={() => signIn('')} /></Guard>} />
        <Route element={<Layout onSignOut={() => signIn('')} />}>
          <Route index element={<Home />} />
          <Route path="overview" element={<Guard allow={(a) => a.isManager}><Overview /></Guard>} />
          <Route path="today" element={<Guard allow={(a) => !a.can('route')}><Today /></Guard>} />
          <Route path="requests" element={<Requests />} />
          <Route path="messages" element={<Guard allow={inboxRole}><Messages /></Guard>} />
          <Route path="jobs" element={<Board />} />
          <Route path="jobs/:code" element={<JobPage />} />
          <Route path="board" element={<Navigate to="/jobs" replace />} />
          {/* تابات الأقسام: مقفولة على موظفين المصنع حتى لو فتحوا اللينك */}
          <Route element={<Guard allow={(a) => !a.inFactory}><Outlet /></Guard>}>
            <Route path="design" element={<Guard allow={(a) => !a.isManager && a.canDesign() && !a.canGallery()}><Design /></Guard>} />
            <Route path="gallery" element={<Guard allow={(a) => a.canGallery()}><Gallery /></Guard>} />
            <Route path="warehouse" element={<Guard allow={(a) => a.canSeeWarehouse()}><Warehouse /></Guard>} />
            <Route path="warehouse/count" element={<Guard allow={(a) => a.canCount()}><QuickCount /></Guard>} />
            <Route path="warehouse/details" element={<Guard allow={(a) => a.canStockDetail()}><Moderator /></Guard>} />
            <Route path="team" element={<Guard allow={(a) => a.isManager}><Team /></Guard>} />
            <Route path="backup" element={<Guard allow={(a) => a.isManager}><Backup /></Guard>} />
            <Route path="accounts" element={<Guard allow={(a) => a.accounting()}><AccountsDesk /></Guard>} />
            <Route path="accounts/jobs" element={<Guard allow={(a) => a.accounting()}><JobProfits /></Guard>} />
            <Route path="accounts/closing" element={<Guard allow={(a) => a.accounting()}><Closing /></Guard>} />
            <Route path="accounts/rates" element={<Guard allow={(a) => a.accounting()}><Rates /></Guard>} />
            <Route path="accounts/materials" element={<Guard allow={(a) => a.accounting()}><MaterialsSheet /></Guard>} />
            <Route path="accounts/customers" element={<Guard allow={(a) => a.accounting()}><Customers /></Guard>} />
            <Route path="accounts/expenses" element={<Guard allow={canExpenses}><Expenses /></Guard>} />
            <Route path="accounts/assets" element={<Guard allow={(a) => a.canAssets()}><Assets /></Guard>} />
            <Route path="accounts/salaries" element={<Guard allow={(a) => a.canPayroll()}><Salaries /></Guard>} />
            <Route path="accounts/finance" element={<Guard allow={(a) => a.accounting()}><Finance /></Guard>} />
            <Route path="reports" element={<Guard allow={(a) => a.isManager || a.operationalPanel()}><Reports /></Guard>} />
          </Route>
          <Route path="*" element={<Home />} />
        </Route>
      </Routes>
      {toast && <Toast toast={toast} />}
      <ErrorAlert />
    </AppProvider>
  )
}
