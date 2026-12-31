// ملفات الشات (صور وتسجيلات وتصميمات) بحجمها الأصلي. بتتحفظ في IndexedDB لأن localStorage مساحته صغيرة
// لما نعمل Laravel: نغيّر الدوال دي بس عشان ترفع وتجيب من السيرفر.
import { newId } from '../logic/util'

export const OLD_COPY = 'before-fresh' // البيانات اللي كانت قبل ما السيستم يبدأ فاضي
const MAX = 50 * 1024 * 1024
let opening = null
const open = () => (opening ??= new Promise((resolve, reject) => {
  const r = indexedDB.open('mercado-files', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('files')
  r.onsuccess = () => resolve(r.result)
  r.onerror = () => { opening = null; reject(new Error('المتصفح مش سامح بحفظ الملفات')) }
}))

async function run(mode, work) {
  const db = await open()
  return new Promise((resolve, reject) => {
    const t = db.transaction('files', mode)
    const request = work(t.objectStore('files'))
    t.oncomplete = () => resolve(request?.result)
    t.onabort = t.onerror = () => reject(new Error('تعذر حفظ الملف. المساحة ممكن تكون امتلأت.'))
  })
}

export const getFile = (id) => run('readonly', (s) => s.get(id))
export const putFile = (id, blob) => run('readwrite', (s) => s.put(blob, id))
export const removeFiles = (ids) => run('readwrite', (s) => { ids.forEach((id) => s.delete(id)) })

// بيحفظ الملفات ويرجّع بياناتها اللي بتتكتب في الرسالة
export async function saveFiles(files) {
  const big = files.find((f) => f.size > MAX)
  if (big) throw new Error('الملف «' + big.name + '» أكبر من 50 ميجابايت')
  const saved = files.map((f) => ({ id: newId(), name: f.name, type: f.type, size: f.size }))
  await run('readwrite', (s) => { files.forEach((f, k) => s.put(f, saved[k].id)) })
  return saved
}

// يمسح أي ملف مفيش رسالة بتشاور عليه (بعد استيراد نسخة أو مسح البيانات)
export async function pruneFiles(keep) {
  const ids = await run('readonly', (s) => s.getAllKeys())
  if (ids.includes(OLD_COPY)) return // ملفات النسخة القديمة لسه محتاجينها
  await removeFiles(ids.filter((id) => !keep.has(id)))
}
