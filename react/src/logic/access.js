// الصلاحيات: مين يشوف إيه ومين يعدّل إيه
// نفس قواعد النظام القديم بالظبط، متجمعة في مكان واحد.
import { DONE, STAGE_DEPTS } from './jobs'

export const MANAGER = 'محمود' // حساب المدير الأساسي

// الصلاحيات متقسمة حسب تابات السيستم (بنفس الشكل اللي بتظهر بيه في بطاقة الموظف)
export const GRANT_GROUPS = [
  { title: 'الطلبات وأوامر الشغل', hint: 'شغل اليوم · الطلبات والمعاينات · أوامر الشغل', rights: {
    intake: 'استلام طلبات العملاء وتسجيل ردهم',
    createOrder: 'إنشاء أوردر',
    editOrder: 'تعديل بيانات وأصناف الأوردرات',
    scope: 'عرض شغل القسم كله مش شغله بس',
    progress: 'تحديث تنفيذ الأصناف وكتابة الملاحظات',
    handoff: 'تحويل صنف لموظف تاني',
    trackLabor: 'تسجيل ساعات التنفيذ',
  } },
  { title: 'متابعة الشغل والتصميم', hint: 'لوحة المتابعة · قسم التصميم', rights: {
    workBoard: 'فتح لوحة متابعة الشغل',
    designAccess: 'فتح قسم التصميم',
  } },
  { title: 'الحسابات', hint: 'التكلفة والبيع · الفواتير · النثريات · الأصول · السلف', rights: {
    accountsAccess: 'فتح قسم الحسابات',
    accountReceive: 'استلام طلب عميل',
    accountQuote: 'إعداد وإصدار عروض الأسعار',
    invoiceIncrease: 'تحديد الزيادة على فاتورة العميل',
    fixedEdit: 'إضافة وتعديل المصاريف الثابتة',
    dailyExpense: 'تسجيل النثريات ومصاريف الشغل',
    cashReview: 'عرض أرقام الخزنة',
    privateExpenses: 'عرض وتسجيل تكاليف الإدارة',
    payrollManage: 'السلف وخصومات المرتبات',
    collectionsReview: 'متابعة واعتماد التحصيل',
    assetManage: 'إدارة الأصول والأقساط',
  } },
  { title: 'المخزن', hint: 'إدارة المخزن والحركات · المخزن التفصيلي · الجرد السريع', rights: {
    stockDetail: 'المخزن التفصيلي: الخامات والمنتجات والشركات والموردين',
    stockManage: 'إضافة خامات وتسجيل وارد',
    stockUse: 'استلام واستهلاك خامات أوامر شغله',
    stockCount: 'الجرد السريع وتسوية الفروق',
    stockExport: 'طباعة وتصدير الجرد',
    stockExportCost: 'إظهار تكاليف الشراء في التصدير',
  } },
  { title: 'التقارير والأداء', hint: 'التقارير والربحية', rights: {
    performanceReview: 'مراجعة الأداء وإعادة التنفيذ',
    managementExport: 'تصدير التقارير المسموح بها',
  } },
  { title: 'المعرض', hint: 'صفحة المعرض ومخزنه', rights: {
    showroom: 'الدخول على المعرض',
  } },
]
export const GRANTS = Object.assign({}, ...GRANT_GROUPS.map((g) => g.rights))

export const SHOWROOM_DEPT = 'المعرض'
export const MODERATOR_DEPT = 'موديريتور'

// صلاحيات بتيجي لوحدها مع القسم
export const DEPT_RIGHTS = {
  'الحسابات': ['accountsAccess'], 'المبيعات': ['intake'], 'السكرتارية': ['intake'], 'التصميم': ['designAccess'],
  [SHOWROOM_DEPT]: ['showroom'], [MODERATOR_DEPT]: ['stockDetail'],
}
export const deptRights = (depts) => (depts || []).flatMap((d) => DEPT_RIGHTS[d] || [])

// أسماء صلاحيات قديمة ليها نفس المعنى
const SAME_RIGHT = { stockWrite: 'stockManage', stockIssue: 'stockUse' }
export const cleanRights = (rights) => [...new Set((rights || []).map((r) => SAME_RIGHT[r] || r))].filter((r) => GRANTS[r])

export function staffLabel(p) {
  return p ? [p.displayName || p.name, (p.depts || []).join(' / ')].filter(Boolean).join(' · ') : '—'
}

// أقسام الخامة: من الخامة نفسها أو من فئتها
export function stockDepartments(data, m) {
  const family = data.materialDirectory?.families?.find((c) => c.name === m?.family)
  return m?.stockDepartments ?? family?.departments ?? []
}

// بيرجع كل أدوات الصلاحية للمستخدم الحالي
export function makeAccess(data, userName) {
  const isManager = userName === MANAGER
  const me = data.staff.find((p) => p.name === userName)
  const inDept = (d) => !!me?.depts?.includes(d)
  const has = (k) => isManager || !!me?.rights?.includes(k)

  const accounting = () => isManager || has('accountsAccess') || inDept('الحسابات')
  const can = (k) => {
    if (['pricing', 'cost', 'cash'].includes(k)) return accounting()
    if (k === 'createOrder' && accounting()) return has('accountReceive')
    return has(k)
  }
  const accountingReceiver = () => accounting() && can('accountReceive')
  const accountingQuoter = () => accounting() && can('accountQuote')
  const frontDesk = () =>
    accounting() ? accountingReceiver() : isManager || inDept('المبيعات') || inDept('السكرتارية') || can('intake')

  const ownLine = (i) => {
    if (isManager || i.owner === userName) return true
    if (!can('scope')) return false
    const owner = data.staff.find((p) => p.name === i.owner)
    return !!owner?.depts?.some((d) => me?.depts?.includes(d))
  }
  const visibleJobs = () => data.jobs.filter((j) => isManager || j.owner === userName || j.items?.some(ownLine))
  const isVisible = (j) => isManager || j.owner === userName || !!j.items?.some(ownLine)
  const myLines = (j) => (j.items || []).filter(ownLine)
  // تسليم الشغل: للي الشغل واقف عنده بس. المدير بيحوّل، مش بيسلّم
  const canDeliver = (j) => !isManager && j.stage !== DONE && j.owner === userName
  // له علاقة بالمرحلة الحالية: المسؤول أو أي حد في قسمها
  const inStage = (j) => isManager || (j.stage !== DONE && (j.owner === userName || !!STAGE_DEPTS[j.stage]?.some(inDept)))
  const editableOrder = (j) => isManager || (can('editOrder') && isVisible(j) && (j.items || []).every(ownLine))
  const intakeAccess = (r) =>
    (can('createOrder') && r.owner === userName) || frontDesk() || accounting() || r.survey?.owner === userName
  const canReceive = () => (accounting() ? accountingReceiver() : frontDesk() || can('createOrder'))

  // المخزن
  const invManage = () => can('stockManage') || can('stockWrite')
  const invUse = () => invManage() || can('stockUse') || can('stockIssue')
  const stockAdmin = () => isManager || can('stockWrite') || can('stockManage') || can('stockCount')
  const canCount = () => invManage() || can('stockCount')
  const canStockDetail = () => has('stockDetail') || inDept(MODERATOR_DEPT)
  const invEdit = () => invManage() || canStockDetail() // إضافة خامة أو وارد من أي من التابين
  const stockAccess = (m) => {
    if (!m) return false
    if (accounting() || invEdit()) return true
    const assigned = stockDepartments(data, m)
    return assigned.length ? assigned.some(inDept) : invUse() || can('stockCount') || can('stockExport')
  }
  const stockMaterials = () => data.materials.filter(stockAccess)
  const canSeeWarehouse = () =>
    accounting() || stockAdmin() || invUse() || can('stockExport') || data.materials.some((m) => m.inv && stockDepartments(data, m).some(inDept))
  const invJobs = () => (accounting() ? data.jobs : visibleJobs())
  const jobAccessible = (id) => invJobs().some((j) => j.id === id)

  // الحسابات
  const canPayroll = () => isManager || (accounting() && can('payrollManage'))
  const canAssets = () => can('assetManage')
  const canReviewCollections = () => can('collectionsReview')
  const canPrivateExpenses = () => can('privateExpenses')
  const canPerformance = () => can('performanceReview')
  const operationalPanel = () =>
    canReviewCollections() || canPrivateExpenses() || can('cashReview') || canAssets() ||
    canPerformance() || can('managementExport')
  // أقسام التقارير اللي الموظف يقدر يصدّرها
  const permittedReports = () => {
    if (isManager) return ['summary', 'collections', 'customers', 'stock', 'employees', 'payroll', 'expenses', 'assets', 'rates']
    return Object.entries({
      collections: canReviewCollections(), customers: accounting(), stock: can('stockExport'), employees: canPerformance(),
      payroll: canPayroll(), expenses: can('dailyExpense') || canPrivateExpenses() || can('cashReview') || can('fixedEdit'),
      assets: canAssets(), rates: can('fixedEdit') && accounting(),
    }).filter(([, ok]) => ok).map(([key]) => key)
  }
  const canManagementExport = () => can('managementExport') && permittedReports().length > 0

  // المعرض: المدير والحسابات وأي حد في قسم المعرض أو معاه الصلاحية
  const canShowroom = () => isManager || accounting() || inDept(SHOWROOM_DEPT) || has('showroom')
  const canBoard = () => has('workBoard')
  const canDesign = () => has('designAccess') || inDept('التصميم')

  // الصفحة اللي الموظف بيبدأ بيها
  const home = () => {
    if (isManager) return '/overview'
    if (can('stockCount') && !frontDesk() && !accounting()) return '/warehouse/count'
    if (frontDesk() || accounting()) return '/requests'
    if (inDept(MODERATOR_DEPT)) return '/warehouse/details'
    if (canShowroom() && !visibleJobs().length && !me?.depts?.some((d) => d !== SHOWROOM_DEPT)) return '/showroom'
    return '/today'
  }

  return {
    user: userName, me, isManager, inDept, can, accounting, accountingReceiver, accountingQuoter, frontDesk,
    ownLine, visibleJobs, isVisible, myLines, canDeliver, inStage, editableOrder, intakeAccess, canReceive,
    invManage, invUse, stockAdmin, canCount, stockAccess, stockMaterials, canSeeWarehouse, invJobs, jobAccessible,
    canPayroll, canAssets, canReviewCollections, canPrivateExpenses, canPerformance, operationalPanel,
    permittedReports, canManagementExport, canShowroom, canStockDetail, invEdit, canBoard, canDesign, home,
  }
}
