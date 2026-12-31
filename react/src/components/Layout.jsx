// الهيكل الثابت: القائمة الجانبية + الشريط العلوي + الصفحة
import { useEffect, useState, useMemo } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { deskCount } from '../logic/desk'
import {
  LayoutDashboard, Clock, Inbox, Wallet, PenTool, Package, Columns3,
  Users, TrendingUp, Download, Store, MessageCircle, Plus, Menu, Moon, Sun, LogOut, ChevronDown, ChevronLeft, Lock,
} from 'lucide-react'
import { useApp } from '../data/AppContext'
import { staffLabel } from '../logic/access'
import { unreadOf } from '../logic/chat'
import { inboxRole, unreadInbox } from '../logic/inbox'
import { NEW, SURVEYED } from '../logic/phases'
import { PAGES as SHOWROOM_PAGES } from '../showroom/pages'
import { useScrollPlace } from './navigation'
import OrderEditor from '../pages/jobs/OrderEditor'

const TITLES = {
  '/overview': 'لوحة المدير',
  '/today': 'شغل اليوم',
  '/requests': 'الطلبات والمعاينات',
  '/messages': 'الرسائل',
  '/design': 'قسم التصميم',
  '/gallery': 'المعرض · المخزن',
  '/warehouse': 'المخزن · الإدارة والحركات',
  '/warehouse/details': 'المخزن التفصيلي',
  '/warehouse/count': 'الجرد السريع',
  '/team': 'الموارد البشرية · فريق العمل',
  '/backup': 'النسخ الاحتياطي',
  '/reports': 'التقارير والربحية',
  '/accounts': 'المطلوب من الحسابات',
  '/accounts/jobs': 'حساب كل شغلانة',
  '/accounts/closing': 'العمولة والتقفيل',
  '/accounts/customers': 'ملفات الشركات والعملاء',
  '/accounts/rates': 'التكلفة وسعر البيع',
  '/accounts/materials': 'سجل الخامات',
  '/accounts/expenses': 'المصاريف والنثريات والخزنة',
  '/accounts/assets': 'الأصول الثابتة',
  '/accounts/salaries': 'السلف والخصومات',
  '/accounts/finance': 'كل الحركات المالية',
}

// نفس التاب: اسمه «متابعة الشغل» عند المدير والأكاونت مانجر و«أوامر الشغل» عند الباقي
export const jobsLabel = (a) => (a.can('route') ? 'متابعة الشغل' : 'أوامر الشغل')

export const canExpenses = (a) => a.can('dailyExpense') || a.canPrivateExpenses() || a.can('cashReview')

export function accountLinks(a) {
  return [
    ['/accounts', 'المطلوب النهارده', a.accounting()],
    ['/accounts/jobs', 'حساب كل شغلانة', a.accounting()],
    ['/accounts/closing', 'العمولة والتقفيل', a.accounting()],
    ['/accounts/customers', 'العملاء والفواتير', a.accounting()],
    ['/accounts/expenses', 'المصاريف والخزنة', canExpenses(a)],
    ['/accounts/rates', 'الأسعار والتكلفة', a.accounting()],
    ['/accounts/salaries', 'السلف والخصومات', a.canPayroll()],
    ['/accounts/assets', 'الأصول الثابتة', a.canAssets()],
    ['/accounts/finance', 'كل الحركات', a.isManager || a.can('cost') || a.can('cash')],
  ].filter((x) => x[2])
}

export function warehouseLinks(a) {
  return [
    ['/warehouse', 'إدارة المخزن والحركات', a.canSeeWarehouse()],
    ['/warehouse/details', 'المخزن التفصيلي', a.canStockDetail()],
    ['/warehouse/count', 'الجرد السريع', a.canCount()],
  ].filter((x) => x[2])
}

// تاب بيفتح تحته تابات فرعية (الحسابات، المخزن)
// counts: {لينك: عدد}، ولو التاب مقفول المجموع بيظهر عليه
function NavGroup({ label, Icon, base, links, counts = {} }) {
  const { pathname } = useLocation()
  const inside = pathname.startsWith(base)
  const [open, setOpen] = useState(inside)
  useEffect(() => { if (inside) setOpen(true) }, [inside])
  if (!links.length) return null
  const sum = links.reduce((n, [to]) => n + (counts[to] || 0), 0)
  return (
    <>
      <button className={'navitem' + (inside ? ' active' : '')} onClick={() => setOpen(!open)} aria-expanded={open}>
        <Icon size={20} /> {label}
        <span className="grow" />
        {!open && sum > 0 && <span className="nav-count">{sum}</span>}
        {open ? <ChevronDown size={18} /> : <ChevronLeft size={18} />}
      </button>
      {open && links.map(([to, name]) => <NavLink key={to} to={to} end className="sub">{name}{counts[to] > 0 && <span className="nav-count">{counts[to]}</span>}</NavLink>)}
    </>
  )
}

export function useTheme(user) {
  const key = 'mercado-theme-' + user
  const [theme, setTheme] = useState(() => localStorage.getItem(key) || 'light')
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem(key, theme)
  }, [key, theme])
  return [theme, () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))]
}

export default function Layout({ onSignOut }) {
  const { data, a } = useApp()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [newOrder, setNewOrder] = useState(false)
  const [theme, toggleTheme] = useTheme(a.user)
  const accounts = a.inFactory ? [] : accountLinks(a)
  const warehouse = a.inFactory ? [] : warehouseLinks(a)

  useEffect(() => setMenuOpen(false), [pathname])
  useScrollPlace()

  const route = a.can('route')
  const desk = useMemo(() => (a.accounting() ? deskCount(data) : 0), [data, a])
  const fresh = route ? data.requests.filter((r) => [NEW, SURVEYED].includes(r.phase)).length : 0
  const unread = data.jobs.filter((j) => unreadOf(j, a)).length // عدد الشغل اللي فيه جديد، مش عدد الرسايل
  const item = (to, label, Icon, count, hint) => (
    <NavLink to={to}>
      <Icon size={20} /> {label}
      {count > 0 && <span className="nav-count" title={hint}>{count}</span>}
    </NavLink>
  )

  return (
    <div className="app">
      <aside className={'side' + (menuOpen ? ' open' : '')}>
        <div className="logo">MER<span>C</span>ADO</div>
        {a.isManager && item('/overview', 'لوحة المدير', LayoutDashboard)}
        {!a.can('route') && !a.accounting() && item('/today', 'شغل اليوم', Clock)}
        {(a.can('reqView') || a.canReceive() || a.accounting() || data.requests.some(a.intakeAccess)) && item('/requests', 'الطلبات والمعاينات', Inbox, fresh, 'طلبات جديدة')}
        {(route || !a.accounting() || a.me.cover?.length > 0) && item('/jobs', jobsLabel(a), Columns3, unread, 'شغل فيه رسايل جديدة')}
        {inboxRole(a) && item('/messages', 'الرسائل', MessageCircle, unreadInbox(data, a).length, 'رسايل جديدة')}

        {(a.isManager || accounts.length > 0 || warehouse.length > 0) && <small>الأقسام</small>}
        <NavGroup label="الحسابات" Icon={Wallet} base="/accounts" links={accounts} counts={{ '/accounts': desk }} />
        <NavGroup label="المخزن" Icon={Package} base="/warehouse" links={warehouse} />
        {!a.isManager && a.canDesign() && !a.canGallery() && !a.inFactory && item('/design', 'التصميم', PenTool)}
        {a.isManager && item('/team', 'الموارد البشرية', Users)}
        {(a.isManager || (a.operationalPanel() && !a.inFactory)) && item('/reports', a.isManager ? 'التقارير والربحية' : 'المهام المفوّضة', TrendingUp)}
        {a.isManager && item('/backup', 'النسخ الاحتياطي', Download)}

        {a.canGallery() && (
          <>
            <small className="divider">المعرض</small>
            {item('/gallery', 'المخزن', Package)}
            {SHOWROOM_PAGES.slice(1).map(([path, label, Icon]) => (
              <button key={path} className="navitem locked" disabled title="مقفول: محتاج صلاحية المعرض"><Icon size={20} /> {label}<span className="grow" /><Lock size={15} /></button>
            ))}
          </>
        )}

        <span className="grow" />
        {a.canShowroom() && (
          <NavLink to="/showroom" className="showroom-btn">
            <Store size={20} /> اذهب إلى المعرض
          </NavLink>
        )}
      </aside>

      <div className="main">
        <header className="top">
          <button className="menu-btn" onClick={() => setMenuOpen(!menuOpen)} aria-label="القائمة"><Menu /></button>
          <h1>{pathname.startsWith('/jobs') ? jobsLabel(a) : TITLES[pathname] || 'ميركادو'}</h1>
          {a.canReceive() && (
            <button className="primary" onClick={() => setNewOrder(true)}>
              <Plus size={20} /> طلب جديد
            </button>
          )}
          <button onClick={toggleTheme} aria-label="تغيير الألوان">{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
          <span className="who">{staffLabel(a.me)}</span>
          <button onClick={onSignOut} title="تغيير المستخدم"><LogOut size={18} /></button>
        </header>
        <main className="page">
          <Outlet />
        </main>
      </div>
      {newOrder && <OrderEditor onClose={() => setNewOrder(false)} onSaved={() => navigate('/requests')} />}
    </div>
  )
}
