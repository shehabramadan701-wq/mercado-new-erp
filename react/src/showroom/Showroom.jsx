// صفحة المعرض: بيانات ومخزن منفصلين تمامًا عن النظام الرئيسي
// بتستخدم نفس شاشات المخزن، بس على showroomStore.
import { useCallback, useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { ArrowRight, Boxes, Building2, FileInput, LogOut, Menu, Moon, Package, ShoppingBag, Sun, Truck, Warehouse as WarehouseIcon } from 'lucide-react'
import { AppProvider, useApp } from '../data/AppContext'
import { showroomStore } from '../data/stores'
import { makeAccess, staffLabel } from '../logic/access'
import { useTheme } from '../components/Layout'
import Warehouse from '../pages/warehouse/Warehouse'
import Catalog from './Catalog'
import Products from './Products'
import { Directory, Vendors } from './Directory'
import Transfer from './Transfer'

const PAGES = [
  ['', 'مخزن المعرض', WarehouseIcon],
  ['materials', 'الخامات', Boxes],
  ['products', 'المنتجات والمواصفات', ShoppingBag],
  ['directory', 'الفئات والشركات', Building2],
  ['vendors', 'الموردون', Truck],
  ['opening', 'الجرد الافتتاحي', Package],
  ['transfer', 'نقل البيانات', FileInput],
]

// صلاحيات المعرض: أي حد بيدخل المعرض بيدير مخزنه (مفيش أوامر شغل هنا)
function showroomAccess(d, main) {
  const base = makeAccess(d, main.user)
  return {
    ...base,
    me: main.me,
    isManager: main.isManager,
    accounting: main.accounting,
    can: (k) => (k === 'stockExport' || k === 'stockExportCost' ? true : main.can(k)),
    invManage: () => true,
    invUse: () => true,
    stockAdmin: () => true,
    canCount: () => true,
    stockAccess: (m) => !!m,
    stockMaterials: () => d.materials,
    canSeeWarehouse: () => true,
    visibleJobs: () => [],
    invJobs: () => [],
    jobAccessible: () => false,
  }
}

function ShowroomLayout({ onSignOut, onlyShowroom }) {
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
        {!onlyShowroom && (
          <NavLink to="/" className="showroom-btn">
            <ArrowRight size={20} /> العودة للنظام الرئيسي
          </NavLink>
        )}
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
            <Route index element={<Warehouse title="مخزن المعرض" />} />
            <Route path="materials" element={<Catalog key="prices" mode="prices" />} />
            <Route path="products" element={<Products />} />
            <Route path="directory" element={<Directory />} />
            <Route path="vendors" element={<Vendors />} />
            <Route path="opening" element={<Catalog key="opening" mode="opening" />} />
            <Route path="transfer" element={<Transfer />} />
            <Route path="*" element={<Navigate to="/showroom" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}

export default function Showroom({ onSignOut }) {
  const { a: main, notify } = useApp()
  const accessFor = useCallback((d) => showroomAccess(d, main), [main])
  return (
    <AppProvider store={showroomStore} accessFor={accessFor} notify={notify}>
      <ShowroomLayout onSignOut={onSignOut} onlyShowroom={main.home() === '/showroom'} />
    </AppProvider>
  )
}
