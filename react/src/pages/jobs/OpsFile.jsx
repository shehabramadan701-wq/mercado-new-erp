// ملف التنفيذ: التصميم وموافقة العميل، مواعيد التركيب، ومستندات الحسابات
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
import { Field, FormModal, NumberField, Select, Table, Thumb } from '../../components/ui'
import { log } from '../../logic/jobs'
import { check, day, money, newId, shrinkImage } from '../../logic/util'
import { askConfirm, showError } from '../../components/ErrorAlert'

const DOC_TYPES = ['أمر شراء PO', 'عربون محصّل', 'تحصيل', 'إذن استلام']

export default function OpsFile({ j }) {
  const { data, a, commit, save, notify } = useApp()
  const [form, setForm] = useState(null) // 'work' | 'visit' | 'doc'
  const ops = j.ops || { work: [], visits: [], docs: [], designStatus: 'قيد التصميم' }
  const worker = a.isManager || j.owner === a.user || j.items.some(a.ownLine)
  const edit = (change, ok) => commit((d) => {
    const job = d.jobs.find((x) => x.id === j.id)
    job.ops ??= { work: [], visits: [], docs: [], designStatus: 'قيد التصميم' }
    change(job, d)
  }, ok)

  async function uploadProof(e) {
    const file = e.target.files[0]
    if (!file) return
    try {
      const proof = await shrinkImage(file)
      save((d) => {
        const job = d.jobs.find((x) => x.id === j.id)
        job.ops.proof = proof
        job.ops.designStatus = 'اعتمد العميل التصميم'
        log(job, a.user, 'تسجيل موافقة العميل على التصميم')
      }, 'تم رفع موافقة التصميم')
    } catch (err) {
      notify(err.message, 'bad')
    }
  }

  return (
    <>
      {worker && (
        <section className="card">
          <div className="card-head"><h2>التصميم والتنفيذ</h2><span className="pill">{ops.designStatus}</span></div>
          <Table head={['الموظف', 'ساعات التصميم', 'تفاصيل العمل']} rows={ops.work.map((w) => [w.by, w.hours, w.note])} empty="لسه مفيش وقت تصميم مسجّل." />
          <div className="actions">
            <button onClick={() => setForm('work')}>تسجيل وقت أو تعديل</button>
            <label className="btn">رفع موافقة التصميم<input type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={uploadProof} /></label>
          </div>
          {ops.proof && (
            <div className="row">
              <Thumb src={ops.proof} />
              <button
                className="primary"
                onClick={() => save((d) => {
                  const job = d.jobs.find((x) => x.id === j.id)
                  job.stage = 'إنتاج'
                  job.ops.designStatus = 'استلمت المطبعة'
                  job.items.forEach((i) => (i.stage = 'إنتاج'))
                  log(job, a.user, 'تأكيد استلام المطبعة')
                }, 'تم تأكيد استلام المطبعة')}
              >
                تأكيد استلام المطبعة
              </button>
            </div>
          )}
        </section>
      )}

      <section className="card">
        <div className="card-head"><h2>التركيب والصيانة</h2><button onClick={() => setForm('visit')}>حجز موعد</button></div>
        <Table head={['الفريق', 'التاريخ', 'من', 'إلى', 'المهمة']} rows={ops.visits.map((v) => [v.crew, v.date, v.from, v.to, v.task])} empty="لا توجد مواعيد." />
      </section>

      {a.accounting() && (
        <section className="card">
          <div className="card-head"><h2>مستندات الحسابات والتحصيل</h2><button onClick={() => setForm('doc')}>إضافة مستند</button></div>
          <Table head={['النوع', 'رقم المستند', 'التاريخ', 'القيمة', 'ميعاد التحصيل']} rows={ops.docs.map((x) => [x.type, x.ref, x.date, money(x.value), x.due || '—'])} empty="لا توجد مستندات." />
        </section>
      )}

      {form === 'work' && (
        <FormModal
          title="تسجيل وقت أو تعديل"
          onClose={() => setForm(null)}
          onSubmit={(f) => {
            check(f.hours > 0 && f.note, 'اكتب الساعات والشغل المطلوب')
            edit((job, d) => {
              job.ops.work.push({ hours: f.hours, note: f.note, by: a.user })
              job.ops.designStatus = 'قيد التصميم'
              delete job.ops.proof
              const rate = Number(d.shopConfig?.design || 0)
              if (rate > 0) d.ledger.push({ id: newId(), job: job.id, type: 'مصروف', date: day(), value: f.hours * rate, item: 'وقت التصميم', detail: f.note, by: a.user })
              log(job, a.user, 'تسجيل ' + f.hours + ' ساعة تصميم')
            }, 'تم التسجيل')
          }}
        >
          <NumberField label="عدد الساعات" name="hours" step=".25" required />
          <Field label="الشغل أو التعديل المطلوب" name="note" required full />
        </FormModal>
      )}

      {form === 'visit' && (
        <FormModal
          title="حجز موعد"
          onClose={() => setForm(null)}
          onSubmit={(f) => {
            check(f.crew && f.date && f.to > f.from, 'راجع الفريق والوقت')
            const clash = data.jobs.flatMap((x) => (x.ops?.visits || []).map((v) => ({ v, x }))).find(({ v }) => v.crew === f.crew && v.date === f.date && v.from < f.to && f.from < v.to)
            const book = () => edit((job) => {
              job.ops.visits.push({ ...f, id: newId(), by: a.user })
              log(job, a.user, 'حجز ' + f.task + ' · ' + f.date)
            }, 'تم حجز الموعد')
            if (!clash) { book(); return }
            askConfirm('الفريق محجوز مع ' + clash.x.client + ' في نفس الوقت.', { title: 'تداخل في المواعيد', ok: 'احجز برضه', danger: false }).then((yes) => { if (!yes) return; try { book(); setForm(null) } catch (err) { showError(err.message) } })
            return false
          }}
        >
          <Field label="اسم الفريق" name="crew" defaultValue="فريق التركيب ١" required />
          <Field label="اليوم" name="date" type="date" defaultValue={day()} required />
          <Field label="من" name="from" type="time" defaultValue="09:00" required />
          <Field label="إلى" name="to" type="time" defaultValue="11:00" required />
          <Select label="المهمة" name="task" options={['تركيب', 'صيانة']} />
        </FormModal>
      )}

      {form === 'doc' && (
        <FormModal
          title="إضافة مستند"
          onClose={() => setForm(null)}
          onSubmit={(f) => {
            check(f.ref && f.date, 'اكتب رقم المستند والتاريخ')
            edit((job, d) => {
              job.ops.docs.push({ id: newId(), type: f.type, ref: f.ref, date: f.date, value: f.value || 0, due: f.due })
              if (['عربون محصّل', 'تحصيل'].includes(f.type) && f.value > 0)
                d.ledger.push({ id: newId(), job: job.id, type: 'تحصيل', date: f.date, value: f.value, detail: f.type + ' ' + f.ref, by: a.user })
              log(job, a.user, 'تسجيل ' + f.type + ' ' + f.ref)
            }, 'تم تسجيل المستند')
          }}
        >
          <Select label="نوع المستند" name="type" options={DOC_TYPES} />
          <Field label="رقم المستند" name="ref" required />
          <Field label="التاريخ" name="date" type="date" defaultValue={day()} required />
          <NumberField label="المبلغ" name="value" />
          <Field label="استحقاق التحصيل" name="due" type="date" />
        </FormModal>
      )}
    </>
  )
}
