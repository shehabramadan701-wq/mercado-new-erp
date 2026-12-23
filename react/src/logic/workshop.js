// متابعة الورشة على أمر الشغل: النواقص، تسليم الوردية، إعادة التنفيذ، شنطة التركيب، الصور، ودفعات التسليم
import { log } from './jobs'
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

// المتابعات اللي محتاجة حد يعملها: نواقص ما خلصتش، وورديات محدش استلمها
export const openWork = (jobs) => jobs.flatMap((j) => floorOf(j).events.filter((e) => !e.done && [SHORTAGE, WORK_ACTIONS.shift].includes(e.type)).map((e) => ({ j, e })))
