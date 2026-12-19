// الصلاحيات: مين يشوف إيه ومين يعدّل إيه
// نفس قواعد النظام القديم بالظبط، متجمعة في مكان واحد.

export const MANAGER = 'محمود' // حساب المدير الأساسي

// كل الصلاحيات اللي تظهر في بطاقة الموظف (بنفس ترتيب وأسماء النظام القديم)
export const GRANTS = {
  scope: 'عرض شغل أقسامي',
  progress: 'تحديث التنفيذ',
  createOrder: 'إنشاء أوردر',
  editOrder: 'تعديل بيانات وأصناف الأوردرات المتاحة',
  handoff: 'تحويل صنف لموظف آخر',
  intake: 'استلام طلبات العملاء وتسجيل رد العميل',
  accountReceive: 'الحسابات · استلام طلب عميل',
  accountQuote: 'الحسابات · إعداد وإصدار عروض الأسعار',
  stockWrite: 'المخزن · إضافة أصناف وتسجيل الجرد والوارد',
  stockIssue: 'المطبعة · تسجيل استهلاك خامات لأوامر الشغل المتاحة',
  stockManage: 'المخزن · إضافة خامات ووارد وجرد',
  stockUse: 'المخزن · استلام واستهلاك خامات أوامر شغلي',
  stockExport: 'المخزن · طباعة وتصدير الجرد',
  stockExportCost: 'المخزن · تضمين تكاليف الشراء في التصدير',
  invoiceIncrease: 'تحديد الزيادة على فاتورة العميل',
  stockCount: 'المطبعة · جرد وتسوية الخامات',
  fixedEdit: 'الحسابات · إضافة وتعديل المصاريف الثابتة',
  dailyExpense: 'تسجيل النثريات ومصاريف الشغل',
  trackLabor: 'تسجيل وقت التنفيذ على أوامر الشغل المتاحة',
  payrollManage: 'الحسابات · السلف وخصومات المرتبات',
  collectionsReview: 'متابعة واعتماد مراجعة التحصيل',
  assetManage: 'إدارة الأصول والأقساط',
  privateExpenses: 'عرض وتسجيل تكاليف الإدارة',
  cashReview: 'أرقام الخزنة',
  performanceReview: 'مراجعة الأداء وإعادة التنفيذ',
  managementExport: 'تصدير التقارير المسموح بها',
  accountsAccess: 'الحسابات · فتح القسم',
  showroom: 'المعرض · الدخول على صفحة المعرض ومخزنه',
}

export const SHOWROOM_DEPT = 'المعرض'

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
  const editableOrder = (j) => isManager || (can('editOrder') && isVisible(j) && (j.items || []).every(ownLine))
  const intakeAccess = (r) =>
    (can('createOrder') && r.owner === userName) || frontDesk() || accounting() || r.survey?.owner === userName
  const canReceive = () => (accounting() ? accountingReceiver() : frontDesk() || can('createOrder'))

  // المخزن
  const invManage = () => can('stockManage') || can('stockWrite')
  const invUse = () => invManage() || can('stockUse') || can('stockIssue')
  const stockAdmin = () => isManager || can('stockWrite') || can('stockManage') || can('stockCount')
  const canCount = () => invManage() || can('stockCount')
  const stockAccess = (m) => {
    if (!m) return false
    if (accounting() || invManage()) return true
    const assigned = stockDepartments(data, m)
    return assigned.length ? assigned.some(inDept) : invUse() || can('stockCount') || can('stockExport')
  }
  const stockMaterials = () => data.materials.filter(stockAccess)
  const canSeeWarehouse = () =>
    accounting() || stockAdmin() || invUse() || can('stockExport') || stockMaterials().some((m) => m.inv)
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

  // المعرض (المودريتور): المدير والحسابات وأي حد في قسم المعرض أو معاه الصلاحية
  const canShowroom = () => isManager || accounting() || inDept(SHOWROOM_DEPT) || has('showroom')

  // الصفحة اللي الموظف بيبدأ بيها
  const home = () => {
    if (isManager) return '/overview'
    if (can('stockCount') && !frontDesk() && !accounting()) return '/count'
    if (frontDesk() || accounting()) return '/requests'
    if (canShowroom() && !visibleJobs().length && !me?.depts?.some((d) => d !== SHOWROOM_DEPT)) return '/showroom'
    return '/today'
  }

  return {
    user: userName, me, isManager, inDept, can, accounting, accountingReceiver, accountingQuoter, frontDesk,
    ownLine, visibleJobs, isVisible, myLines, editableOrder, intakeAccess, canReceive,
    invManage, invUse, stockAdmin, canCount, stockAccess, stockMaterials, canSeeWarehouse, invJobs, jobAccessible,
    canPayroll, canAssets, canReviewCollections, canPrivateExpenses, canPerformance, operationalPanel,
    permittedReports, canManagementExport, canShowroom, home,
  }
}
