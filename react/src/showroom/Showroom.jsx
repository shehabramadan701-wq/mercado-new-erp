// صفحة المعرض: مخزن الهدايا والدروع ببيانات منفصلة تمامًا عن النظام الرئيسي
// التابات منقولة من برنامج "مخزن الهدايا والدروع" (المخزن، الجرد والتقارير، الوارد والتلفيات).
import { useCallback, useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { ArrowRight, ClipboardList, FileText, LogOut, Menu, Moon, PackagePlus, Sun, Warehouse as WarehouseIcon } from 'lucide-react'
import { AppProvider, useApp } from '../data/AppContext'
import { showroomStore } from '../data/stores'
import { staffLabel } from '../logic/access'
import { useTheme } from '../components/Layout'
import Stock from './Stock'
import Reports from './Reports'
import Inventory from './Inventory'
import Quotes from './Quotes'

const PAGES = [
  ['', 'المخزن', WarehouseIcon],
  ['reports', 'الجرد والتقارير', ClipboardList],
  ['inventory', 'وارد وتلفيات وجرد فعلي', PackagePlus],
  ['quotes', 'عروض الأسعار', FileText],
]

function ShowroomLayout({ onSignOut, onlyShowroom, staff, services }) {
  const { a } = useApp()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [theme, toggleTheme] = useTheme(a.user)
  useEffect(() => setMenuOpen(false), [pathname])
  const current = pathname.replace(/^\/showroom\/?/, '')
  const title = PAGES.find(([path]) => path === current)?.[1] || 'المعرض'

  return (
    <div className="app showroom">
      <aside className={'side' + (menuOpen ? ' open' : '')}>
        <div className="logo">المعرض</div>
        {PAGES.map(([path, label, Icon]) => (
          <NavLink key={path} to={'/showroom' + (path ? '/' + path : '')} end>
            <Icon size={20} /> {label}
          </NavLink>
        ))}
        <span className="grow" />
        {/* الرجوع للنظام الرئيسي: موظف المعرض صفحته الرئيسية هي المعرض، فبيرجع لشغل اليوم */}
        <NavLink to={onlyShowroom ? '/today' : '/'} className="showroom-btn">
          <ArrowRight size={20} /> العودة للنظام الرئيسي
        </NavLink>
      </aside>
      <div className="main">
        <header className="top">
          <button className="menu-btn" onClick={() => setMenuOpen(!menuOpen)} aria-label="القائمة"><Menu /></button>
          <h1>المعرض · {title}</h1>
          <button onClick={toggleTheme} aria-label="تغيير الألوان">{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
          <span className="who">{staffLabel(a.me)}</span>
          <button onClick={onSignOut} title="تغيير المستخدم"><LogOut size={18} /></button>
        </header>
        <main className="page">
          <Routes>
            <Route index element={<Stock />} />
            <Route path="reports" element={<Reports staff={staff} />} />
            <Route path="inventory" element={<Inventory />} />
            <Route path="quotes" element={<Quotes services={services} />} />
            <Route path="*" element={<Navigate to="/showroom" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}

export default function Showroom({ onSignOut }) {
  const { data, a: main, notify } = useApp()
  const accessFor = useCallback(() => main, [main]) // نفس الموظف وصلاحياته، على بيانات المعرض
  return (
    <AppProvider store={showroomStore} accessFor={accessFor} notify={notify}>
      <ShowroomLayout onSignOut={onSignOut} onlyShowroom={main.home() === '/showroom'} staff={data.staff} services={data.services} />
    </AppProvider>
  )
}
