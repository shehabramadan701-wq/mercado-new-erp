// صلاحية مؤقتة: موظف بيعرف شغل قسم تاني، المدير يفتحله القسم ده فترة وبعدها يقفله
import { DONE, MAKE, OFFICE, log, worksIn } from './jobs'
import { holdWork } from './workshop'
import { check, nowISO } from './util'

const write = (d, a, person, dept, on) => { d.coverLog = [{ at: nowISO(), by: a.user, person, dept, on }, ...(d.coverLog || [])].slice(0, 100) }

export function giveCover(d, a, name, dept) {
  check(a.isManager, 'الصلاحية المؤقتة من المدير بس')
  const p = d.staff.find((x) => x.name === name && !x.system)
  check(p && dept, 'اختار الموظف والقسم')
  check(!p.depts.includes(dept) && !p.cover?.includes(dept), 'الموظف معاه القسم ده بالفعل')
  p.cover = [...(p.cover || []), dept]
  write(d, a, name, dept, true)
}

// شغل القسم المؤقت اللي لسه معاه
const placed = (j, dept) => (j.stage === MAKE ? (j.place || 'المطبعة') === dept : worksIn({ depts: [dept] }, j.stage))
export const coverJobs = (d, name, dept) => d.jobs.filter((j) => j.owner === name && j.stage !== DONE && !OFFICE.includes(j.stage) && j.waiting !== 'route' && placed(j, dept))

// لو لسه معاه شغل من القسم ده بيرجع للأكاونت مانجر يوجّهه
export function endCover(d, a, name, dept) {
  check(a.isManager, 'الصلاحية المؤقتة من المدير بس')
  for (const j of coverJobs(d, name, dept)) {
    if (j.waiting === 'dept') continue
    holdWork(d, j)
    log(j, a.user, 'رجع للتوجيه: صلاحية ' + dept + ' المؤقتة اتقفلت')
  }
  const p = d.staff.find((x) => x.name === name)
  p.cover = (p.cover || []).filter((x) => x !== dept)
  if (!p.cover.length) delete p.cover
  write(d, a, name, dept, false)
}
