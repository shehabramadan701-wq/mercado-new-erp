// النسخ الاحتياطي: تصدير واستيراد كل البيانات (النظام الرئيسي والمعرض)
import { useEffect, useState } from 'react'
import { useApp } from '../data/AppContext'
import { Card } from '../components/ui'
import { companiesData, forgetOldBoard, showroomStore } from '../data/stores'
import { upgradeBoard } from '../data/boardSeed'
import { mergeBoard } from '../logic/mergeBoard'
import { clearedMain, emptyShowroom, sampleShowroom } from '../data/seed'
import { chatFiles } from '../logic/chat'
import { OLD_COPY, getFile, pruneFiles, putFile } from '../data/files'
import { day, download } from '../logic/util'
import { askConfirm } from '../components/ErrorAlert'

async function readJson(file) {
  const { chatFiles: files, ...data } = JSON.parse(await file.text())
  if (!data || ![1, 2].includes(data.version)) throw new Error('صيغة النسخة غير صحيحة')
  return [data, files || {}]
}

// ملفات الشات متخزنة لوحدها، فبتتضاف جوّه ملف النسخة
const asText = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader()
  r.onload = () => resolve(r.result)
  r.onerror = reject
  r.readAsDataURL(blob)
})
async function mainBackup(data) {
  const parts = [JSON.stringify(data).slice(0, -1), ',"chatFiles":{']
  let first = true
  for (const id of new Set(chatFiles(data).map((f) => f.id))) {
    const blob = await getFile(id)
    if (!blob) continue
    parts.push((first ? '' : ',') + JSON.stringify(id) + ':' + JSON.stringify(await asText(blob)))
    first = false
  }
  return new Blob([...parts, '}}'], { type: 'application/json' })
}
const dropUnused = (data) => pruneFiles(new Set(chatFiles(data).map((f) => f.id)))

export default function Backup() {
  const { data, store, notify } = useApp()
  const [old, setOld] = useState(null)
  useEffect(() => { getFile(OLD_COPY).then((x) => setOld(x || null), () => {}) }, [])

  async function downloadOld() {
    try {
      const x = JSON.parse(await old.text())
      download('Mercado-old-' + day() + '.json', await mainBackup(x.main))
      download('Mercado-showroom-old-' + day() + '.json', JSON.stringify(x.showroom))
    } catch (err) { notify(err.message, 'bad') }
  }

  async function restore(e, target, check) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    try {
      const [next, files] = await readJson(file)
      check(next)
      // نسخة قديمة من لوحة المتابعة أيام ما كانت منفصلة: أوامرها بتتضاف ومفيش حاجة بتتمسح
      if (next.board) {
        if (!(await askConfirm('دي نسخة لوحة المتابعة القديمة. أوامرها هتتضاف على أوامر النظام، ومفيش حاجة هتتمسح.', { title: 'إضافة أوامر اللوحة؟', ok: 'ضيف الأوامر', danger: false }))) return
        let count = 0
        target.update((d) => { count = mergeBoard(d, upgradeBoard(next)) })
        return notify(count ? 'تمت إضافة ' + count + ' أمر شغل' : 'كل أوامر النسخة دي موجودة بالفعل')
      }
      if (!(await askConfirm('استيراد النسخة هيستبدل البيانات الحالية بالكامل.', { title: 'استيراد النسخة؟', ok: 'استبدل البيانات' }))) return
      for (const [id, url] of Object.entries(files)) await putFile(id, await (await fetch(url)).blob())
      target.replace(next)
      if (target === store) await dropUnused(store.get())
      notify('تم استيراد النسخة')
    } catch (err) {
      notify(err.message || 'تعذر قراءة الملف', 'bad')
    }
  }

  async function reset(target, empty, label, done = 'تم مسح البيانات') {
    if (!(await askConfirm('هيتم مسح كل بيانات ' + label + ' والبدء من جديد. صدّرت نسخة احتياطية الأول؟', { title: 'مسح كل البيانات؟', ok: 'امسح' }))) return
    if (window.prompt('اكتب كلمة: مسح') !== 'مسح') return
    try {
      const next = await empty(target.get())
      if (target === store) forgetOldBoard()
      target.replace(next)
    } catch (err) { return notify(err.message, 'bad') }
    if (target === store) await dropUnused(store.get()).catch(() => {})
    notify(done)
  }

  return (
    <>
      <Card title="احتفظ بنسخة من شغلك">
        <p>البيانات محفوظة في المتصفح ده، ومش بتتزامن مع موبايل أو جهاز تاني. مسح بيانات المتصفح ممكن يمسح الشغل. استخدم التصدير قبل نقل الجهاز.</p>
        <p className="hint">آخر رقم أمر: {data.jobs[0]?.code || '—'} · عدد الأوامر: {data.jobs.length} · عدد الطلبات: {data.requests.length}</p>
        <div className="actions">
          <button className="primary" onClick={() => mainBackup(data).then((x) => download('Mercado-backup-' + day() + '.json', x), (err) => notify(err.message, 'bad'))}>تصدير نسخة JSON</button>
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
      <Card title="البدء من جديد">
        <p className="hint">المسح بيشيل كل الشغل والحسابات والمخزن، ويسيب المستخدمين وصلاحياتهم.</p>
        <div className="actions">
          <button className="danger" onClick={() => reset(store, clearedMain, 'النظام الرئيسي')}>مسح بيانات النظام الرئيسي</button>
          <button className="danger" onClick={() => reset(showroomStore, emptyShowroom, 'المعرض')}>مسح بيانات المعرض</button>
        </div>
        {old && <>
          <p className="hint">البيانات اللي كانت قبل ما السيستم يبدأ فاضي لسه محفوظة على الجهاز ده.</p>
          <div className="actions"><button onClick={downloadOld}>تنزيل البيانات القديمة</button></div>
        </>}
        <p className="hint">عايز ترجع للبيانات التجريبية؟ ده بيمسح الموجود ويحط بدله أمثلة في كل الصفحات.</p>
        <div className="actions">
          <button onClick={() => reset(store, companiesData, 'النظام الرئيسي', 'بيانات الشركات نزلت')}>تحميل بيانات الـ10 شركات</button>
          <button onClick={() => reset(showroomStore, sampleShowroom, 'المعرض')}>تحميل بيانات تجريبية للمعرض</button>
        </div>
      </Card>
    </>
  )
}
