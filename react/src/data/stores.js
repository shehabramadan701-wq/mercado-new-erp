// المخزنين: النظام الرئيسي (وفيه كل أوامر الشغل) والمعرض
import { createStore } from './store'
import { MAIN_KEY, SHOWROOM_KEY, clearedMain, sampleBase, sampleShowroom, twoItemShowroom, upgradeMain, upgradeShowroom } from './seed'
import { BOARD_KEY, sampleBoard, upgradeBoard } from './boardSeed'
import { ACCOUNT_DEPT, APPROVAL, DONE, MAKE, OFFICE, PRICE, STAGES, STAGE_DEPTS, coordinator, log, stepsOf } from '../logic/jobs'
import { fullRights } from '../logic/access'
import { settleOffice } from '../logic/workshop'
import { GENERAL_EXPENSES, JOB_EXPENSES } from '../logic/books'
import { OLD_COPY, putFile } from './files'
import { mergeBoard } from '../logic/mergeBoard'

const main = createStore(MAIN_KEY, sampleBase, upgradeMain)
const showroom = createStore(SHOWROOM_KEY, sampleShowroom, upgradeShowroom)
export const mainStore = {
  ...main,
  replace(next) {
    main.replace({ ...next, startFresh: true, companies: true })
    absorbBoard() // نسخة احتياطية من قبل ضم اللوحة
    sampleWaiting()
    officeFlow()
    accountFlow()
    expenseList()
    teamNames()
    priceFlow()
    workshopName()
    simpleTerms()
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
    d.creditRates ??= { 30: 3, 60: 6, 90: 9, 120: 12 }
    const terms = { 'شركة المدار للكابلات': { type: 'credit', days: 60 }, 'شركة النخبة للصناعات': { type: 'credit', days: 30 } }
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

// مرة واحدة: مرحلة عرض السعر عند الأكاونت مانجر، والإنتاج بقى مطبعة وورشة
function priceFlow() {
  if (main.get().priceFlow) return
  const d = structuredClone(main.get())
  d.priceFlow = true
  if (!d.staffDepartments.includes('ورشة')) d.staffDepartments.splice(d.staffDepartments.indexOf('المطبعة') + 1, 0, 'ورشة')
  for (const c of d.materialDirectory?.families || []) if (/كريليك|ليزر|خشب/.test(c.name) && c.departments && !c.departments.includes('ورشة')) c.departments.push('ورشة')
  const agreed = (j) => j.items.some((i) => i.price > 0)
  for (const j of d.jobs) {
    if (j.stage === MAKE) j.place ??= 'المطبعة'
    const past = STAGES.indexOf(j.stage) > STAGES.indexOf(PRICE)
    if (past) {
      const steps = { ...stepsOf(j) }
      if (!steps[PRICE]?.by) steps[PRICE] = agreed(j) ? { by: '', at: '' } : { by: '', at: '', skipped: true }
      j.steps = steps
    }
  }
  if (d.demo) {
    const at = (n) => new Date(Date.now() - n * 60000).toISOString()
    if (!d.staff.some((p) => p.depts.includes('ورشة'))) d.staff.push({ name: 'خالد', displayName: 'خالد', depts: ['ورشة'], rights: fullRights(['ورشة']), payroll: { salary: 0, hours: 8, days: 26 } })
    const making = d.jobs.filter((j) => j.stage === MAKE)
    if (making.length > 1) Object.assign(making.at(-1), { place: 'ورشة', waiting: 'dept' })
    const j = d.jobs.filter((x) => x.stage === APPROVAL).at(-1)
    if (j) {
      j.steps = { ...stepsOf(j), [APPROVAL]: { by: coordinator(d), at: at(1440).slice(0, 10) } }
      j.stage = PRICE
      j.ops.designStatus = 'اعتمد العميل التصميم'
      for (const i of j.items) if (i.stage !== DONE) i.stage = PRICE
    }
    const books = d.staff.find((p) => p.depts.includes('الحسابات'))
    if (books) d.inbox ??= { seen: {}, messages: [
      { id: 'demo-m1', with: books.name, by: coordinator(d), role: 'account', at: at(95), text: 'عميل المدار دفع عربون النهارده، سجّليه لو سمحتي', files: [] },
      { id: 'demo-m2', with: books.name, by: books.name, role: 'staff', at: at(60), text: 'تمام اتسجّل. محتاجة أمر الشراء بتاعهم عشان الفاتورة', files: [] },
    ] }
  }
  try { main.replace(d) } catch { /* مفيش مساحة: البيانات زي ما هي */ }
}

// مرة واحدة: القسم بقى اسمه «ورشة»، و«فني الورشة» التجريبي شغله راح لخالد
const OLD_DEPT = 'الورشة'
const OLD_USER = 'فني الورشة'
function workshopName() {
  if (main.get().workshopName) return
  const d = structuredClone(main.get())
  const old = d.staff.find((p) => p.name === OLD_USER)
  const real = d.staff.find((p) => p !== old && p.depts.some((x) => x === 'ورشة' || x === OLD_DEPT)) || d.staff.find((p) => p !== old && p.name === 'خالد')
  const name = real?.name || 'خالد'
  if (real && old) {
    d.staff = d.staff.filter((p) => p !== old)
    real.depts = [...real.depts, 'ورشة']
  } else if (old) old.displayName = name
  const names = { [OLD_DEPT]: 'ورشة', [OLD_USER]: name }
  const walk = (x) => {
    if (typeof x === 'string') return names[x] || x
    if (Array.isArray(x)) { const list = x.map(walk); return list.includes('ورشة') ? [...new Set(list)] : list }
    return x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [names[k] || k, walk(v)])) : x
  }
  try { main.replace({ ...walk(d), workshopName: true }) } catch { return /* مفيش مساحة: البيانات زي ما هي */ }
  if (getUser() === OLD_USER) setUser(name)
}
// مرة واحدة: نسب A B C D اتشالت من الآجل، والعمولة بقت خارجية وداخلية كل واحدة لوحدها. العروض والفواتير القديمة أسعارها زي ما هي
function simpleTerms() {
  if (main.get().simpleTerms) return
  const d = structuredClone(main.get())
  d.simpleTerms = true
  for (const k of ['A', 'B', 'C', 'D']) delete d.creditRates?.[k]
  for (const c of d.contacts) delete c.terms?.rates
  delete d.commission
  for (const j of d.jobs) {
    const c = j.commission
    if (!c?.kind) continue
    if (c.kind === 'none') delete j.commission
    else j.commission = { [c.kind]: { percent: c.percent || 0, ...(c.amount && { amount: c.amount }), by: c.by, at: c.at } }
  }
  try { main.replace(d) } catch { /* مفيش مساحة: البيانات زي ما هي */ }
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
teamNames() // قبل priceFlow، وبعد تعريف المستخدم الحالي لأنها بتغيّر اسمه
priceFlow()
workshopName()
simpleTerms()
showroomNames()

// مرة واحدة: السيستم بدأ فاضي للتجربة، والمعرض فيه صنفين بس. اللي كان موجود بيتحفظ الأول على الجهاز، ولو ماتحفظش مفيش حاجة بتتمسح
export async function startFresh() {
  await clearOnce()
  const d = main.get()
  // مرة واحدة: بيانات الـ10 شركات بتنزل لو السيستم فاضي. لو فيه شغل متسجل مفيش حاجة بتتغير
  if (!d.startFresh || d.companies || d.jobs.length || d.requests.length || d.contacts.length || d.materials.length || d.services.length) return
  try { mainStore.replace(await companiesData()) } catch (e) { console.error('تعذر تحميل بيانات الشركات', e) }
}
export async function companiesData() {
  const res = await fetch(import.meta.env.BASE_URL + 'data/companies.json', { signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error('تعذر تحميل بيانات الشركات')
  return res.json()
}
async function clearOnce() {
  if (main.get().startFresh) return
  try {
    await putFile(OLD_COPY, new Blob([JSON.stringify({ main: main.get(), showroom: showroom.get() })], { type: 'application/json' }))
    if (main.get().startFresh) return // تاب تاني سبق
    showroom.replace(twoItemShowroom(showroom.get()))
    main.replace({ ...clearedMain(main.get()), startFresh: true })
    forgetOldBoard()
  } catch (e) {
    console.error('تعذر حفظ البيانات القديمة، فمفيش حاجة اتمسحت', e)
  }
}
