// ضم أوامر لوحة المتابعة القديمة (كانت في بيانات لوحدها) لبيانات النظام الأساسي
// كل أمر بييجي معاه عميله وفلوسه واحتياجاته واستهلاكه من المخزن وحالات إعادة التنفيذ
import { log } from './jobs'
import { balances, getLot } from './inventory'
import { newId, nextCode, norm, round } from './util'

const codeNumber = (j) => Number(String(j.code).replace('MC-', '')) || 0
// مثال تجريبي محدش لمسه: كل سجله مكتوب بساعة ثابتة
const untouchedSample = (j) => /^board-\d+$/.test(j.id) && (j.history || []).every((h) => h.at.endsWith('T10:00:00Z'))

// d: بيانات النظام (بتتعدل)، b: بيانات اللوحة. بترجّع عدد الأوامر اللي اتضمت
// samples = false: النظام بدأ شغل حقيقي، فالأمثلة اللي محدش لمسها مش بتدخل على حساباته
export function mergeBoard(d, b, samples = true) {
  d.boardMerged = true
  const moved = structuredClone((b.jobs || []).filter((j) => !d.jobs.some((x) => x.id === j.id) && (samples || !untouchedSample(j))))
  const ids = new Set(moved.map((j) => j.id))
  const mine = (list) => structuredClone((list || []).filter((x) => ids.has(x.job)))
  const addNew = (list, rows) => list.push(...rows.filter((r) => !list.some((x) => x.id === r.id)))

  for (const j of moved) {
    if (d.jobs.some((x) => x.code === j.code)) j.code = nextCode([...d.jobs, ...moved], 'MC-')
    moveContact(d, b, j)
  }
  d.jobs.unshift(...moved.sort((x, y) => codeNumber(y) - codeNumber(x)))

  addNew(d.ledger, mine(b.ledger))
  const books = d.companyBooks
  addNew((books.incidents ??= []), mine(b.companyBooks?.incidents))
  addNew((books.expenses ??= []), mine(b.companyBooks?.expenses))
  const needs = mine(b.inventory?.needs)
  addNew(d.inventory.needs, needs)
  for (const n of needs) {
    const m = !d.materials.some((x) => x.id === n.material) && b.materials?.find((x) => x.id === n.material)
    if (m) d.materials.push(structuredClone(m))
  }
  moveStock(d, b, ids)
  return moved.length
}

// العميل ومسؤول التواصل: بالاسم، عشان نفس الشخص ميتكررش
function moveContact(d, b, j) {
  const from = b.contacts?.find((c) => c.name === j.client)
  if (!from) return
  let to = d.contacts.find((c) => norm(c.name) === norm(from.name))
  if (!to) d.contacts.push((to = structuredClone(from)))
  else {
    to.phone ||= from.phone
    to.address ||= from.address
  }
  to.people ??= to.person ? [{ id: newId(), name: to.person }] : []
  const known = (id) => {
    const person = from.people?.find((p) => p.id === id)
    if (!person) return id
    let same = to.people.find((p) => norm(p.name) === norm(person.name))
    if (!same) to.people.push((same = { ...person, id: to.people.some((p) => p.id === id) ? newId() : id }))
    return same.id
  }
  j.contactId = known(j.contactId)
  for (const doc of j.ops?.docs || []) if (doc.contactId) doc.contactId = known(doc.contactId)
}

// اللوحة كان عندها نسخة من المخزن: الاستهلاك بيتخصم من نفس الرول، ولو رصيده مش مكفّي من رول تاني لنفس الخامة
function moveStock(d, b, ids) {
  const bal = balances(d)
  const moves = b.inventory?.moves || []
  const lots = b.inventory?.lots || []
  const add = (t) => {
    d.inventory.moves.push(t)
    bal.set(t.lot, round((bal.get(t.lot) || 0) + Number(t.delta)))
  }
  const enough = (l, t) => !!l && (bal.get(l.id) || 0) >= -t.delta && (!l.job || l.job === t.job)
  for (const t of moves) {
    if (!ids.has(t.job) || d.inventory.moves.some((x) => x.id === t.id)) continue
    const same = getLot(d, t.lot)
    const lot = enough(same, t) ? same : t.delta < 0 && d.inventory.lots.find((l) => l.material === t.material && enough(l, t))
    if (!lot) {
      if (t.delta < 0) log(d.jobs.find((j) => j.id === t.job), t.by, 'استهلاك ' + -t.delta + ' متخصمش من المخزن: الرصيد الحالي مش مكفّي')
      continue
    }
    add({ ...t, lot: lot.id })
    if (!t.returnedArea) continue
    // بواقي القص اللي رجعت من نفس اللوح
    for (const piece of lots.filter((l) => l.parent === t.lot && !getLot(d, l.id))) {
      d.inventory.lots.push({ ...piece, parent: lot.id })
      moves.filter((x) => x.lot === piece.id && !x.job).forEach((x) => add({ ...x }))
    }
  }
  for (const l of lots) {
    const lot = ids.has(l.job) && getLot(d, l.id)
    if (lot && !lot.job) Object.assign(lot, { job: l.job, location: l.location })
  }
}
