// دليل الخامات والمنتجات (شاشات الموديريتور) + نقل الدليل بين نسختين
import { check, newId, norm, round, unique } from './util'
import { SHORT_TYPES, getMat, lotHold, lotQty, matName, receive, rememberChoices } from './inventory'

export const splitList = (value) => unique(String(value ?? '').split(/[,،;؛\n]/).map((x) => x.trim()))
export const directory = (d) => (d.materialDirectory ??= { families: [], makers: [] })

// الخامة = فئة + اسم + وحدة، وتحتها شركات، وتحت كل شركة مواصفاتها
export const groupKey = (m) => [m.family, m.name, m.inv.type].join('|')
export const brandOf = (m) => m.inv.brand || 'غير محدد'

// الفئات والشركات = المتسجل في الدليل + اللي جاي من الخامات نفسها، فأي خامة جديدة تظهر لوحدها
export function familiesOf(d) {
  const list = [...directory(d).families]
  for (const m of d.materials) if (m.inv && m.family && !list.some((f) => norm(f.name) === norm(m.family))) list.push({ name: m.family, type: m.inv.type })
  return list
}
export function makersOf(d, family) {
  const all = [
    ...directory(d).makers.filter((m) => !family || m.families?.includes(family)).map((m) => m.name),
    ...d.materials.filter((m) => m.inv?.brand && (!family || m.family === family)).map((m) => m.inv.brand),
  ]
  return all.filter((x, i) => all.findIndex((y) => norm(y) === norm(x)) === i)
}

// ربط مورد بمواصفات وسعر شرائه (نفس أسعار الموردين اللي في الحسابات). المورد الجديد بيتضاف لوحده
export function linkVendor(d, name, materialIds, price) {
  check(name, 'اكتب اسم المورد')
  check(Number.isFinite(price) && price >= 0, 'راجع سعر الشراء')
  const find = () => (d.vendorBook || []).find((v) => norm(v.name) === norm(name))
  if (!find()) saveVendor(d, null, { name, phone: '', notes: '' })
  const vendor = find().id
  d.offers ??= []
  for (const material of materialIds) {
    const old = d.offers.find((o) => o.material === material && o.vendor === vendor)
    if (old) old.price = price
    else d.offers.push({ id: newId(), material, vendor, price, note: '' })
  }
}

// خامة جديدة من أكتر من شركة: نفس المقاسات والتشطيبات، ولكل شركة مورد وتكلفة وسعر
export function addMaterial(d, f, companies) {
  const names = companies.map((c) => norm(c.brand))
  check(companies.length && names.every(Boolean), 'اكتب اسم الشركة المصنّعة')
  check(new Set(names).size === names.length, 'الشركة مكررة؛ كل شركة تتكتب مرة واحدة')
  let first = null
  let skipped = 0
  for (const c of companies) {
    const r = addVariants(d, { ...f, brand: c.brand.trim(), cost: c.cost, sale: c.sale })
    if (c.vendor?.trim()) linkVendor(d, c.vendor.trim(), r.added.map((m) => m.id), Number(c.cost) || 0)
    first ??= r.added[0]
    skipped += r.skipped
  }
  return { first, skipped }
}

// يربط شركة مصنّعة بفئة (ويضيف الفئة لو جديدة)
export function attachMaker(d, maker, family, type = '') {
  const dir = directory(d)
  if (family && !dir.families.some((f) => norm(f.name) === norm(family))) dir.families.push({ name: family, type })
  if (!maker) return
  let m = dir.makers.find((x) => norm(x.name) === norm(maker))
  if (!m) dir.makers.push((m = { name: maker, families: [] }))
  if (family && !m.families.includes(family)) m.families.push(family)
}

const identity = (m) => JSON.stringify([m.family, m.name, m.inv.type, m.inv.brand, m.inv.finish || 'بدون تشطيب', m.inv.color || 'غير محدد', m.inv.width, m.inv.length, m.inv.thickness || 0, m.inv.specification || ''].map(norm))

// خامة جديدة بكل مقاساتها وتشطيباتها مرة واحدة (العروض × التشطيبات × السُمك)
export function addVariants(d, f) {
  const type = f.type
  const roll = type === 'roll'
  const sheet = type === 'sheet'
  check(f.name && f.family && f.brand, 'أكمل الفئة والاسم والشركة')
  const widths = roll || sheet ? splitList(f.widths).map(Number) : [1]
  const thick = sheet ? splitList(f.thicknesses).map(Number) : [0]
  const finishes = splitList(f.finish || 'بدون تشطيب')
  check(widths.length && widths.every((w) => w > 0) && (!sheet || (thick.length && thick.every((t) => t > 0))) && finishes.length, 'راجع المقاس والتشطيب')
  check(widths.length * finishes.length * thick.length <= 100, 'أضف ١٠٠ مواصفة على الأكثر في المرة الواحدة')
  const length = roll || sheet ? Number(f.length) : 1
  check(length > 0, 'راجع الطول')
  const added = []
  let skipped = 0
  for (const finish of finishes)
    for (const w of widths)
      for (const t of thick) {
        const width = roll ? round(w / 100) : w
        const m = {
          id: newId(), name: f.name, family: f.family, cost: Number(f.cost) || 0, sale: Number(f.sale) || 0,
          w: roll ? width * 100 : sheet ? width : 1, h: roll ? length * 100 : sheet ? length : 1,
          inv: { type, brand: f.brand, color: f.color || '', finish, width, length, thickness: t, specification: f.specification || '', purchase: { qty: roll ? length : 1 } },
        }
        if (d.materials.some((x) => x.inv && identity(x) === identity(m))) { skipped++; continue }
        d.materials.push(m)
        added.push(m)
      }
  check(added.length, 'كل المواصفات دي موجودة بالفعل عند ' + f.brand)
  attachMaker(d, f.brand, f.family, type)
  rememberChoices(d)
  return { added, skipped }
}

// رصيد افتتاحي من شاشة الجرد الافتتاحي
export function openingStock(d, a, m, f) {
  check(f.code && f.location, 'راجع الكود والمكان')
  check(Number.isInteger(f.packages) && f.packages >= 1 && f.packages <= 500, 'عدد الوحدات من 1 إلى 500')
  check(f.content > 0 && f.total >= 0, 'راجع المحتوى والتكلفة')
  receive(d, a, {
    material: m.id, kind: 'افتتاحي', code: f.code, count: f.packages, qty: f.content, total: round(f.total / f.packages),
    location: f.location, width: m.inv.width, length: m.inv.length, shape: 'full', vendor: '', note: 'رصيد افتتاحي',
  })
}

// المنتجات (الخدمات) واختيارات العميل
export function saveProduct(d, id, f, specs, photo) {
  check(f.name && f.category, 'راجع اسم المنتج والقسم')
  check(!d.services.some((s) => s.id !== id && norm(s.name) === norm(f.name)), 'اسم المنتج متكرر')
  const names = new Set()
  for (const s of specs) {
    check(s.name && s.values.length && !names.has(norm(s.name)), 'اكتب اسمًا مختلفًا واختيارات لكل مواصفة')
    names.add(norm(s.name))
  }
  let svc = d.services.find((s) => s.id === id)
  if (!svc) d.services.push((svc = { id: newId() }))
  Object.assign(svc, { name: f.name, category: f.category, cost: Number(f.cost) || 0, sale: Number(f.sale) || 0, photo, specs, mats: f.mats || [] })
  return svc
}

// منتج البند. لو اسم جديد بيتضاف لدليل المنتجات لوحده، والحسابات تحط سعره بعدين
export function productOf(d, item) {
  const found = d.services.find((s) => s.id === item.svc) || d.services.find((s) => norm(s.name) === norm(item.name))
  if (found) return found
  const svc = { id: newId(), name: item.name.trim(), category: 'عام', cost: 0, sale: 0, photo: '', specs: [], mats: [] }
  d.services.push(svc)
  return svc
}

export function saveVendor(d, id, f) {
  check(f.name, 'اكتب اسم المورد')
  d.vendorBook ??= []
  check(!d.vendorBook.some((v) => v.id !== id && norm(v.name) === norm(f.name)), 'المورد موجود بالفعل')
  const v = d.vendorBook.find((x) => x.id === id)
  if (v) Object.assign(v, { name: f.name, phone: f.phone, notes: f.notes })
  else d.vendorBook.push({ id: newId(), name: f.name, phone: f.phone, notes: f.notes })
}

// ---------- نقل الدليل (ملف mercado-catalog-1) ----------
export function exportCatalog(d, f) {
  const mats = d.materials.filter((m) => m.inv)
  const prices = (x) => (f.prices ? { cost: x.cost || 0, sale: x.sale || 0 } : {})
  const products = d.services.filter((s) => f.products.includes(s.id))
  const selected = mats.filter((m) => f.materials.includes(m.id) || products.some((s) => (s.mats || []).includes(m.id)))
  const index = (ids) => selected.flatMap((m, i) => ((ids || []).includes(m.id) ? [i] : []))
  const out = {
    format: 'mercado-catalog-1', prices: !!f.prices,
    materials: selected.map((m) => {
      const { type, brand, color, finish, width, length, thickness, specification, purchase, photo } = m.inv
      return { name: m.name, family: m.family, inv: { type, brand, color, finish, width, length, thickness, specification, purchase, photo }, ...prices(m) }
    }),
    products: products.map((s) => ({ name: s.name, category: s.category, photo: s.photo, specs: s.specs || [], mats: index(s.mats), ...prices(s) })),
    families: f.directory ? directory(d).families : [],
    makers: f.directory ? directory(d).makers.map((b) => ({ name: b.name, families: b.families })) : [],
    vendors: f.vendors ? (d.vendorBook || []).map(({ name, phone, notes }) => ({ name, phone, notes })) : [],
    lots: [],
  }
  if (f.stock)
    for (const l of d.inventory.lots) {
      const i = selected.findIndex((m) => m.id === l.material)
      if (i < 0 || l.job || lotHold(d, l) > 0 || lotQty(d, l) <= 0) continue
      out.lots.push({ index: i, code: l.code, qty: lotQty(d, l), width: l.width, length: l.length, location: l.location, shape: l.shape, ...(f.prices ? { rate: l.rate } : {}) })
    }
  return out
}

const safePic = (x) => (typeof x === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(x) ? x : '')

// يراجع الملف قبل الاستيراد: الجديد والمطابق والمتعارض
export function importPlan(d, p) {
  const valid = (x) => check(x, 'راجع صيغة ملف النقل والبيانات الموجودة فيه.')
  valid(p?.format === 'mercado-catalog-1' && typeof p.prices === 'boolean')
  for (const k of ['materials', 'products', 'families', 'makers', 'vendors', 'lots']) valid(Array.isArray(p[k]) && p[k].length <= 10000)
  const str = (x) => { valid(typeof x === 'string' && x.trim() && x.length < 1000); return x.trim() }
  const optional = (x) => (x ? str(x) : '')
  const num = (x, min = 0) => { valid(Number.isFinite(x) && x >= min); return x }
  const prices = (x) => (p.prices ? { cost: num(x.cost), sale: num(x.sale) } : { cost: 0, sale: 0 })
  const counts = { materials: 0, products: 0, families: 0, makers: 0, vendors: 0, lots: 0, blocked: 0 }
  const lines = []
  const seen = new Set()
  const materials = p.materials.map((x) => {
    const c = x.inv
    valid(c && Object.hasOwn(SHORT_TYPES, c.type))
    const roll = c.type === 'roll', sheet = c.type === 'sheet'
    const width = roll || sheet ? num(c.width, 0.000001) : 1
    const length = roll || sheet ? num(c.length, 0.000001) : 1
    const m = {
      id: newId(), name: str(x.name), family: str(x.family), w: roll ? width * 100 : width, h: roll ? length * 100 : length, ...prices(x),
      inv: { type: c.type, brand: str(c.brand), color: optional(c.color), finish: optional(c.finish), width, length, thickness: num(c.thickness ?? 0), specification: optional(c.specification), photo: safePic(c.photo), purchase: { label: optional(c.purchase?.label) || SHORT_TYPES[c.type], qty: num(c.purchase?.qty ?? 1, 0.000001) } },
    }
    const key = identity(m)
    valid(!seen.has(key))
    seen.add(key)
    const found = d.materials.find((y) => y.inv && identity(y) === key)
    if (!found) counts.materials++
    lines.push((found ? 'مطابق · ' : 'جديد · ') + matName(m) + (p.prices && found ? ' · بيع ' + found.sale + ' ← ' + m.sale + ' · تكلفة ' + found.cost + ' ← ' + m.cost : ''))
    return { found, m, id: found?.id || m.id }
  })
  const products = p.products.map((x) => {
    valid(Array.isArray(x.specs) && Array.isArray(x.mats))
    const specs = x.specs.map((o) => { valid(Array.isArray(o.values) && o.values.length && typeof o.required === 'boolean'); return { name: str(o.name), required: o.required, values: unique(o.values.map(str)) } })
    const name = str(x.name)
    const found = d.services.find((y) => norm(y.name) === norm(name))
    valid(!seen.has('svc' + norm(name)))
    seen.add('svc' + norm(name))
    if (!found) counts.products++
    lines.push((found ? 'منتج مطابق · ' : 'منتج جديد · ') + name)
    const mats = x.mats.map((i) => { valid(Number.isInteger(i) && materials[i]); return materials[i].id })
    return { found, name, config: { category: optional(x.category), photo: safePic(x.photo), specs, mats }, rates: prices(x) }
  })
  const dir = directory(d)
  const additions = (rows, existing, k) => rows.filter((x) => {
    const key = k + norm(str(x.name))
    if (seen.has(key) || existing.some((v) => norm(v.name) === norm(x.name))) return false
    seen.add(key); counts[k]++; lines.push('إضافة · ' + x.name); return true
  })
  const families = additions(p.families, dir.families, 'families').map((x) => ({ name: x.name, type: Object.hasOwn(SHORT_TYPES, x.type) ? x.type : '' }))
  const vendors = additions(p.vendors, d.vendorBook || [], 'vendors').map((v) => ({ id: newId(), name: v.name, phone: optional(v.phone), notes: optional(v.notes) }))
  const makers = p.makers.map((x) => { valid(Array.isArray(x.families)); return { name: str(x.name), families: x.families.map(str) } })
  additions(makers, dir.makers, 'makers')
  const codes = new Set(d.inventory.lots.map((l) => norm(l.code)))
  const lots = []
  for (const x of p.lots) {
    valid(Number.isInteger(x.index) && materials[x.index])
    const { m, id } = materials[x.index]
    const code = str(x.code), qty = num(x.qty, 0.000001)
    if (codes.has(norm(code)) || d.inventory.lots.some((l) => l.material === id)) { counts.blocked++; lines.push('تخطي · ' + code); continue }
    if (m.inv.type === 'sheet') valid(qty === 1)
    if (m.inv.type === 'count') valid(Number.isInteger(qty))
    const rate = p.prices ? num(x.rate) : (getMat(d, id)?.cost || 0) / (m.inv.type === 'roll' ? m.inv.length : 1)
    lots.push({ id: newId(), code, material: id, initial: qty, location: optional(x.location) || 'المخزن', width: num(x.width ?? 1, 0.00001), length: num(x.length ?? 1, 0.00001), shape: x.shape === 'remnant' ? 'remnant' : 'full', rate, job: '' })
    lines.push('رصيد · ' + code + ' · ' + qty); counts.lots++; codes.add(norm(code))
  }
  return {
    counts, lines, existingProducts: products.length - counts.products, prices: p.prices,
    commit(target, checked, by) {
      const tdir = directory(target)
      tdir.families.push(...families)
      target.vendorBook ??= []
      target.vendorBook.push(...vendors)
      for (const maker of makers) for (const family of maker.families) attachMaker(target, maker.name, family)
      for (const { found, m } of materials) {
        const existing = found && target.materials.find((x) => x.id === found.id)
        if (!existing) { target.materials.push(m); attachMaker(target, m.inv.brand, m.family, m.inv.type) }
        else if (p.prices && checked.replacePrices) Object.assign(existing, { cost: m.cost, sale: m.sale })
      }
      for (const { found, name, config, rates } of products) {
        const existing = found && target.services.find((x) => x.id === found.id)
        if (!existing) target.services.push({ id: newId(), name, ...config, ...rates })
        else {
          if (checked.replaceProducts) Object.assign(existing, config)
          if (p.prices && checked.replacePrices) Object.assign(existing, rates)
        }
      }
      if (checked.postStock)
        for (const lot of lots) {
          target.inventory.lots.push(lot)
          target.inventory.moves.push({ id: newId(), lot: lot.id, material: lot.material, kind: 'افتتاحي', delta: lot.initial, at: new Date().toISOString(), by, value: lot.initial * lot.rate, note: 'نقل من ملف دليل' })
        }
      rememberChoices(target)
    },
  }
}
