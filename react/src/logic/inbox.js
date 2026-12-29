// الرسائل: شات خاص بين الأكاونت مانجر وكل موظف (الحسابات، المطبعة، الورشة، التركيبات…) عشان محدش يسيب مكتبه
// المصممين شاتهم جوّه الشغلانة. المدير بيشوف كل الشاتات من غير ما يكتب
import { check, newId, nowISO, unique } from './util'

const all = (d) => d.inbox?.messages || []
export const inboxRole = (a) => (a.isManager ? 'viewer' : a.can('route') ? 'account' : a.me && (!a.canDesign() || a.accounting()) ? 'staff' : '')
export const threadOf = (d, name) => all(d).filter((m) => m.with === name)

// الناس اللي الأكاونت مانجر يقدر يكلمهم: الحسابات الأول
export function inboxPeople(d, a) {
  if (inboxRole(a) === 'staff') return [a.user]
  const staff = d.staff.filter((p) => !p.system && !p.rights?.includes('route') && !p.depts.includes('أكاونت مانجر') && !p.depts.every((x) => x === 'التصميم'))
    .sort((x, y) => y.depts.includes('الحسابات') - x.depts.includes('الحسابات')).map((p) => p.name)
  return unique([...staff, ...all(d).map((m) => m.with)])
}

export function sendInbox(d, a, to, { text = '', files = [], job = '' }) {
  const role = inboxRole(a)
  check(['account', 'staff'].includes(role), 'الرسائل بين الأكاونت مانجر والموظفين')
  check(text || files.length, 'اكتب رسالة أو ضيف ملف')
  d.inbox ??= { messages: [], seen: {} }
  d.inbox.messages.push({ id: newId(), with: role === 'staff' ? a.user : to, by: a.user, role, at: nowISO(), text, files, ...(job && { job }) })
}

const key = (a, name) => a.user + '|' + name
export function unreadInbox(d, a, names = inboxPeople(d, a)) {
  if (!['account', 'staff'].includes(inboxRole(a))) return []
  const mine = inboxRole(a)
  return all(d).filter((m) => m.role !== mine && names.includes(m.with) && m.at > (d.inbox.seen[key(a, m.with)] || ''))
}
export function markInbox(d, a, name) {
  if (d.inbox) d.inbox.seen[key(a, name)] = threadOf(d, name).at(-1)?.at || ''
}
export const inboxSeen = (d, m) => Object.entries(d.inbox.seen).some(([k, at]) => k.endsWith('|' + m.with) && !k.startsWith(m.by + '|') && at >= m.at)
