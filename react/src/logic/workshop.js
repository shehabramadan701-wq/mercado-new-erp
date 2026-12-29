// متابعة الورشة على أمر الشغل: النواقص، تسليم الوردية، إعادة التنفيذ، شنطة التركيب، الصور، ودفعات التسليم
import { APPROVAL, DONE, MAKE, OFFICE, STAGES, coordinator, lineStage, log, mustTake, stageName, stepsOf, worksIn } from './jobs'
import { MANAGER } from './access'
import { check, day, newId } from './util'
import { claimBrief } from './chat'

export const WORK_ACTIONS = {
  block: 'ناقصني إيه؟', shift: 'تسليم وردية', redo: 'إعادة تنفيذ كمية', pack: 'شنطة التركيب',
  time: 'ميعاد الجاهزية', photo: 'صورة الموقع والمقاسات', deliver: 'تسليم دفعة',
}
export const SHORTAGE = 'ناقص'
export const emptyFloor = () => ({ events: [], marks: [], bag: [], ready: '' })
export const floorOf = (j) => j.floorDesk || emptyFloor()

export function addWork(j, by, kind, f) {
  const floor = (j.floorDesk ??= emptyFloor())
  const item = j.items.find((i) => i.lineId === f.line)
  if (['block', 'shift', 'redo', 'deliver'].includes(kind)) check(item, 'اختار البند')
  if (['redo', 'deliver'].includes(kind)) check(Number.isInteger(f.qty) && f.qty > 0, 'راجع عدد القطع')
  if (kind === 'redo') check(f.qty <= item.qty, 'عدد القطع أكبر من كمية البند')
  if (kind === 'photo') { check(f.pic, 'اختار الصورة واستنى لما تظهر'); floor.marks.push({ x: f.x, y: f.y, pic: f.pic, note: f.note }) }
  if (kind === 'pack') floor.bag.push({ name: f.note, checked: false })
  if (kind === 'time') { check(f.ready, 'حدد الميعاد'); floor.ready = f.ready }
  if (kind === 'deliver') {
    check((item.delivered || 0) + f.qty <= item.qty, 'الكمية أكبر من المتبقي (' + (item.qty - (item.delivered || 0)) + ')')
    item.delivered = (item.delivered || 0) + f.qty
    item.stage = lineStage(j, item, item.delivered)
  }
  const type = kind === 'block' ? SHORTAGE : WORK_ACTIONS[kind]
  const note = [f.qty && f.qty + ' قطعة', kind === 'time' && f.ready.replace('T', ' '), f.note, f.person && 'إلى ' + f.person].filter(Boolean).join(' · ')
  floor.events.push({ id: newId(), type, line: f.line || '', qty: f.qty, person: f.person || '', receiver: kind === 'deliver' ? f.note : '', note, when: day(), by })
  log(j, by, type + ' · ' + note)
}

export function finishWork(j, by, id) {
  const e = j.floorDesk?.events.find((x) => x.id === id)
  check(e, 'المتابعة مش موجودة')
  e.done = true
  log(j, by, 'استكمال · ' + e.note)
}

// ---------- الشغل واقف عند مين ----------
// الموظف بيسلّم شغله، فبيرجع للأكاونت مانجر، وهو أو المدير بس اللي يحددوا رايح لمين بعد كده.
const at = (stage) => STAGES.indexOf(stage)
export const goesBack = (j, to) => at(to) < at(j.stage)
export const needsClientOk = (j, to) => j.stage === APPROVAL && !goesBack(j, to) && j.ops?.designStatus !== 'اعتمد العميل التصميم'
const DESIGN_STATUS = { 'تصميم': 'قيد التصميم', 'موافقة العميل': 'بانتظار موافقة العميل', 'إنتاج': 'استلمت المطبعة', 'تركيب': 'استلمت المطبعة' }

// المرحلة المقترحة بعد الحالية: أول واحدة لسه ما خلصتش
export function nextStage(j) {
  const steps = stepsOf(j)
  return STAGES.slice(at(j.stage) + 1).find((s) => s === DONE || !steps[s]) || DONE
}

// مين هيستلم المرحلة: اللي كان ماسكها قبل كده لو لسه في القسم، أو المسؤول الحالي لو من نفس القسم، أو أقل واحد في القسم عليه شغل، ولو القسم فاضي المدير يوزّعها
export function receiverFor(d, j, stage, place) {
  if (OFFICE.includes(stage)) return coordinator(d)
  const team = d.staff.filter((p) => !p.system && worksIn(p, stage, place))
  const before = j.holders?.[stage]
  if (team.some((p) => p.name === before)) return before
  if (team.some((p) => p.name === j.owner)) return j.owner
  const load = (p) => d.jobs.filter((x) => x.owner === p.name && x.stage !== DONE).length
  return team.sort((x, y) => load(x) - load(y))[0]?.name || MANAGER
}

// اللي بيستلم بيتسجل اسمه في السجل، وبيختفي الشغل من عند باقي القسم
export function takeWork(j, a) {
  check(a.canTake(j), 'الشغل ده حد تاني استلمه')
  delete j.waiting
  j.owner = a.user
  j.holders = { ...j.holders, [j.stage]: a.user }
  j.since = day()
  for (const i of j.items) if (i.stage !== DONE) i.owner = a.user
  if (j.stage === 'تصميم') claimBrief(j, a.user)
  log(j, a.user, 'استلم الشغل · ' + stageName(j))
}

// اسم اللي عنده الشغل، أو إنه لسه مستني حد يستلمه
export const holderOf = (j, name = j.owner) => (j.stage === DONE || !j.waiting ? name : j.waiting === 'route' ? name + ' · لتوجيه الشغل' : j.waiting === 'dept' ? 'مستني حد يستلم' + (j.place && j.stage === MAKE ? ' في ' + j.place : ' من القسم') : name + ' · لسه ما استلمش')

// الموظف خلّص شغله: خطوته بتبقى خضرا والشغل بيرجع للأكاونت مانجر يوجّهه. حتى التركيب: هي اللي بتسلّم للعميل وتقفل
export function deliverWork(d, j, a, { note }) {
  check(a.canDeliver(j), 'الشغل مش واقف عندك دلوقتي')
  j.steps = { ...stepsOf(j), [j.stage]: { by: a.user, at: day() } }
  const person = coordinator(d)
  Object.assign(j, { holders: { ...j.holders, [j.stage]: a.user }, owner: person, waiting: 'route', since: day() })
  for (const i of j.items) if (i.stage !== DONE) { i.owner = person; delete i.pending }
  log(j, a.user, ['خلّص ' + stageName(j) + ' والشغل رجع إلى ' + person + ' يوجّهه', note].filter(Boolean).join(' · '))
}

// الشغل بيقف عند الأكاونت مانجر لحد ما السعر أو المعاينة ترجع، من غير ما الخطوة تتحسب إنها خلصت
export function holdWork(d, j) {
  if (OFFICE.includes(j.stage)) return
  const person = coordinator(d)
  if (!j.waiting) j.holders = { ...j.holders, [j.stage]: j.owner }
  Object.assign(j, { owner: person, waiting: 'route', since: day() })
  for (const i of j.items) if (i.stage !== DONE) { i.owner = person; delete i.pending }
}

// العميل طلب تعديل: الشغل بيرجع لنفس المصمم، ولو مش موجود لأي حد في التصميم
export function sendBack(d, j, a, note) {
  check(a.can('route') && j.stage === APPROVAL, 'تحويل الشغل للأكاونت مانجر أو المدير بس')
  check(note, 'اكتب التعديل المطلوب')
  const to = 'تصميم'
  const person = receiverFor(d, j, to)
  j.steps = { ...stepsOf(j) }
  delete j.steps[to]
  place(j, a.user, { to, person, waiting: mustTake(d, to, person) && (person === j.holders?.[to] ? 'person' : 'dept'), text: 'العميل طلب تعديل، ورجع الشغل إلى تصميم · ' + person, note })
}

// الأكاونت مانجر أو المدير بيحوّل الشغل لأي حد وأي مرحلة، وممكن يعدّي مراحل. لو رجع لمرحلة كانت خلصت بتطفي هي بس، واللي بعدها يفضل منوّر
// ANYONE: أي حد في قسم المرحلة، وأول واحد يستلمه بيبقى بتاعه
export const ANYONE = '*'
export function transferWork(d, j, a, { to, person, note, clientOk, receiver, proof, place: spot, machines }) {
  check(a.can('route'), 'تحويل الشغل للأكاونت مانجر أو المدير بس')
  check(STAGES.includes(to) && to !== 'جديد', 'اختار الشغل رايح فين')
  const from = j.stage
  const back = goesBack(j, to)
  const routing = j.waiting === 'route'
  if (OFFICE.includes(to)) person = coordinator(d)
  const pool = person === ANYONE
  if (pool) {
    check(d.staff.some((p) => worksIn(p, to, spot)), 'مفيش موظفين في القسم ده. اختار موظف بالاسم')
    person = receiverFor(d, j, to, spot)
  }
  const moved = to === MAKE && !!spot && spot !== j.place // من المطبعة للورشة أو العكس
  if (to === from && !routing && !moved) check(to !== DONE && (pool ? j.waiting !== 'dept' : j.waiting === 'dept' || person !== j.owner), 'الشغل عند نفس الموظف. اختار حد تاني أو مرحلة تانية')
  if (needsClientOk(j, to) && to !== from) check(clientOk, 'لازم تأكيد موافقة العميل على التصميم')
  if (back) check(note, 'اكتب سبب الرجوع')
  const steps = { ...stepsOf(j) }
  if (from === DONE && to !== DONE) { delete steps[DONE]; delete j.closedOn }
  for (const s of STAGES.slice(at(from), at(to))) steps[s] ??= { by: a.user, at: day(), ...(s !== from && { skipped: true }) } // اتعدّت لقدام
  delete steps[to]
  j.steps = steps
  if (proof) (j.ops ??= { work: [], visits: [], docs: [] }).proof = proof
  const target = [to === MAKE && spot, pool ? 'أول واحد يستلمه' : person].filter(Boolean).join(' · ')
  if (to === MAKE) Object.assign(j, { place: spot || j.place, machines: machines || [] })
  const text = to === DONE ? 'سلّم الشغل للعميل · استلمه ' + receiver
    : to === from && routing ? 'رجّع الشغل تاني إلى ' + to + ' · ' + target
    : to === from ? 'حوّل شغل ' + from + ' من ' + j.owner + ' إلى ' + target
      : back ? 'رجّع الشغل من ' + from + ' إلى ' + to + ' · ' + target : 'حوّل الشغل من ' + from + ' إلى ' + to + ' · ' + target
  place(j, a.user, { to, person, waiting: mustTake(d, to, person) && (pool ? 'dept' : 'person'), receiver, text, note: [to === MAKE && machines?.join('، '), note].filter(Boolean).join(' · '), clientOk })
}

// أوامر مراحل المكتب كلها عند الأكاونت مانجر
export function settleOffice(d) {
  for (const j of d.jobs) {
    if (!OFFICE.includes(j.stage)) continue
    j.owner = receiverFor(d, j, j.stage)
    delete j.waiting
    for (const i of j.items) if (i.stage !== DONE) i.owner = j.owner
  }
}

function place(j, by, { to, person, waiting, receiver, text, note, clientOk }) {
  const from = j.stage
  if (to === DONE) {
    check(receiver, 'اكتب اسم المستلم')
    for (const i of j.items) {
      const left = i.qty - (i.delivered || 0)
      if (left > 0) addWork(j, by, 'deliver', { line: i.lineId, qty: left, note: receiver })
    }
    j.closedOn = day()
    j.steps[DONE] = { by, at: day() }
  } else {
    check(person, 'اختار مين هيستلم الشغل')
    j.holders = { ...j.holders, [from]: j.holders?.[from] || j.owner, [to]: person }
    j.owner = person
  }
  if (to === 'تصميم' && waiting !== 'dept') claimBrief(j, person)
  if (waiting && to !== DONE) j.waiting = waiting
  else delete j.waiting
  j.since = day()
  for (const i of j.items) {
    if (i.stage === DONE && from !== DONE) continue // اتسلّم للعميل خلاص
    i.stage = to
    if (to !== DONE) i.owner = person
    delete i.pending
  }
  j.stage = to
  j.ops ??= { work: [], visits: [], docs: [] }
  if (DESIGN_STATUS[to]) j.ops.designStatus = DESIGN_STATUS[to]
  log(j, by, [text, clientOk && 'العميل وافق على التصميم', note].filter(Boolean).join(' · '), { from, to })
}

// الشغل واصل عند صاحبه من يوم إيه
export const sinceOf = (j) => j.since || j.history?.findLast((h) => h.to === j.stage || h.text.endsWith(' إلى ' + j.stage))?.at.slice(0, 10) || j.releasedOn || ''

// المتابعات اللي محتاجة حد يعملها: النواقص اللي ما خلصتش
export const openWork = (jobs) => jobs.flatMap((j) => floorOf(j).events.filter((e) => !e.done && e.type === SHORTAGE).map((e) => ({ j, e })))
