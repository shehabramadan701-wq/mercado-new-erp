// المخزنين: النظام الرئيسي (وفيه كل أوامر الشغل) والمعرض
import { createStore } from './store'
import { MAIN_KEY, SHOWROOM_KEY, sampleBase, sampleShowroom, upgradeMain, upgradeShowroom } from './seed'
import { BOARD_KEY, sampleBoard, upgradeBoard } from './boardSeed'
import { ACCOUNT_DEPT, DONE, OFFICE, STAGE_DEPTS, coordinator, log } from '../logic/jobs'
import { fullRights } from '../logic/access'
import { settleOffice } from '../logic/workshop'
import { GENERAL_EXPENSES, JOB_EXPENSES } from '../logic/books'
import { mergeBoard } from '../logic/mergeBoard'

const main = createStore(MAIN_KEY, sampleBase, upgradeMain)
const showroom = createStore(SHOWROOM_KEY, sampleShowroom, upgradeShowroom)
export const mainStore = {
  ...main,
  replace(next) {
    main.replace(next)
    absorbBoard() // نسخة احتياطية من قبل ضم اللوحة
    sampleWaiting()
    officeFlow()
    accountFlow()
    expenseList()
    teamNames()
  },
}
export const showroomStore = { ...showroom, replace(next) { showroom.replace(next); showroomNames() } }

// مرة واحدة: أوامر لوحة المتابعة كانت في بيانات لوحدها، فبتتضم لأوامر النظام
// النسخة القديمة بتفضل على الجهاز احتياطي (بتتمسح مع «مسح بيانات النظام»)
function absorbBoard() {
  if (main.get().boardMerged) return
  const raw = localStorage.getItem(BOARD_KEY)
  const d = structuredClone(main.get())
  try {
    const board = raw ? upgradeBoard(JSON.parse(raw)) : d.demo ? sampleBoard(sampleBase()) : { jobs: [] }
    mergeBoard(d, board, !!d.demo)
  } catch (e) {
    console.error('تعذر ضم أوامر اللوحة', e) // مفيش حاجة اتغيرت، والنسخة القديمة زي ما هي
    return
  }
  try {
    main.replace(d)
  } catch {
    // المساحة مش مكفّية للنسختين: الأوامر كلها بقت في d، فنفضّي مكان القديمة
    localStorage.removeItem(BOARD_KEY)
    try { main.replace(d) } catch (e) {
      if (raw) localStorage.setItem(BOARD_KEY, raw)
      console.error('تعذر ضم أوامر اللوحة', e)
    }
  }
}
absorbBoard()

// مرة واحدة على البيانات التجريبية: شوية أوامر تبقى مستنية استلام القسم
function sampleWaiting() {
  if (main.get().waitingReady) return
  const d = structuredClone(main.get())
  d.waitingReady = true
  if (d.demo) {
    const seen = {}
    for (const j of d.jobs) if (j.stage !== DONE && !j.waiting && (j.stage === 'جديد' || (seen[j.stage] = (seen[j.stage] || 0) + 1) % 2)) j.waiting = 'dept'
  }
  try { main.replace(d) } catch { /* مفيش مساحة: البيانات زي ما هي */ }
}
sampleWaiting()

// مرة واحدة: موافقة العميل بقت عند الحسابات مش التصميم. والبيانات التجريبية بتاخد أمثلة نسب وعملاء آجل
function officeFlow() {
  if (main.get().officeFlow) return
  const d = structuredClone(main.get())
  d.officeFlow = true
  settleOffice(d)
  if (d.demo) {
    for (const j of d.jobs) {
      if (j.stage === DONE || OFFICE.includes(j.stage) || j.waiting) continue
      const inDept = d.staff.find((p) => p.name === j.owner)?.depts.some((x) => STAGE_DEPTS[j.stage].includes(x))
      if (!inDept) j.waiting = 'dept'
      else if (!j.history.some((h) => h.text === 'استلم الشغل · ' + j.stage)) log(j, j.owner, 'استلم الشغل · ' + j.stage)
    }
    d.creditRates ??= { 30: 3, 60: 6, 90: 9, 120: 12, A: 1, B: 2, C: 3, D: 4 }
    const terms = { 'شركة المدار للكابلات': { type: 'credit', days: 60, rates: ['A', 'B'] }, 'شركة النخبة للصناعات': { type: 'credit', days: 30, rates: ['A'] } }
    for (const c of d.contacts) c.terms ??= terms[c.name]
  }
  try { main.replace(d) } catch { /* مفيش مساحة: البيانات زي ما هي */ }
}
officeFlow()

// مرة واحدة: يوزر أسماء (أكاونت مانجر)، وكل اللي كان مستني توجيه أو رد عميل بقى عندها. توجيه الشغل اتشال من الباقي
function accountFlow() {
  if (main.get().accountFlow) return
  const d = structuredClone(main.get())
  d.accountFlow = true
  if (!d.staffDepartments.includes(ACCOUNT_DEPT)) d.staffDepartments.unshift(ACCOUNT_DEPT)
  for (const p of d.staff) {
    if (p.system) continue
    const office = p.depts.some((x) => ['الحسابات', 'المبيعات', 'السكرتارية'].includes(x))
    p.rights = p.rights.filter((r) => r !== 'designProof' && !(office && r === 'reqView'))
  }
  if (!d.staff.some((p) => p.depts.includes(ACCOUNT_DEPT))) {
    const taken = d.staff.some((p) => p.name === 'أسماء')
    d.staff.splice(1, 0, { name: taken ? 'أسماء [أكاونت]' : 'أسماء', displayName: 'أسماء', depts: [ACCOUNT_DEPT], rights: fullRights([ACCOUNT_DEPT]), payroll: { salary: 0, hours: 8, days: 26 } })
  }
  settleOffice(d)
  try { main.replace(d) } catch { /* مفيش مساحة: البيانات زي ما هي */ }
}
accountFlow()

// مرة واحدة: بنود المصاريف الجاهزة (أوبر، معاينة، يوميات…)، والبيانات التجريبية بتاخد أمثلة على كام شغلانة
function expenseList() {
  if (main.get().expenseList) return
  const d = structuredClone(main.get())
  d.expenseList = true
  const books = (d.companyBooks ??= { assets: [], expenses: [], plans: {}, cash: {} })
  const kinds = (books.expenseKinds ??= { daily: [], director: [] })
  kinds.daily = [...new Set([...JOB_EXPENSES, ...(kinds.daily || []), ...GENERAL_EXPENSES])]
  if (d.demo) {
    const done = d.jobs.filter((j) => j.stage === DONE && !(j.closing)).sort((x, y) => String(y.closedOn || y.due).localeCompare(String(x.closedOn || x.due)))
    const samples = [[0, 'أوبر ومواصلات', 180, 'أوبر 2 صنايعية رايح جاي'], [0, 'يومية صنايعي', 400, 'يومية تركيب'], [1, 'معاينة', 150, 'معاينة الموقع قبل الشغل'], [1, 'أوبر ومواصلات', 130, 'أوبر توصيل الشغل'], [2, 'ونش وسقالة', 1500, 'إيجار سقالة يوم'], [3, 'نقل وشحن', 250, 'عربية نقل للموقع']]
    samples.forEach(([k, kind, value, note], n) => done[k] && books.expenses.push({ id: 'demo-exp-' + n, date: done[k].closedOn || done[k].due, kind, value, payment: 'الخزنة', person: '', job: done[k].id, request: '', note, private: false, by: 'نورا' }))
  }
  try { main.replace(d) } catch { /* مفيش مساحة: البيانات زي ما هي */ }
}
expenseList()

// مرة واحدة: المصمم الأول بقى اسمه محمود، ونورا بقت يمنى، واتضاف المصمم أشرف، والمعرض بقى مع الأكاونت مانجر
const NEW_NAMES = { 'سارة': 'محمود [تصميم]', 'نورا': 'يمنى' }
const NOT_STAFF = ['client', 'contact', 'contacts', 'receiver', 'acceptedBy', 'title', 'displayName'] // أسماء عملاء مش موظفين
function renameStaff(x, key = '') {
  if (typeof x === 'string') return NEW_NAMES[x] || (['text', 'note'].includes(key) ? Object.entries(NEW_NAMES).reduce((t, [from, to]) => t.replace(new RegExp('(?<!\\p{L})' + from + '(?!\\p{L})', 'gu'), to), x) : x)
  if (Array.isArray(x)) return x.map((v) => renameStaff(v, key))
  if (!x || typeof x !== 'object') return x
  return Object.fromEntries(Object.entries(x).map(([k, v]) => [NEW_NAMES[k] || k, NOT_STAFF.includes(k) ? v : renameStaff(v, k)]))
}
function teamNames() {
  if (main.get().teamNames) return
  const d = renameStaff(structuredClone(main.get()))
  d.teamNames = true
  for (const p of d.staff) {
    if (p.name === 'محمود [تصميم]') p.displayName = 'محمود'
    if (p.name === 'يمنى') p.displayName = 'يمنى'
    if (!p.system && p.depts.includes(ACCOUNT_DEPT)) p.rights = [...new Set([...p.rights, ...fullRights([ACCOUNT_DEPT])])]
  }
  const first = d.staff.findIndex((p) => p.depts.includes('التصميم'))
  if (first >= 0 && !d.staff.some((p) => p.name === 'أشرف')) {
    d.staff.splice(first + 1, 0, { ...structuredClone(d.staff[first]), name: 'أشرف', code: undefined, displayName: 'أشرف', depts: ['التصميم'], payroll: { salary: 0, hours: 8, days: 26 } })
    if (d.demo) sampleChats(d, d.staff[first].name)
  }
  try { main.replace(d) } catch { return /* مفيش مساحة: البيانات زي ما هي */ }
  if (NEW_NAMES[getUser()]) setUser(NEW_NAMES[getUser()])
}
// البيانات التجريبية: كل مصمم معاه شغل وشات بينه وبين أسماء
function sampleChats(d, first) {
  const account = coordinator(d)
  const jobs = d.jobs.filter((j) => j.stage === 'تصميم').slice(0, 4)
  const talk = [
    [['account', 'notes', 'العميل عايز اللوجو أكبر شوية والألوان زي البروفايل بتاعه'], ['designer', 'msg', 'تمام، محتاج اللوجو بجودة عالية']],
    [['account', 'ask', 'العميل عايز يشوف اقتراحين قبل ما نبدأ'], ['account', 'msg', 'خلّي في اقتراح منهم خلفيته بيضا']],
  ]
  jobs.forEach((j, k) => {
    const name = k % 2 ? 'أشرف' : first
    j.owner = name
    j.holders = { ...j.holders, 'تصميم': name }
    delete j.waiting
    for (const i of j.items) if (i.stage !== DONE) i.owner = name
    const start = Date.now() - 3600000 * (k + 2)
    j.chat = { seen: {}, messages: talk[k % 2].map(([role, kind, text], n) => ({ id: j.id + '-m' + n, to: name, by: role === 'account' ? account : name, role, at: new Date(start + n * 600000).toISOString(), kind, text, files: [] })) }
  })
}
function showroomNames() {
  if (showroom.get().teamNames) return
  try { showroom.replace({ ...renameStaff(structuredClone(showroom.get())), teamNames: true }) } catch { /* مفيش مساحة: البيانات زي ما هي */ }
}

export const forgetOldBoard = () => localStorage.removeItem(BOARD_KEY)

// المستخدم الحالي على الجهاز ده
const USER_KEY = 'mercado-user'
export const getUser = () => localStorage.getItem(USER_KEY) || ''
export const setUser = (name) => (name ? localStorage.setItem(USER_KEY, name) : localStorage.removeItem(USER_KEY))
teamNames() // بعد تعريف المستخدم الحالي لأنها بتغيّر اسمه
showroomNames()
