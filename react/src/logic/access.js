// الصلاحيات: مين يشوف إيه ومين يعدّل إيه
// كل زرار إضافة أو تعديل أو حذف في السيستم ليه صلاحية لوحده هنا، والشاشات بتسأل a.can('المفتاح')
import { ACCOUNT_DEPT, DONE, OFFICE, deptsOf, worksIn } from './jobs'
import { ASK_PRICE } from './phases'
import { designerOf, messagesOf } from './chat'

export { ACCOUNT_DEPT }
export const MANAGER = 'محمود' // حساب المدير الأساسي

// الصلاحيات متقسمة حسب تابات السيستم (بنفس الشكل اللي بتظهر بيه في بطاقة الموظف)
// open: الصلاحية اللي بتفتح التاب، وباقي صلاحيات القسم محتاجاها
export const GRANT_GROUPS = [
  { id: 'requests', title: 'الطلبات والمعاينات', hint: 'استلام الطلب · المعاينة · عرض السعر', rights: {
    reqView: 'مشاهدة كل الطلبات (من غيرها بيشوف طلباته بس)',
    intake: 'إضافة طلب عميل جديد',
    reqEdit: 'تعديل بنود الطلب والماركة والتشطيب',
    reqRepeat: 'تكرار طلب قديم كطلب جديد',
    surveyResult: 'تسجيل نتيجة المعاينة المكلّف بيها',
    accountQuote: 'إعداد وإصدار عرض السعر',
    quotePrint: 'معاينة وطباعة عرض العميل',
  } },
  { id: 'jobs', title: 'أوامر الشغل', hint: 'اللوحة وتفاصيل أمر الشغل', rights: {
    route: 'توجيه الطلبات وتحويل الشغل ورد العميل (الأكاونت مانجر)',
    scope: 'مشاهدة شغل القسم كله مش شغله بس',
    createOrder: 'إضافة أمر شغل جديد',
    jobEdit: 'تعديل بيانات الأمر (العميل والميعاد والأولوية)',
    editOrder: 'تعديل أصناف الأمر',
    jobCopy: 'تكرار الأمر',
    jobPrint: 'طباعة أمر الشغل وإذن التسليم',
    clientCopy: 'طباعة نسخة العميل بالمقاسات والصور',
    jobNote: 'إضافة ملاحظة في سجل المتابعة',
    progress: 'تحديث تنفيذ صنف أو تسليم جزء منه',
    trackLabor: 'تسجيل ساعات التنفيذ',
    incidentAdd: 'تسجيل إعادة تنفيذ أو خسارة',
  } },
  { id: 'workshop', title: 'حركات الورشة', hint: 'المطبعة والتركيبات جوّه أمر الشغل', rights: {
    wBlock: 'تسجيل نواقص (ناقصني إيه؟)',
    wDone: 'تعليم الناقص إنه اتوفّر',
    wShift: 'تسليم وردية',
    wRedo: 'إعادة تنفيذ كمية',
    wTime: 'تحديد ميعاد الجاهزية',
    wPack: 'إضافة وتجهيز شنطة التركيب',
    wPhoto: 'إضافة صورة الموقع والمقاسات',
    wDeliver: 'تسليم دفعة للعميل',
    visitBook: 'حجز مواعيد التركيب والصيانة',
  } },
  { id: 'design', title: 'التصميم', hint: 'قسم التصميم وموافقة العميل على التصميم', rights: {
    designAccess: 'فتح قسم التصميم',
    designNew: 'إضافة أمر تصميم جديد',
    designTime: 'تسجيل وقت أو تعديل تصميم',
    designProof: 'رفع موافقة العميل على التصميم',
    gPhoto: 'مخزن المعرض: إضافة صور بس (من غير كميات ولا أسعار)',
  } },
  { id: 'costs', title: 'الحسابات · التكلفة والبيع', hint: 'الخدمات · شيت الخامات · الموردين · المصاريف الثابتة', open: 'accountsAccess', rights: {
    accountsAccess: 'فتح قسم الحسابات',
    svcAdd: 'إضافة خدمة',
    svcEdit: 'تعديل خدمة وأسعارها',
    printRateAdd: 'إضافة خدمة بالمتر المربع',
    printRateEdit: 'تعديل خدمة بالمتر المربع',
    fixedAdd: 'إضافة مصروف ثابت',
    fixedEdit: 'تعديل المصاريف الثابتة',
    sheetAdd: 'إضافة خامة في شيت الخامات',
    sheetEdit: 'تعديل خلايا الشيت وربط الخدمات',
    sheetColumn: 'إضافة عمود في الشيت',
    sheetExport: 'تصدير شيت الخامات Excel',
    vendorAdd: 'إضافة مورد',
    vendorEdit: 'تعديل بيانات مورد',
    offerAdd: 'ربط مورد بخامة وسعرها',
    offerEdit: 'تعديل سعر مورد',
    offerAdopt: 'اعتماد سعر المورد كتكلفة الخامة',
  } },
  { id: 'invoices', title: 'الحسابات · الفواتير والعملاء', hint: 'ملفات الشركات · الفواتير · التحصيل', open: 'accountsAccess', rights: {
    clientAdd: 'إضافة شركة أو عميل',
    clientEdit: 'تعديل بيانات الشركة',
    clientTerms: 'تحديد العميل كاش ولا آجل ومدته ونسبه',
    personAdd: 'إضافة مسؤول تواصل',
    personEdit: 'تعديل مسؤول تواصل',
    monthAdd: 'إضافة شهر في ملف الشركة',
    poAdd: 'إضافة أمر شراء PO',
    docAdd: 'إضافة مستند على أمر الشغل',
    invoiceAdd: 'إضافة فاتورة عميل',
    invoiceIncrease: 'تحديد الزيادة على فاتورة العميل',
    invoiceEdit: 'تعديل قيمة الفاتورة أو استحقاقها',
    invoicePay: 'تسجيل دفعة على الفاتورة',
    invoiceMatch: 'ربط دفعة قديمة بفاتورة',
    invoicePrint: 'طباعة الفاتورة',
    statementExport: 'تصدير كشف حساب العميل',
  } },
  { id: 'ledger', title: 'الحسابات · الحركات المالية', hint: 'حساب الأوردر · تكاليف التشغيل · الحركات', open: 'accountsAccess', rights: {
    orderPricing: 'فتح وتعديل حساب الأوردر',
    presetCost: 'حفظ أو تعديل بند متكرر',
    operatingAdd: 'تسجيل تكلفة تشغيل على الأوردر',
    ledgerAdd: 'تسجيل حركة مالية',
    ledgerExport: 'تصدير الحركات المالية',
  } },
  { id: 'expenses', title: 'النثريات والخزنة', hint: 'المصروف اليومي · الخزنة · تكاليف الإدارة', rights: {
    dailyExpense: 'تسجيل مصروف يومي',
    expenseKind: 'إضافة بند نثريات جديد',
    cashReview: 'مشاهدة أرقام الخزنة',
    cashEdit: 'تعديل رصيد أول الشهر والنقد الداخل',
    privateExpenses: 'مشاهدة وتسجيل تكاليف الإدارة',
  } },
  { id: 'salaries', title: 'السلف والخصومات', hint: 'سلف الموظفين والخصم من المرتب', open: 'payrollManage', rights: {
    payrollManage: 'فتح السلف ومشاهدة المرتبات',
    salaryAdd: 'إضافة سلفة أو شغل شخصي',
    salaryDeduct: 'خصم من مرتب الشهر',
  } },
  { id: 'assets', title: 'الأصول الثابتة', hint: 'المكن والسيارات والأقساط', open: 'assetManage', rights: {
    assetManage: 'فتح سجل الأصول',
    assetCategory: 'إضافة فئة أصول',
    assetAdd: 'إضافة أصل',
    assetEdit: 'تعديل بيانات أصل',
    assetExit: 'بيع أو استبدال أصل',
    assetPay: 'تسجيل دفعة قسط',
  } },
  { id: 'stock', title: 'المخزن · الإدارة والحركات', hint: 'الأرصدة · الاحتياجات · خامات الأمر · الجرد السريع', rights: {
    matAdd: 'إضافة خامة ومواصفاتها',
    matEdit: 'تعديل خامة',
    matCopy: 'نسخ خامة كمواصفة جديدة',
    stockReceive: 'تسجيل وارد أو رصيد افتتاحي',
    needAdd: 'إضافة وتعديل احتياج أمر شغل',
    needCancel: 'إلغاء احتياج',
    stockUse: 'تسجيل استهلاك خامة على أمر شغله',
    fullRolls: 'استهلاك رولات كاملة دفعة واحدة',
    stockMove: 'نقل للمطبعة أو إرجاع للمخزن',
    stockCut: 'قص لوح وإرجاع البواقي',
    lotCount: 'جرد وتسوية رول أو لوح',
    stockCount: 'الجرد السريع',
    stockExport: 'طباعة وتصدير الجرد',
    stockExportCost: 'إظهار تكاليف الشراء في التصدير',
  } },
  { id: 'detail', title: 'المخزن التفصيلي', hint: 'الخامات · المنتجات · الفئات · الموردين · نقل البيانات', open: 'stockDetail', rights: {
    stockDetail: 'فتح المخزن التفصيلي',
    dSpecAdd: 'إضافة خامة أو مواصفة',
    dSpecEdit: 'تعديل مواصفة',
    dPrice: 'تعديل أسعار الخامات',
    dReceive: 'تسجيل وارد',
    dOpening: 'تسجيل رصيد افتتاحي',
    dProductAdd: 'إضافة منتج',
    dProductEdit: 'تعديل منتج ومواصفاته',
    dFamily: 'إضافة فئة',
    dMaker: 'إضافة شركة مصنّعة',
    dVendorAdd: 'إضافة مورد',
    dVendorEdit: 'تعديل مورد',
    dVendorLink: 'ربط مورد وسعره بخامة',
    dExport: 'تصدير الدليل',
    dImport: 'استيراد دليل',
  } },
  { id: 'reports', title: 'التقارير والأداء', hint: 'المهام المفوّضة من المدير', rights: {
    performanceReview: 'مراجعة الأداء واعتماد إعادة التنفيذ',
    collectionsReview: 'متابعة واعتماد التحصيل',
    managementExport: 'تصدير التقارير المسموح بها',
    planEdit: 'ضبط تارجت الشهر',
  } },
  { id: 'showroom', title: 'المعرض', hint: 'مخزن المعرض وعروض أسعاره', open: 'showroom', rights: {
    showroom: 'الدخول على المعرض',
    gItemAdd: 'إضافة صنف',
    gItemEdit: 'تعديل كل بيانات الصنف وأسعاره',
    gPrice: 'تعديل أسعار الأصناف بس',
    gName: 'إضافة نوع أو قسم أو مورد',
    gIn: 'إضافة كمية للمخزن',
    gOut: 'سحب كمية من المخزن',
    gReceipt: 'تسجيل وارد مشتريات',
    gDamage: 'تسجيل تلفيات',
    gCount: 'جرد فعلي وتسجيل الفرق',
    gQuoteAdd: 'إضافة عرض سعر',
    gQuoteEdit: 'تعديل عرض سعر',
    gReserve: 'حجز وفك حجز الكميات',
    gExecute: 'تنفيذ العرض وصرفه من المخزن',
    gStage: 'تغيير مرحلة التنفيذ',
    gReturn: 'تسجيل مرتجع',
    gPrint: 'طباعة وتصدير العروض والتقارير',
  } },
]
export const GRANTS = Object.assign({}, ...GRANT_GROUPS.map((g) => g.rights))
const keysOf = (id) => Object.keys(GRANT_GROUPS.find((g) => g.id === id).rights)

export const SHOWROOM_DEPT = 'المعرض'
export const MODERATOR_DEPT = 'موديريتور'

// صلاحيات بتيجي لوحدها مع القسم
export const DEPT_RIGHTS = {
  [ACCOUNT_DEPT]: ['route', 'intake', 'reqView', 'showroom'],
  'الحسابات': ['accountsAccess'], 'المبيعات': ['intake'], 'السكرتارية': ['intake'], 'التصميم': ['designAccess', 'gPhoto'],
  [SHOWROOM_DEPT]: ['showroom'], [MODERATOR_DEPT]: ['stockDetail'],
}
// أقسام المصنع: المطبعة والتركيبات والليزر وأي قسم جديد، ما عدا المكتب والمخازن
const isFactoryDept = (d) => !DEPT_RIGHTS[d] && !/مخزن|مخازن|إدار|ادار|موارد/.test(d)
export const deptRights = (depts) => [...new Set((depts || []).flatMap((d) => DEPT_RIGHTS[d] || []))]
export const cleanRights = (rights) => [...new Set(rights || [])].filter((r) => GRANTS[r])

// صلاحية محتاجة صلاحية تانية عشان تشتغل (زي الزيادة على الفاتورة محتاجة إضافة فاتورة)
const NEEDS = { invoiceIncrease: ['invoiceAdd'], stockExportCost: ['stockExport'], accountQuote: ['accountsAccess'], expenseKind: ['dailyExpense'], cashEdit: ['cashReview'], designNew: ['designAccess'] }
for (const g of GRANT_GROUPS) if (g.open) for (const k of Object.keys(g.rights)) if (k !== g.open) (NEEDS[k] ??= []).push(g.open)
export const needsOf = (k) => (NEEDS[k] || []).flatMap((n) => [n, ...needsOf(n)])

// تعليم صلاحيات بيعلّم اللي محتاجاه، وإلغاء صلاحية بيلغي اللي معتمد عليها
export function setRights(rights, keys, on, locked = []) {
  if (on) return [...new Set([...rights, ...keys, ...keys.flatMap(needsOf)])].filter((k) => !locked.includes(k))
  const off = keys.filter((k) => !locked.includes(k))
  return rights.filter((k) => !off.includes(k) && !needsOf(k).some((n) => off.includes(n)))
}

// صلاحيات الموظف الفعلية: اللي متعلّمة ليه + اللي جاية من قسمه
export function rightsOf(p) {
  const all = new Set([...cleanRights(p?.rights), ...deptRights(p?.depts), ...(p?.cover?.length ? fullRights(p.cover) : [])]) // cover: صلاحية مؤقتة من المدير
  return [...all].filter((k) => needsOf(k).every((n) => all.has(n)))
}

// الصلاحيات القديمة كانت عامة (زي «إدارة المخزن»)، فبتتفك هنا للصلاحيات التفصيلية اللي كانت بتسمح بيها
// ومع قسم بس (old فاضية) بترجّع الصلاحيات الجاهزة للقسم، بتتعلّم لما تختار قسم الموظف
export function fullRights(depts = [], old = []) {
  const had = new Set([...old, ...deptRights(depts)])
  if (had.has('stockWrite')) had.add('stockManage')
  if (had.has('stockIssue') || had.has('stockManage')) had.add('stockUse')
  const out = new Set(cleanRights([...had]))
  const give = (...keys) => keys.forEach((k) => out.add(k))
  const when = (old, ...keys) => had.has(old) && give(...keys)
  const dept = (d) => depts.includes(d)
  const money = had.has('accountsAccess')

  give('surveyResult', 'jobPrint', 'clientCopy', 'jobNote', 'wDone')
  if (money ? had.has('accountReceive') : had.has('intake')) give('intake', 'reqEdit', 'reqRepeat')
  when('route', 'reqView', 'quotePrint', 'createOrder', 'jobEdit', 'editOrder', 'jobCopy', 'designProof', 'visitBook')
  if (money) {
    out.delete('createOrder')
    when('accountReceive', 'createOrder')
    when('accountQuote', 'reqEdit')
    when('payrollManage', ...keysOf('salaries'))
    give('quotePrint', ...keysOf('costs').filter((k) => !k.startsWith('fixed')), ...keysOf('invoices').filter((k) => !['invoiceIncrease', 'clientTerms'].includes(k)), ...keysOf('ledger'))
    give('stockExport', 'stockExportCost', ...keysOf('showroom'))
  } else {
    for (const k of ['accountQuote', 'payrollManage', 'invoiceIncrease', 'fixedEdit']) out.delete(k)
    when('createOrder', 'intake', 'reqRepeat')
  }
  if (had.has('designAccess') && had.has('createOrder')) give('designNew')
  if (had.has('designAccess') || had.has('intake')) give('designTime', 'wBlock', 'wPhoto')
  when('trackLabor', 'incidentAdd')
  if (dept('المطبعة') || dept('الورشة')) give('wBlock', 'wShift', 'wRedo', 'wTime')
  if (dept('التركيبات')) give('wBlock', 'wShift', 'wPack', 'wPhoto', 'wDeliver', 'visitBook')
  if (depts.some((d) => !DEPT_RIGHTS[d] && !['المطبعة', 'الورشة', 'التركيبات'].includes(d))) give(...keysOf('workshop')) // قسم جديد مالوش شاشة لوحده
  if (money && had.has('fixedEdit')) give('fixedAdd')
  when('dailyExpense', 'expenseKind')
  when('cashReview', 'cashEdit')
  when('assetManage', ...keysOf('assets'))
  if (had.has('stockManage')) give(...keysOf('stock').filter((k) => !k.startsWith('stockExport')))
  when('stockUse', 'fullRolls', 'stockMove', 'stockCut')
  when('stockCount', 'lotCount')
  when('stockDetail', ...keysOf('detail'))
  when('showroom', ...keysOf('showroom'))
  if (money) for (const k of ['gItemEdit', 'gItemAdd']) out.delete(k) // الحسابات بتعدّل الأسعار بس
  return [...out]
}

export function staffLabel(p) {
  return p ? [p.displayName || p.name, (p.depts || []).join(' / ')].filter(Boolean).join(' · ') : '—'
}

// أقسام الخامة: من الخامة نفسها أو من فئتها
export function stockDepartments(data, m) {
  const family = data.materialDirectory?.families?.find((c) => c.name === m?.family)
  return m?.stockDepartments ?? family?.departments ?? []
}

const STOCK_ALL = ['matAdd', 'matEdit', 'matCopy', 'stockReceive', 'needAdd', 'needCancel', 'stockDetail'] // بيشوف خامات كل الأقسام

// بيرجع كل أدوات الصلاحية للمستخدم الحالي
export function makeAccess(data, userName) {
  const isManager = userName === MANAGER
  const me = data.staff.find((p) => p.name === userName)
  const depts = deptsOf(me)
  const inDept = (d) => depts.includes(d)
  const inFactory = !isManager && !!me?.depts?.length && me.depts.every(isFactoryDept) // بيشوف شغل اليوم وأوامر الشغل، من غير تابات الأقسام
  const mine = new Set(rightsOf(me))
  const has = (k) => isManager || mine.has(k)
  const any = (keys) => keys.some(has)

  const accounting = () => has('accountsAccess')
  const can = (k) => (['pricing', 'cost', 'cash'].includes(k) ? accounting() : has(k))

  const ownLine = (i) => {
    if (has('route') || i.owner === userName) return true
    if (!can('scope')) return false
    const owner = data.staff.find((p) => p.name === i.owner)
    return deptsOf(owner).some(inDept)
  }
  // شغل مستني استلام — j.waiting: 'dept' لأي حد في قسم المرحلة، أو 'person' للموظف اللي المدير اختاره
  const canTake = (j) => j.stage !== DONE && (j.waiting === 'dept' ? worksIn(me, j.stage, j.place) : j.waiting === 'person' && j.owner === userName)
  const isVisible = (j) => has('route') || canTake(j) || (j.waiting !== 'dept' && (j.owner === userName || !!j.items?.some(ownLine)))
  const visibleJobs = () => data.jobs.filter(isVisible)
  const myLines = (j) => (isVisible(j) ? (j.items || []).filter((i) => canTake(j) || ownLine(i)) : [])
  // شات التصميم: account بيكتب لكل المصممين، designer لشاته هو بس، viewer (المدير) بيشوف الكل
  const chatAs = (j) => (isManager ? 'viewer' : has('route') ? 'account' : me && (designerOf(j) === userName || messagesOf(j).some((m) => m.to === userName)) ? 'designer' : '')
  // تسليم الشغل: للي الشغل واقف عنده بس. المدير والأكاونت مانجر بيحوّلوا، مش بيسلّموا
  const canDeliver = (j) => !isManager && !j.waiting && j.stage !== DONE && !OFFICE.includes(j.stage) && j.owner === userName
  // له علاقة بالمرحلة الحالية: المسؤول أو أي حد في قسمها
  const inStage = (j) => isManager || (j.stage !== DONE && (j.owner === userName || worksIn(me, j.stage, j.place)))
  const editableOrder = (j) => isManager || (can('editOrder') && isVisible(j) && (j.items || []).every(ownLine))
  const intakeAccess = (r) => has('reqView') || r.owner === userName || r.survey?.owner === userName || (accounting() && (r.phase === ASK_PRICE || !!r.quotes?.length)) // الحسابات: اللي محتاج تسعير أو اتسعّر
  const canReceive = () => has('intake')
  const canQuote = () => has('accountQuote') || has('route') // الأكاونت مانجر بيعمل عرض السعر بنفسه، أو يبعته للحسابات

  // المخزن
  const invUse = () => any(['stockUse', 'fullRolls', 'stockMove', 'stockCut'])
  const canCount = () => has('stockCount')
  const canStockDetail = () => has('stockDetail')
  const stockAccess = (m) => {
    if (!m) return false
    if (accounting() || any(STOCK_ALL)) return true
    const assigned = stockDepartments(data, m)
    return assigned.length ? assigned.some(inDept) : any(keysOf('stock'))
  }
  const stockMaterials = () => data.materials.filter(stockAccess)
  const canSeeWarehouse = () => accounting() || any(keysOf('stock')) || data.materials.some((m) => m.inv && stockDepartments(data, m).some(inDept))
  const invJobs = () => (accounting() ? data.jobs : visibleJobs())
  const jobAccessible = (id) => invJobs().some((j) => j.id === id)

  // الحسابات
  const canPayroll = () => has('payrollManage')
  const canAssets = () => has('assetManage')
  const canReviewCollections = () => has('collectionsReview')
  const canPrivateExpenses = () => has('privateExpenses')
  const canPerformance = () => has('performanceReview')
  const operationalPanel = () => any(['collectionsReview', 'privateExpenses', 'cashReview', 'assetManage', 'performanceReview', 'managementExport', 'planEdit'])
  // أقسام التقارير اللي الموظف يقدر يصدّرها
  const permittedReports = () => {
    if (isManager) return ['summary', 'collections', 'customers', 'stock', 'employees', 'payroll', 'expenses', 'assets', 'rates']
    return Object.entries({
      collections: canReviewCollections(), customers: accounting(), stock: can('stockExport'), employees: canPerformance(),
      payroll: canPayroll(), expenses: any(['dailyExpense', 'privateExpenses', 'cashReview', 'fixedEdit']),
      assets: canAssets(), rates: can('fixedEdit'),
    }).filter(([, ok]) => ok).map(([key]) => key)
  }
  const canManagementExport = () => can('managementExport') && permittedReports().length > 0

  const canShowroom = () => has('showroom')
  const canDesign = () => has('designAccess')
  const canGallery = () => has('gPhoto') && !canShowroom() // المصمم: مخزن المعرض للصور بس

  // الصفحة اللي الموظف بيبدأ بيها
  const home = () => {
    if (isManager) return '/overview'
    if (has('route')) return '/jobs'
    if (inFactory) return '/today'
    if (accounting()) return '/accounts'
    if (has('reqView')) return '/requests'
    if (canCount()) return '/warehouse/count'
    if (inDept(MODERATOR_DEPT)) return '/warehouse/details'
    if (canShowroom() && !visibleJobs().length && !me?.depts?.some((d) => d !== SHOWROOM_DEPT)) return '/showroom'
    return '/today'
  }

  return {
    user: userName, me, isManager, inDept, inFactory, can, any, accounting,
    ownLine, visibleJobs, isVisible, myLines, canTake, canDeliver, chatAs, inStage, editableOrder, intakeAccess, canReceive, canQuote,
    invUse, canCount, stockAccess, stockMaterials, canSeeWarehouse, invJobs, jobAccessible,
    canPayroll, canAssets, canReviewCollections, canPrivateExpenses, canPerformance, operationalPanel,
    permittedReports, canManagementExport, canShowroom, canStockDetail, canDesign, canGallery, home,
  }
}
