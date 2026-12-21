// أدوات صغيرة بتستخدمها كل الشاشات

export function newId() {
  return globalThis.crypto?.randomUUID?.() || 'mc-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
}

// تاريخ النهارده (أو بعده بعدد أيام) بصيغة YYYY-MM-DD
export function day(offset = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
}

export const nowISO = () => new Date().toISOString()
export const monthOf = (date) => date?.slice(0, 7) || ''

export function money(v) {
  return Number(v || 0).toLocaleString('ar-EG-u-nu-latn', { maximumFractionDigits: 2 })
}

export function dateTime(iso) {
  return iso ? new Date(iso).toLocaleString('ar-EG-u-nu-latn') : ''
}

export const round = (n) => Math.round(Number(n) * 1e6) / 1e6

export function unique(list) {
  return [...new Set(list.map((x) => String(x ?? '').trim()).filter(Boolean))]
}

// للمقارنة والبحث: يشيل المسافات الزيادة ويصغّر الحروف
export function norm(s) {
  return String(s ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('ar')
}

export function matches(text, query) {
  return norm(text).includes(norm(query))
}

// يوقف العملية برسالة واضحة للمستخدم — الحفظ كله بيتلغي
export function check(condition, message) {
  if (!condition) throw new Error(message)
}

export const positive = (v) => Number.isFinite(v) && v > 0
export const notNegative = (v) => Number.isFinite(v) && v >= 0

// الرقم التالي في التسلسل (MC-101، RQ-101 ...)
export function nextCode(list, prefix) {
  const numbers = list.map((x) => Number(String(x.code || '').replace(prefix, ''))).filter(Number.isFinite)
  return prefix + (Math.max(100, ...numbers) + 1)
}

// يقرأ كل خانات الفورم في object واحد (الأرقام بتتحول أرقام)
// مربعات الاختيار اللي اسمها آخره [] بترجع قائمة؛ غيرها بترجع true/false
export function readForm(form) {
  const out = {}
  for (const el of form.elements) {
    if (!el.name || el.disabled) continue
    if (el.type === 'checkbox' && el.name.endsWith('[]')) {
      const key = el.name.slice(0, -2)
      out[key] ??= []
      if (el.checked) out[key].push(el.value)
    } else if (el.type === 'checkbox') out[el.name] = el.checked
    else if (el.type === 'radio') { if (el.checked) out[el.name] = el.value }
    else if (el.type === 'number' || el.type === 'range') out[el.name] = el.value === '' ? NaN : Number(el.value)
    else out[el.name] = el.value.trim()
  }
  return out
}

// تصغير الصورة قبل الحفظ (عشان مساحة المتصفح)
export async function shrinkImage(file, max = 800, type = 'image/webp', quality = 0.78) {
  check(file && /^image\/(jpeg|png|webp)$/.test(file.type), 'اختار صورة JPG أو PNG أو WebP')
  check(file.size <= 5 * 1024 * 1024, 'اختار صورة أقل من 5 ميجابايت')
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL(type, quality)
}

export const isImage = (src) => /^data:image\/(png|jpeg|webp);base64,/.test(src || '')

// تنزيل ملف من المتصفح
export function download(name, content, type = 'application/json') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([content], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}

// جدول بسيط يتفتح في Excel (CSV بترميز يدعم العربي)
export function downloadCsv(name, headers, rows) {
  const cell = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"'
  const text = [headers, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
  download(name, '\ufeff' + text, 'text/csv;charset=utf-8')
}
