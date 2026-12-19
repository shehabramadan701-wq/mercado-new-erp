// صفحة المخزن (بتشتغل للمخزن الرئيسي ولمخزن المعرض)
// العرض البسيط: رصيد كل خامة.  "إدارة المخزن والحركات": كل التفاصيل.
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
import { Card, Check, Modal, Pill, Table, Tabs, Thumb } from '../../components/ui'
import { balances, cancelNeed, finishOf, getMat, matName, matTotal, purchasePlan, sizeOf, unitName } from '../../logic/inventory'
import { stockDepartments } from '../../logic/access'
import { day, downloadCsv, matches, money, unique } from '../../logic/util'
import { MaterialForm, NeedForm, ReceiveForm, UnitsModal } from './dialogs'

function Export({ onClose }) {
  const { data, a } = useApp()
  const [withCost, setWithCost] = useState(false)
  const mats = a.stockMaterials().filter((m) => m.inv)
  const ids = new Set(mats.map((m) => m.id))
  const bal = balances(data)
  const lots = data.inventory.lots.filter((l) => ids.has(l.material))
  const cost = a.can('stockExportCost') || a.accounting()
  return (
    <Modal title="تصدير جرد المخزن" onClose={onClose} narrow>
      {cost && <Check label="تضمين تكاليف الشراء" checked={withCost} onChange={(e) => setWithCost(e.target.checked)} />}
      <div className="actions">
        <button onClick={() => downloadCsv('مخزن-الخامات-' + day() + '.csv',
          ['الخامة', 'الفئة', 'الأقسام', 'الماركة', 'التشطيب', 'اللون', 'المقاس', 'الرصيد', 'وحدة الرصيد', ...(withCost ? ['تكلفة الوحدة', 'سعر البيع'] : [])],
          mats.map((m) => [m.name, m.family, stockDepartments(data, m).join('، '), m.inv.brand, finishOf(m), m.inv.color, sizeOf(m), matTotal(data, m.id, bal), unitName(m), ...(withCost ? [m.cost, m.sale] : [])]))}>الخامات والأرصدة</button>
        <button onClick={() => downloadCsv('مخزن-الوحدات-' + day() + '.csv',
          ['الكود', 'الخامة', 'المكان', 'العهدة', 'الرصيد الافتتاحي', 'الرصيد الحالي', 'الوحدة', 'الحالة', ...(withCost ? ['تكلفة الوحدة'] : [])],
          lots.map((l) => { const m = getMat(data, l.material); return [l.code, matName(m), l.location, data.jobs.find((j) => j.id === l.job)?.code || '', l.initial, bal.get(l.id) || 0, unitName(m), l.shape === 'remnant' ? 'قطعة متبقية' : 'كامل', ...(withCost ? [l.rate] : [])] }))}>الرولات والألواح</button>
        <button onClick={() => downloadCsv('مخزن-الحركات-' + day() + '.csv',
          ['التاريخ والوقت', 'الكود', 'الخامة', 'الحركة', 'تغير الرصيد', 'الوحدة', 'الأوردر', 'الموظف', 'البيان', ...(withCost ? ['القيمة'] : [])],
          data.inventory.moves.filter((t) => ids.has(t.material)).map((t) => { const m = getMat(data, t.material); return [t.at, data.inventory.lots.find((l) => l.id === t.lot)?.code, matName(m), t.kind, t.delta, unitName(m), data.jobs.find((j) => j.id === t.job)?.code || '', t.by, t.note || '', ...(withCost ? [t.value || 0] : [])] }))}>الحركات</button>
      </div>
      <p className="hint">الملفات بتتفتح في Excel مباشرة.</p>
    </Modal>
  )
}

function Balances({ onUnits, onReceive, onEdit, onCopy }) {
  const { data, a } = useApp()
  const [filters, setFilters] = useState({ q: '', family: '', brand: '', finish: '' })
  const mats = data.materials.filter((m) => m.inv && a.stockAccess(m))
  const bal = balances(data)
  const set = (patch) => setFilters({ ...filters, ...patch })
  const filtered = mats.filter((m) =>
    (!filters.family || m.family === filters.family) && (!filters.brand || m.inv.brand === filters.brand) && (!filters.finish || finishOf(m) === filters.finish) &&
    matches([matName(m), m.family, ...data.inventory.lots.filter((l) => l.material === m.id).map((l) => l.code)].join(' '), filters.q))
  const groups = unique(filtered.map((m) => (m.family || 'غير مصنف') + ' / ' + m.name))
  const old = data.materials.filter((m) => !m.inv)

  return (
    <>
      <div className="tiles">
        <div className="tile"><span>مواصفة مسجلة</span><strong>{mats.length}</strong></div>
        <div className="tile"><span>مواصفة لها رصيد</span><strong>{mats.filter((m) => matTotal(data, m.id, bal) > 0).length}</strong></div>
        <div className="tile"><span>رول / لوح / دفعة</span><strong>{data.inventory.lots.filter((l) => (bal.get(l.id) || 0) > 0).length}</strong></div>
      </div>
      <div className="toolbar">
        <input type="search" placeholder="ابحث باسم خامة أو كود رول أو مقاس" value={filters.q} onChange={(e) => set({ q: e.target.value })} />
        <select value={filters.family} onChange={(e) => set({ family: e.target.value })}><option value="">كل الفئات</option>{unique(mats.map((m) => m.family)).map((v) => <option key={v}>{v}</option>)}</select>
        <select value={filters.brand} onChange={(e) => set({ brand: e.target.value })}><option value="">كل الماركات</option>{unique(mats.map((m) => m.inv.brand)).map((v) => <option key={v}>{v}</option>)}</select>
        <select value={filters.finish} onChange={(e) => set({ finish: e.target.value })}><option value="">كل التشطيبات</option>{unique(mats.map(finishOf)).map((v) => <option key={v}>{v}</option>)}</select>
      </div>
      {groups.length === 0 && <p className="empty">لا توجد مواصفات مطابقة. أضف الخامة مرة ثم سجّل رصيدها.</p>}
      {groups.map((name) => {
        const rows = filtered.filter((m) => (m.family || 'غير مصنف') + ' / ' + m.name === name)
        return (
          <details className="card" open key={name}>
            <summary><b>{name}</b> <Pill tone="plain">{rows.length} مواصفات</Pill></summary>
            <Table
              head={['صورة', 'الماركة', 'العرض', 'التشطيب / اللون', 'السُمك', 'الرصيد', 'التفاصيل']}
              rows={rows.map((m) => {
                const lots = data.inventory.lots.filter((l) => l.material === m.id && (bal.get(l.id) || 0) > 0)
                const full = lots.filter((l) => (m.inv.type === 'roll' ? bal.get(l.id) === m.inv.length : l.shape === 'full')).length
                return [
                  <Thumb src={m.inv.photo} />,
                  m.inv.brand || 'غير محدد',
                  m.inv.width + ' ' + (m.inv.type === 'roll' ? 'م' : 'سم'),
                  finishOf(m) + ' / ' + (m.inv.color || '—'),
                  m.inv.thickness + ' مم',
                  <><b>{matTotal(data, m.id, bal)} {unitName(m)}</b><br /><small className="muted">{m.inv.type === 'roll' ? full + ' مقفول / ' + (lots.length - full) + ' مفتوح' : m.inv.type === 'sheet' ? full + ' كامل / ' + (lots.length - full) + ' قطع' : ''}</small></>,
                  <div className="row">
                    <button className="sm" onClick={() => onUnits(m.id)}>عرض الوحدات</button>
                    {a.invManage() && (
                      <>
                        <button className="sm" onClick={() => onReceive(m.id)}>وارد</button>
                        <button className="sm" onClick={() => onEdit(m)}>تعديل</button>
                        <button className="sm" onClick={() => onCopy(m)}>نسخ كمواصفة جديدة</button>
                      </>
                    )}
                  </div>,
                ]
              })}
            />
          </details>
        )
      })}
      {old.length > 0 && a.invManage() && (
        <details className="card">
          <summary>خامات سابقة تحتاج تحديد مواصفاتها</summary>
          <div className="actions">{old.map((m) => <button key={m.id} onClick={() => onEdit(m)}>{m.name}</button>)}</div>
        </details>
      )}
    </>
  )
}

function Needs() {
  const { data, a, save } = useApp()
  const plan = purchasePlan(data, a)
  return (
    <>
      <h3>العجز المجمع لكل الخامات</h3>
      <p className="hint">يُجمع احتياج كل الأوامر المفتوحة ويُطرح الاستهلاك المسجل ثم الرصيد مرة واحدة. الرولات الكاملة تُحسب منفصلة عن الرولات المفتوحة. لا ينشئ التقرير طلب شراء تلقائيًا، ولا يحجز الخامة.</p>
      <Table head={['الخامة', 'المطلوب المتبقي', 'المتاح', 'العجز بالوحدة', 'شراء مقترح']}
        rows={plan.map((p) => [matName(p.m), p.required + ' ' + unitName(p.m), p.available + ' ' + unitName(p.m), p.short, p.buy + ' ' + (p.m.inv.type === 'roll' ? 'رول قياسي' : unitName(p.m))])} />
      <h3 style={{ marginTop: 18 }}>تفاصيل الاحتياجات</h3>
      {data.inventory.needs.map((n) => {
        const m = getMat(data, n.material)
        return (
          <div className="list-item" key={n.id}>
            <span className="grow">{data.jobs.find((j) => j.id === n.job)?.code} · {matName(m)} · {n.qty} {unitName(m)} · {n.note} {n.closed ? '(ملغي)' : ''}</span>
            {!n.closed && a.invManage() && <button className="sm" onClick={() => save((d) => cancelNeed(d, a, n.id), 'تم إلغاء الاحتياج')}>إلغاء الاحتياج</button>}
          </div>
        )
      })}
    </>
  )
}

function Moves() {
  const { data, a } = useApp()
  return (
    <Table
      head={['التاريخ', 'الكود', 'الخامة', 'الحركة', 'التغير', 'الوحدة', 'الأوردر', 'الموظف', 'البيان']}
      rows={data.inventory.moves.filter((t) => a.stockAccess(getMat(data, t.material))).slice().reverse().map((t) => {
        const m = getMat(data, t.material)
        return [t.at.slice(0, 10), data.inventory.lots.find((l) => l.id === t.lot)?.code, matName(m), t.kind, t.delta, unitName(m), data.jobs.find((j) => j.id === t.job)?.code, t.by, t.note]
      })}
    />
  )
}

function JobCosts() {
  const { data } = useApp()
  return (
    <>
      <p>تكلفة الاستهلاك حسب تكلفة التوريد الفعلية، بعد استبعاد قيمة بواقي القص المرتجعة. هذا تقرير مخزني مستقل عن مصروفات النقدية والتكلفة التقديرية الحالية.</p>
      <Table head={['أمر الشغل', 'العميل', 'تكلفة خامات مستهلكة ج.م']}
        rows={data.jobs.map((j) => [j.code, j.client, money(data.inventory.moves.filter((t) => t.job === j.id && t.kind === 'استهلاك').reduce((s, t) => s + (t.value || 0), 0))])} />
    </>
  )
}

export default function Warehouse({ title = 'المخزن · خامات ورولات وألواح' }) {
  const { data, a } = useApp()
  const [detailed, setDetailed] = useState(false)
  const [tab, setTab] = useState('balance')
  const [dialog, setDialog] = useState(null) // {type, id/material}
  const [q, setQ] = useState('')
  const [family, setFamily] = useState('')
  const hasJobs = data.jobs.length > 0
  const mats = a.stockMaterials().filter((m) => m.inv)
  const bal = balances(data)
  const close = () => setDialog(null)

  const dialogs = (
    <>
      {dialog?.type === 'units' && <UnitsModal materialId={dialog.id} onClose={close} />}
      {dialog?.type === 'receive' && <ReceiveForm materialId={dialog.id} onClose={close} />}
      {dialog?.type === 'material' && <MaterialForm material={dialog.material} onClose={close} />}
      {dialog?.type === 'copy' && <MaterialForm copy={dialog.material} onClose={close} />}
      {dialog?.type === 'need' && <NeedForm onClose={close} />}
      {dialog?.type === 'export' && <Export onClose={close} />}
    </>
  )

  if (!detailed) {
    const rows = mats.filter((m) => (!family || m.family === family) && matches([matName(m), sizeOf(m), m.family].join(' '), q))
    return (
      <Card title="رصيد الخامات">
        <div className="toolbar">
          <input type="search" placeholder="الخامة، الماركة أو المقاس" value={q} onChange={(e) => setQ(e.target.value)} aria-label="بحث في المخزن" />
          <select value={family} onChange={(e) => setFamily(e.target.value)} aria-label="الفئة">
            <option value="">كل الفئات</option>
            {unique(mats.map((m) => m.family)).map((f) => <option key={f}>{f}</option>)}
          </select>
          {a.invManage() && <button className="primary" onClick={() => setDialog({ type: 'receive' })}>+ وارد</button>}
          <button onClick={() => setDetailed(true)}>إدارة المخزن والحركات</button>
        </div>
        <Table
          head={['الخامة', 'الماركة', 'المقاس', 'التشطيب', 'الرصيد', '']}
          rows={rows.map((m) => [m.name, m.inv.brand || '—', sizeOf(m), finishOf(m), money(matTotal(data, m.id, bal)) + ' ' + unitName(m), <button className="sm" onClick={() => setDialog({ type: 'units', id: m.id })}>الوحدات</button>])}
          empty="لا توجد خامات. اضغط «إدارة المخزن والحركات» لإضافة أول خامة."
        />
        {dialogs}
      </Card>
    )
  }

  const tabs = [
    ['balance', 'الرصيد والخامات'],
    ...(hasJobs ? [['needs', 'احتياجات وشراء']] : []),
    ['moves', 'الحركات'],
    ...(hasJobs ? [['costs', 'تكلفة الأوردرات']] : []),
  ]
  return (
    <Card title={title} actions={<button onClick={() => setDetailed(false)}>العودة إلى الأرصدة</button>}>
      <p className="hint">إضافة الخامة ← تسجيل الوارد ← تحديد احتياج الأوردر ← نقل للمطبعة ← تسجيل المستخدم فعليًا. المقاسات المختلفة لا تختلط.</p>
      <div className="actions">
        {a.invManage() && (
          <>
            <button className="primary" onClick={() => setDialog({ type: 'material' })}>+ خامة ومواصفات وصورة</button>
            <button onClick={() => setDialog({ type: 'receive' })}>وارد / رصيد افتتاحي</button>
            {hasJobs && <button onClick={() => setDialog({ type: 'need' })}>احتياج أمر شغل</button>}
          </>
        )}
        {(a.can('stockExport') || a.accounting()) && <button onClick={() => setDialog({ type: 'export' })}>طباعة / تصدير المخزن</button>}
      </div>
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'balance' && (
        <Balances
          onUnits={(id) => setDialog({ type: 'units', id })}
          onReceive={(id) => setDialog({ type: 'receive', id })}
          onEdit={(m) => setDialog({ type: 'material', material: m })}
          onCopy={(m) => { const c = structuredClone(m); delete c.id; setDialog({ type: 'copy', material: c }) }}
        />
      )}
      {tab === 'needs' && <Needs />}
      {tab === 'moves' && <Moves />}
      {tab === 'costs' && <JobCosts />}
      {dialogs}
    </Card>
  )
}
