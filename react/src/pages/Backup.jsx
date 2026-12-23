// النسخ الاحتياطي: تصدير واستيراد كل البيانات (النظام الرئيسي والمعرض)
import { useApp } from '../data/AppContext'
import { Card } from '../components/ui'
import { boardStore, showroomStore } from '../data/stores'
import { sampleBoard } from '../data/boardSeed'
import { emptyMain, emptyShowroom, sampleMain, sampleShowroom } from '../data/seed'
import { day, download } from '../logic/util'
import { askConfirm } from '../components/ErrorAlert'

async function readJson(file) {
  const data = JSON.parse(await file.text())
  if (!data || ![1, 2].includes(data.version)) throw new Error('صيغة النسخة غير صحيحة')
  return data
}

export default function Backup() {
  const { data, store, notify } = useApp()

  async function restore(e, target, check) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    try {
      const next = await readJson(file)
      check(next)
      if (!(await askConfirm('استيراد النسخة هيستبدل البيانات الحالية بالكامل.', { title: 'استيراد النسخة؟', ok: 'استبدل البيانات' }))) return
      target.replace(next)
      notify('تم استيراد النسخة')
    } catch (err) {
      notify(err.message || 'تعذر قراءة الملف', 'bad')
    }
  }

  async function reset(target, empty, label) {
    if (!(await askConfirm('هيتم مسح كل بيانات ' + label + ' والبدء من جديد. صدّرت نسخة احتياطية الأول؟', { title: 'مسح كل البيانات؟', ok: 'امسح' }))) return
    if (window.prompt('اكتب كلمة: مسح') !== 'مسح') return
    target.replace(empty())
    notify('تم مسح البيانات')
  }

  return (
    <>
      <Card title="احتفظ بنسخة من شغلك">
        <p>البيانات محفوظة في المتصفح ده، ومش بتتزامن مع موبايل أو جهاز تاني. مسح بيانات المتصفح ممكن يمسح الشغل. استخدم التصدير قبل نقل الجهاز.</p>
        <p className="hint">آخر رقم أمر: {data.jobs[0]?.code || '—'} · عدد الأوامر: {data.jobs.length} · عدد الطلبات: {data.requests.length}</p>
        <div className="actions">
          <button className="primary" onClick={() => download('Mercado-backup-' + day() + '.json', JSON.stringify(data))}>تصدير نسخة JSON</button>
          <label className="btn">استيراد نسخة احتياطية<input type="file" hidden accept=".json,application/json" onChange={(e) => restore(e, store, (d) => { if (!Array.isArray(d.jobs)) throw new Error('الملف ده مش نسخة النظام الرئيسي') })} /></label>
        </div>
      </Card>
      <Card title="بيانات المعرض">
        <p>المعرض ليه بيانات ومخزن منفصلين؛ ليه نسخة احتياطية لوحده.</p>
        <div className="actions">
          <button onClick={() => download('Mercado-showroom-' + day() + '.json', JSON.stringify(showroomStore.get()))}>تصدير نسخة المعرض</button>
          <label className="btn">استيراد نسخة المعرض<input type="file" hidden accept=".json,application/json" onChange={(e) => restore(e, showroomStore, (d) => { if (!d.items) throw new Error('الملف ده مش نسخة المعرض') })} /></label>
        </div>
      </Card>
      <Card title="بيانات لوحة متابعة الشغل">
        <p>اللوحة لسه منفصلة عن أوامر النظام، فليها نسخة لوحدها.</p>
        <div className="actions">
          <button onClick={() => download('Mercado-board-' + day() + '.json', JSON.stringify(boardStore.get()))}>تصدير نسخة اللوحة</button>
          <label className="btn">استيراد نسخة اللوحة<input type="file" hidden accept=".json,application/json" onChange={(e) => restore(e, boardStore, (d) => { if (!Array.isArray(d.jobs)) throw new Error('الملف ده مش نسخة اللوحة') })} /></label>
          <button className="danger" onClick={() => reset(boardStore, () => ({ ...sampleBoard(), jobs: [], ledger: [] }), 'لوحة متابعة الشغل')}>مسح أوامر اللوحة</button>
          <button onClick={() => reset(boardStore, sampleBoard, 'لوحة متابعة الشغل')}>تحميل بيانات تجريبية للوحة</button>
        </div>
      </Card>
      <Card title="البدء من جديد">
        <p className="hint">النظام بيبدأ ببيانات تجريبية عشان تجرّب. لما تبدأ الشغل الحقيقي امسحها من هنا.</p>
        <div className="actions">
          <button className="danger" onClick={() => reset(store, emptyMain, 'النظام الرئيسي')}>مسح بيانات النظام الرئيسي</button>
          <button className="danger" onClick={() => reset(showroomStore, emptyShowroom, 'المعرض')}>مسح بيانات المعرض</button>
        </div>
        <p className="hint">عايز ترجع للبيانات التجريبية؟ ده بيمسح الموجود ويحط بدله أمثلة في كل الصفحات.</p>
        <div className="actions">
          <button onClick={() => { reset(store, sampleMain, 'النظام الرئيسي'); }}>تحميل بيانات تجريبية للنظام الرئيسي</button>
          <button onClick={() => reset(showroomStore, sampleShowroom, 'المعرض')}>تحميل بيانات تجريبية للمعرض</button>
        </div>
      </Card>
    </>
  )
}
