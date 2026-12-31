// شات التصميم: على كل أمر شغل، بين الأكاونت مانجر والمصمم اللي ماسك الشغل، والمدير يقدر يكتب في أي شات
// kind: msg رسالة في الشات (استفسارات)، والباقي حاجات مرفوعة لوحدها: مطلوب العميل أو شغل المصمم
// كل مصمم ليه شات لوحده (m.to = اسم المصمم)، ومفيش مصمم بيشوف شات زميله
// m.to فاضية: اتكتبت قبل ما حد يستلم التصميم، وبتبقى بتاعة اللي هيستلم
import { MANAGER } from './staffNames'
import { check, newId, nowISO, unique } from './util'

export const KINDS = {
  msg: 'رسالة', photos: 'صور من العميل', ref: 'ريفرنس', notes: 'ملاحظات العميل', ask: 'طلب بروفة',
  proof: 'بروفة', final: 'تصميم نهائي',
}
export const CLIENT_KINDS = ['photos', 'ref', 'notes', 'ask']
export const WORK_KINDS = ['proof', 'final']
export const kindsFor = (role) => ['msg', ...(role === 'account' ? CLIENT_KINDS : role === 'designer' ? WORK_KINDS : [])]

const DESIGN = 'تصميم'
export const messagesOf = (j) => j.chat?.messages || []

// المصمم اللي ماسك الشغل، أو آخر واحد كان ماسكه. فاضية لو لسه محدش استلم
export function designerOf(j) {
  if (j.stage === DESIGN && j.waiting === 'dept') return ''
  if (j.stage === DESIGN && j.waiting !== 'route') return j.owner
  return j.holders?.[DESIGN] || ''
}

export function threadsOf(j, a) {
  const role = a.chatAs(j)
  if (!role) return []
  if (role === 'designer') return [a.user]
  const now = designerOf(j)
  const list = unique([now, ...messagesOf(j).map((m) => m.to)]).filter((x) => x !== a.user)
  return !now || messagesOf(j).some((m) => !m.to) ? ['', ...list] : list
}

export function sendMessage(d, j, a, { to = '', kind, text = '', files = [] }) {
  const role = a.chatAs(j)
  check(role, 'الشات بين الأكاونت مانجر والمصمم والمدير بس')
  check(kindsFor(role).includes(kind), 'اختار نوع الرسالة')
  if (kind === 'photos' || WORK_KINDS.includes(kind)) check(files.length, 'ضيف الملف الأول')
  check(text || files.length || kind === 'ask', 'اكتب رسالة أو ضيف ملف')
  if (role === 'designer') to = a.user
  j.chat ??= { messages: [], seen: {} }
  j.chat.messages.push({ id: newId(), to, by: a.user, role, at: nowISO(), kind, text, files })
}

// مصمم جديد مسك الشغل: مطلوب العميل بيتبعتله من غير كلام المصمم اللي قبله
export const clientBrief = (j, to) => messagesOf(j).filter((m) => m.to !== to && m.role === 'account' && CLIENT_KINDS.includes(m.kind))
export function forwardBrief(j, a, to) {
  check(a.chatAs(j) === 'account', 'الشات بين الأكاونت مانجر والمصمم بس')
  j.chat.messages.push(...structuredClone(clientBrief(j, to)).map((m) => ({ ...m, id: newId(), to, by: a.user, at: nowISO() })))
}

// اللي اتكتب قبل الاستلام بيبقى في شات المصمم اللي استلم
export function claimBrief(j, name) {
  for (const m of messagesOf(j)) if (!m.to) m.to = name
}

const seenKey = (a, to) => a.user + '|' + to
export function unreadMessages(j, a, threads = threadsOf(j, a)) {
  const list = messagesOf(j)
  if (!list.length) return []
  // المدير بيتنبّه بالرد في الشات اللي كتب فيه بس
  const mine = (to) => list.findLast((m) => m.to === to && m.by === a.user)?.at
  return list.filter((m) => threads.includes(m.to) && m.by !== a.user && m.at > (j.chat.seen[seenKey(a, m.to)] || '') && (!a.isManager || m.at > (mine(m.to) || '9')))
}
export const unreadOf = (j, a, threads) => unreadMessages(j, a, threads).length
// حد غير اللي كتبها فتح الشات بعدها. قراية المدير لوحدها مش معناها إنها وصلت لصاحبها
export const seenBy = (j, m) => Object.entries(j.chat.seen).some(([k, at]) => k.endsWith('|' + m.to) && !k.startsWith(m.by + '|') && !k.startsWith(MANAGER + '|') && at >= m.at)
export function markSeen(j, a, to) {
  if (j.chat) j.chat.seen[seenKey(a, to)] = messagesOf(j).filter((m) => m.to === to).at(-1)?.at || ''
}

export const chatFiles = (d) => [...d.jobs.flatMap(messagesOf), ...(d.inbox?.messages || [])].flatMap((m) => m.files)
