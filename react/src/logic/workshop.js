// متابعة الورشة على أمر الشغل: النواقص، تسليم الوردية، إعادة التنفيذ، شنطة التركيب، الصور، ودفعات التسليم
import { DONE, STAGES, lineStage, log } from './jobs'
import { check, day, newId } from './util'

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

// تسليم الشغل من قسم لقسم: بينقل المرحلة والمسؤول ويتسجل على طول من غير موافقة حد
const at = (stage) => STAGES.indexOf(stage)
export const goesBack = (j, to) => at(to) < at(j.stage)
export const needsClientOk = (j, to) => j.stage === 'موافقة العميل' && !goesBack(j, to) && j.ops?.designStatus !== 'اعتمد العميل التصميم'
const DESIGN_STATUS = { 'تصميم': 'قيد التصميم', 'موافقة العميل': 'بانتظار موافقة العميل', 'إنتاج': 'استلمت المطبعة' }

export function handOver(j, by, { to, person, note, clientOk, receiver }) {
  const from = j.stage
  check(STAGES.includes(to) && to !== from, 'اختار الشغل رايح فين')
  if (needsClientOk(j, to)) check(clientOk, 'لازم تأكيد موافقة العميل على التصميم')
  if (goesBack(j, to)) check(note, 'اكتب سبب الرجوع')
  if (to === DONE) {
    check(receiver, 'اكتب اسم المستلم')
    for (const i of j.items) {
      const left = i.qty - (i.delivered || 0)
      if (left > 0) addWork(j, by, 'deliver', { line: i.lineId, qty: left, note: receiver })
    }
    j.closedOn = day()
  } else {
    check(person, 'اختار مين هيستلم الشغل')
    j.owner = person
  }
  for (const i of j.items) {
    if (i.stage === DONE && from !== DONE) continue // اتسلّم للعميل خلاص
    i.stage = to
    if (to !== DONE) i.owner = person
    delete i.pending
  }
  j.stage = to
  j.ops ??= { work: [], visits: [], docs: [] }
  if (DESIGN_STATUS[to]) j.ops.designStatus = DESIGN_STATUS[to]
  const target = to === DONE ? 'سلّم الشغل للعميل · استلمه ' + receiver : goesBack({ stage: from }, to) ? 'رجّع الشغل من ' + from + ' إلى ' + to + ' · ' + person : 'سلّم شغل ' + from + ' إلى ' + to + ' · ' + person
  log(j, by, [target, clientOk && 'العميل وافق على التصميم', note].filter(Boolean).join(' · '), { from, to })
}

// آخر مرة قسم سلّم شغل المرحلة دي (مين وإمتى)
export const handedBy = (j, stage) => j.history.findLast((h) => (h.from === stage && at(h.to) > at(stage)) || h.text.startsWith('نقل من ' + stage + ' إلى '))

// المتابعات اللي محتاجة حد يعملها: النواقص اللي ما خلصتش
export const openWork = (jobs) => jobs.flatMap((j) => floorOf(j).events.filter((e) => !e.done && e.type === SHORTAGE).map((e) => ({ j, e })))
