// خامات أمر الشغل: المطلوب، المتاح للاستخدام، والمستهلك فعليًا
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
import { Table } from '../../components/ui'
import { balances, getMat, matName, unitName, usedOnJob } from '../../logic/inventory'
import { money } from '../../logic/util'
import { FullRollsForm, LotModal, NeedForm } from './dialogs'

export default function JobMaterials({ j }) {
  const { data, a } = useApp()
  const [dialog, setDialog] = useState(null)
  const bal = balances(data)
  const needs = data.inventory.needs.filter((n) => n.job === j.id && a.stockAccess(getMat(data, n.material)))
  const moves = data.inventory.moves.filter((t) => t.job === j.id && t.kind === 'استهلاك' && a.stockAccess(getMat(data, t.material)))
  const lots = data.inventory.lots.filter((l) => (bal.get(l.id) || 0) > 0 && (!l.job || l.job === j.id) && a.stockAccess(getMat(data, l.material)))

  return (
    <>
      <p>المواصفات المطلوبة والمسحوب الفعلي لكل رول / لوح.</p>
      <Table
        head={['الخامة', 'المطلوب', 'المستهلك', 'المتبقي من الاحتياج', 'الوحدة']}
        rows={needs.map((n) => {
          const m = getMat(data, n.material)
          const used = usedOnJob(data, j.id, n.material)
          return [matName(m), n.qty, used, Math.max(0, n.qty - used), unitName(m)]
        })}
        empty="لا يوجد احتياج مسجل."
      />
      <div className="actions">
        {a.invManage() && <button onClick={() => setDialog({ type: 'need' })}>+ إضافة / تعديل الاحتياج</button>}
        {a.invUse() && <button onClick={() => setDialog({ type: 'rolls' })}>استهلاك رولات كاملة دفعة واحدة</button>}
      </div>
      <h3>الرولات والألواح المتاحة للاستخدام</h3>
      <div className="actions">
        {lots.map((l) => {
          const m = getMat(data, l.material)
          return <button key={l.id} onClick={() => setDialog({ type: 'lot', id: l.id })}>{l.code} · {matName(m)} · {bal.get(l.id)} {unitName(m)}</button>
        })}
        {!lots.length && <span className="muted">لا توجد وحدات متاحة.</span>}
      </div>
      <h3>الاستهلاك الفعلي</h3>
      <Table
        head={['الخامة', 'كود الوحدة', 'الكمية', 'الموظف', 'التاريخ']}
        rows={moves.map((t) => [matName(getMat(data, t.material)), data.inventory.lots.find((l) => l.id === t.lot)?.code, -t.delta, t.by, t.at.slice(0, 10)])}
      />
      {a.accounting() && (
        <>
          <p>تكلفة الخامات الفعلية: {money(moves.reduce((s, t) => s + (t.value || 0), 0))} ج.م</p>
          <p className="hint">تقرير مخزني مستقل؛ لم تُضَف إلى مصروفات النقدية أو التكلفة التقديرية منعًا لاحتسابها مرتين.</p>
        </>
      )}
      {dialog?.type === 'need' && <NeedForm jobId={j.id} onClose={() => setDialog(null)} />}
      {dialog?.type === 'rolls' && <FullRollsForm job={j} onClose={() => setDialog(null)} />}
      {dialog?.type === 'lot' && <LotModal lotId={dialog.id} jobId={j.id} onClose={() => setDialog(null)} />}
    </>
  )
}
