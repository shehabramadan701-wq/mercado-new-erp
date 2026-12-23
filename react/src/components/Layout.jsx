// الهيكل الثابت: القائمة الجانبية + الشريط العلوي + الصفحة
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Clock, Inbox, ClipboardList, CheckCircle2, Wallet, PenTool, Package, Columns3,
  Users, TrendingUp, Download, Store, Plus, Menu, Moon, Sun, LogOut, ChevronDown, ChevronLeft,
} from 'lucide-react'
import { useApp } from '../data/AppContext'
import { staffLabel } from '../logic/access'
import OrderEditor from '../pages/jobs/OrderEditor'

const TITLES = {
  '/overview': 'لوحة المدير',
  '/today': 'شغل اليوم',
  '/requests': 'الطلبات والمعاينات',
  '/jobs': 'أوامر الشغل',
  '/approvals': 'طلبات الاعتماد',
  '/design': 'قسم التصميم',
  '/warehouse': 'المخزن · الإدارة والحركات',
  '/warehouse/details': 'المخزن التفصيلي',
  '/board': 'متابعة الشغل',
  '/warehouse/count': 'الجرد السريع',
  '/team': 'الموارد البشرية · فريق العمل',
  '/backup': 'النسخ الاحتياطي',
  '/reports': 'التقارير والربحية',
  '/accounts/customers': 'ملفات الشركات والعملاء',
  '/accounts/rates': 'التكلفة وسعر البيع',
  '/accounts/materials': 'سجل الخامات',
  '/accounts/expenses': 'النثريات والخزنة',
  '/accounts/assets': 'الأصول الثابتة',
  '/accounts/salaries': 'السلف والخصومات',
  '/accounts/finance': 'الحركات المالية',
}

export const canExpenses = (a) => a.can('dailyExpense') || a.canPrivateExpenses() || a.can('cashReview')

export function accountLinks(a) {
  return [
    ['/accounts/rates', 'التكلفة والبيع', a.accounting()],
    ['/accounts/customers', 'الفواتير والعملاء', a.accounting()],
    ['/accounts/expenses', 'النثريات والخزنة', canExpenses(a)],
    ['/accounts/assets', 'الأصول الثابتة', a.canAssets()],
    ['/accounts/salaries', 'السلف والخصومات', a.canPayroll()],
    ['/accounts/finance', 'الحركات المالية', a.isManager || a.can('cost') || a.can('cash')],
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
function NavGroup({ label, Icon, base, links }) {
  const { pathname } = useLocation()
  const inside = pathname.startsWith(base)
  const [open, setOpen] = useState(inside)
  useEffect(() => { if (inside) setOpen(true) }, [inside])
  if (!links.length) return null
  return (
    <>
      <button className={'navitem' + (inside ? ' active' : '')} onClick={() => setOpen(!open)} aria-expanded={open}>
        <Icon size={20} /> {label}
        <span className="grow" />
        {open ? <ChevronDown size={18} /> : <ChevronLeft size={18} />}
      </button>
      {open && links.map(([to, name]) => <NavLink key={to} to={to} end className="sub">{name}</NavLink>)}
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
  const accounts = accountLinks(a)
  const warehouse = warehouseLinks(a)

  useEffect(() => setMenuOpen(false), [pathname])

  const jobs = a.visibleJobs()
  const item = (to, label, Icon) => (
    <NavLink to={to}>
      <Icon size={20} /> {label}
    </NavLink>
  )

  return (
    <div className="app">
      <aside className={'side' + (menuOpen ? ' open' : '')}>
        <div className="logo">MER<span>C</span>ADO</div>
        {a.isManager && item('/overview', 'لوحة المدير', LayoutDashboard)}
        {item('/today', 'شغل اليوم', Clock)}
        {(a.frontDesk() || a.accounting() || a.can('createOrder') || data.requests.some(a.intakeAccess)) && item('/requests', 'الطلبات والمعاينات', Inbox)}
        {item('/jobs', 'أوامر الشغل', ClipboardList)}
        {a.canBoard() && item('/board', 'متابعة الشغل', Columns3)}
        {(a.isManager || jobs.some((j) => j.approval === 'pending')) && item('/approvals', 'طلبات الاعتماد', CheckCircle2)}

        {(a.isManager || accounts.length || warehouse.length) && <small>الأقسام</small>}
        <NavGroup label="الحسابات" Icon={Wallet} base="/accounts" links={accounts} />
        <NavGroup label="المخزن" Icon={Package} base="/warehouse" links={warehouse} />
        {a.canDesign() && item('/design', 'التصميم', PenTool)}
        {a.isManager && item('/team', 'الموارد البشرية', Users)}
        {(a.isManager || a.operationalPanel()) && item('/reports', a.isManager ? 'التقارير والربحية' : 'المهام المفوّضة', TrendingUp)}
        {a.isManager && item('/backup', 'النسخ الاحتياطي', Download)}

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
          <h1>{TITLES[pathname] || 'ميركادو'}</h1>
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
