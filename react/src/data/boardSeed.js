// أمثلة أوامر الشغل بكل تفاصيلها، ومعاها قراءة بيانات اللوحة القديمة أيام ما كانت منفصلة (بتتضم من logic/mergeBoard.js)
import { DONE, PRICE, STAGES as ALL_STAGES } from '../logic/jobs'
import { SHORTAGE, WORK_ACTIONS } from '../logic/workshop'
import { day } from '../logic/util'

const STAGES = ALL_STAGES.filter((s) => s !== PRICE) // مرحلة السعر بتتضاف بعدين في priceFlow

export const BOARD_KEY = 'mercado-board-v1'

export function upgradeBoard(d) {
  // مرة واحدة: أرقام أمثلة اللوحة كانت متكررة مع أمثلة النظام (MC-101...) فبقت MC-201...
  if (!d.ownCodes) {
    d.ownCodes = true
    for (const j of d.jobs || []) {
      const n = Number(j.id?.match(/^board-(\d+)$/)?.[1])
      if (!n || j.code !== 'MC-' + n) continue
      j.code = 'MC-' + (n + 100)
      for (const m of d.inventory?.moves || []) if (m.job === j.id && m.note === 'صرف على MC-' + n) m.note = 'صرف على ' + j.code
    }
  }
  // خسائر الأمثلة كانت بسعر القطعة كلها، فكانت هتبوّظ ربح الشهر بعد الضم
  // (لو حد عدّل التكلفة بإيده بتفضل زي ما كتبها)
  for (const i of d.companyBooks?.incidents || []) {
    if (/^board-\d+-i$/.test(i.id) && i.cost === d.jobs.find((j) => j.id === i.job)?.items[0]?.unitCost) i.cost = Math.min(i.cost, 250)
  }
  return d
}

// صورة بسيطة بدل صور التصميم والموقع الحقيقية
function picture(title, sub, color, wall) {
  const c = document.createElement('canvas')
  c.width = 360
  c.height = 225
  const g = c.getContext('2d')
  g.scale(0.75, 0.75)
  g.fillStyle = wall
  g.fillRect(0, 0, 480, 300)
  g.fillStyle = color
  g.fillRect(60, 70, 360, 130)
  g.fillStyle = '#fff'
  g.textAlign = 'center'
  g.direction = 'rtl'
  g.font = 'bold 28px "IBM Plex Sans Arabic", Tahoma'
  g.fillText(title, 240, 132, 330)
  g.font = '20px "IBM Plex Sans Arabic", Tahoma'
  g.fillText(sub, 240, 168, 330)
  return c.toDataURL('image/jpeg', 0.7)
}

const CLIENTS = [
  { name: 'شركة المدار للكابلات', phone: '01112223334', person: 'طه', job: 'المشتريات', address: 'العاشر من رمضان · المنطقة الصناعية A2', color: '#2f5fb3' },
  { name: 'شركة النخبة للصناعات', phone: '01001234567', person: 'ريم', job: 'المشتريات', address: '6 أكتوبر · المنطقة الصناعية الثالثة', color: '#18845a' },
  { name: 'شركة المسار للمقاولات', phone: '01207654321', person: 'ليان', job: 'إدارة الموقع', address: 'التجمع الخامس · شارع التسعين', color: '#b26a00' },
  { name: 'مطاعم زاد', phone: '01055667788', person: 'سيف', job: 'التسويق', address: 'مدينة نصر · عباس العقاد', color: '#c62f3a' },
  { name: 'عيادات شفاء', phone: '01144332211', person: 'هالة', job: 'الإدارة', address: 'المهندسين · شارع جامعة الدول', color: '#0f7f8c' },
  { name: 'مدارس المستقبل', phone: '01233221100', person: 'مروان', job: 'العلاقات العامة', address: 'الشيخ زايد · الحي الثامن', color: '#6b4bb8' },
]
const [KARIM, FIELD, SARA] = ['كريم', 'محمود [تركيبات]', 'سارة']

// [العميل، الشغلانة، النوع، الخامة، العدد، العرض، الطول، سعر القطعة، تكلفتها، المسؤول، الأولوية، التسليم بعد كام يوم، ملاحظات، البند التاني]
const JOBS = {
  'جديد': [
    [3, 'منيو حائط مضيء للفرع الجديد', 'laser', 'ac', 4, 80, 120, 2400, 1250, SARA, 'عالية', 9, 'إضاءة ليد دافية وإطار أسود مط', 'تركيب ليد ومحول'],
    [5, 'لوحات أسماء الفصول', 'laser', 'ac', 24, 30, 20, 320, 140, SARA, 'عادية', 12, 'كل دور بلون مختلف حسب دليل المدرسة', 'مسامير ديكور'],
    [0, 'استيكرات تحذير الكهرباء', 'print', 'us', 300, 15, 15, 18, 7, KARIM, 'عاجلة', 4, 'مقاومة للشمس والمياه', 'قص وتسليخ'],
  ],
  'تصميم': [
    [4, 'لوحة واجهة العيادة', 'laser', 'ac', 1, 400, 90, 18500, 9200, SARA, 'عالية', 8, 'حروف بارزة مع إضاءة خلفية بيضا', 'هيكل حديد مدهون'],
    [1, 'كتالوج منتجات للمعرض', 'print', 'lam', 500, 21, 30, 38, 17, SARA, 'عادية', 11, '24 صفحة وغلاف سلوفان مط', 'تجليد ودبوس'],
    [2, 'لافتات اتجاهات الموقع', 'print', 'hcr', 18, 60, 40, 420, 190, SARA, 'عالية', -1, 'أسهم فسفوري تظهر بالليل', 'قواعد حديد'],
  ],
  'موافقة العميل': [
    [3, 'استيكر سيارات التوصيل', 'print', 'us', 6, 250, 120, 1900, 860, SARA, 'عاجلة', 3, 'العميل طلب درجة أحمر أغمق', 'إزالة الاستيكر القديم'],
    [0, 'ستاند معرض الكهرباء', 'laser', 'ac', 2, 200, 240, 9800, 5100, SARA, 'عالية', 6, 'فك وتركيب من غير عدة', 'شنطة نقل'],
    [5, 'بانر حفلة التخرج', 'print', 'ban-m', 3, 500, 300, 3100, 1500, KARIM, 'عادية', 7, 'حلقات معدن كل 50 سم', 'حبال تثبيت'],
  ],
  'إنتاج': [
    [1, 'لوحات سلامة المخازن', 'print', 'us', 60, 50, 70, 210, 96, KARIM, 'عالية', 2, 'لامينيشن مط على كل اللوحات', 'لامينيشن مط'],
    [2, 'بانر سور الموقع', 'print', 'ban-m', 10, 400, 200, 1650, 820, KARIM, 'عاجلة', -2, 'الوش مثقوب عشان الهوا', 'تقوية الأطراف'],
    [4, 'يونيت استقبال أكريليك', 'laser', 'ac', 1, 180, 110, 14200, 7600, KARIM, 'عادية', 5, 'أكريليك أبيض ولوجو محفور ليزر', 'حفر اللوجو'],
  ],
  'تركيب': [
    [3, 'واجهة فرع مدينة نصر', 'laser', 'ac', 1, 600, 120, 32000, 17500, FIELD, 'عاجلة', 1, 'التركيب بعد 11 بالليل حسب تصريح الحي', 'سقالة وتصريح'],
    [5, 'لوحة ملعب المدرسة', 'print', 'ban-m', 1, 600, 300, 7400, 3600, FIELD, 'عادية', 2, 'التثبيت على سور الملعب', 'زوايا حديد'],
    [2, 'علامات طوارئ المبنى الإداري', 'print', 'hcr', 45, 30, 30, 150, 62, FIELD, 'عالية', -1, 'ارتفاع التثبيت 210 سم من الأرض', 'شريط وش مزدوج'],
  ],
  [DONE]: [
    [0, 'ملصقات تعريف الكابلات', 'print', 'us', 1000, 8, 4, 9, 4, KARIM, 'عادية', -6, 'ترقيم مسلسل من 1 إلى 1000', 'تغليف بالعدد'],
    [1, 'دروع تكريم الموظفين', 'laser', 'ac', 15, 20, 25, 480, 210, SARA, 'عالية', -9, 'أسماء محفورة ليزر وعلبة قطيفة', 'علب قطيفة'],
    [4, 'لوحات غرف الكشف', 'laser', 'ac', 12, 35, 15, 260, 115, FIELD, 'عادية', -4, 'أرقام بارزة للمكفوفين', 'تركيب بالموقع'],
  ],
}

// d: بيانات تجريبية للنظام، بناخد منها الموظفين والخامات والمنتجات بس
export function sampleBoard(d) {
  d.jobs = []
  d.requests = []
  d.ledger = []
  d.offers = []
  d.inventory.needs = []
  d.inventory.moves = d.inventory.moves.filter((m) => !m.job)
  d.companyBooks.incidents = []
  d.companyBooks.expenses.forEach((e) => delete e.job)
  d.contacts = CLIENTS.map((c, k) => ({ name: c.name, phone: c.phone, address: c.address, months: [], people: [{ id: 'c' + k, name: c.person, position: c.job, phone: c.phone }] }))

  let n = 100
  STAGES.forEach((stage, s) => JOBS[stage].forEach((row, r) => {
    const [ci, title, svc, matId, qty, w, h, price, unitCost, owner, priority, dueIn, notes, extra] = row
    const client = CLIENTS[ci]
    const m = d.materials.find((x) => x.id === matId)
    const id = 'board-' + ++n
    const code = 'MC-' + (n + 100)
    const done = stage === DONE
    const opened = Math.min(dueIn, 0) - 12 + s
    const due = day(dueIn)
    const delivered = done ? qty : s === 4 && qty > 1 ? Math.floor(qty / 2) : s === 3 && qty > 1 ? Math.floor(qty / 4) : 0
    const art = picture(title, client.name, client.color, '#eef1f6')
    const at = (offset) => day(offset) + 'T10:00:00Z'
    const line = (key, name, count, sale, cost, spec, more) => ({
      lineId: id + key, groupId: id + key, name, qty: count, spec, svc, kind: d.services.find((x) => x.id === svc).name, shape: 'flat', dimensions: { w, h, d: 10 },
      parts: [], deferredMaterial: true, note: notes, owner, stage, due, price: sale, unitCost: cost, budget: count * cost, address: client.address, receiver: client.person + ' · ' + client.phone, pic: art, ...more,
    })
    const main = line('-a', title, qty, price, unitCost, w + ' × ' + h + ' سم · ' + m.name + ' ' + m.inv.brand, {
      delivered, design: 'التصميم النهائي V' + (r + 1), block: ['مستني ملفات العميل', 'مراجعة الألوان', 'مستني رد العميل', 'التشطيب والقص', 'تصريح الموقع', 'اتسلّم بالكامل'][s],
    })
    const second = line('-b', extra, 1, Math.round(price * qty * 0.08), Math.round(unitCost * qty * 0.06), 'ملحق مع ' + title, { delivered: done ? 1 : 0, design: 'حسب عينة معتمدة', block: done ? 'اتسلّم بالكامل' : 'بيتجهز مع البند الأساسي' })
    const value = price * qty + second.price
    const event = (key, type, person, note, offset, isDone, more) => ({ id: id + key, type, line: main.lineId, person, note, when: day(offset), by: owner, done: isDone, ...more })
    const worker = d.staff.find((p) => p.name === owner)
    const rate = Math.round((worker.payroll.salary / (worker.payroll.days * worker.payroll.hours)) * 100) / 100

    d.jobs.push({
      id, code, title, client: client.name, contactId: 'c' + ci, owner, stage, priority, due, quantity: qty,
      size: w + ' × ' + h + ' سم', material: m.name + ' · ' + m.inv.brand, type: main.kind, notes, address: client.address, siteInfo: client.person + ' · ' + client.phone + ' · من 9 ص إلى 5 م',
      releasedOn: day(opened), ...(done && { closedOn: day(dueIn - 1) }), items: [main, second], charges: [],
      history: [
        { at: at(opened), by: 'نورا', text: 'استلام الطلب من ' + client.person },
        { at: at(opened + 1), by: SARA, text: 'مراجعة المقاسات والخامة مع العميل' },
        ...STAGES.slice(1, s + 1).map((to, k) => ({ at: at(opened + 2 + k), by: k < 2 ? SARA : owner, text: 'نقل من ' + STAGES[k] + ' إلى ' + to })),
      ],
      revisions: [{ at: at(opened + 1), by: 'نورا', item: title, oldQty: Math.max(1, qty - 1), qty, oldPrice: price, price }],
      timeEntries: [
        { id: id + '-t1', employee: SARA, task: 'تصميم ومراجعة', date: day(opened + 2), hours: 3, rate: 33.65, by: SARA },
        { id: id + '-t2', employee: owner, task: 'تجهيز وتشغيل', date: day(opened + 3), hours: 2 + r, rate, by: owner },
      ],
      ops: {
        designStatus: s < 2 ? 'قيد التصميم' : s === 2 ? 'بانتظار موافقة العميل' : 'اعتمد العميل التصميم', ...(s >= 2 && { proof: art }),
        work: [{ by: SARA, hours: 3, note: 'التصميم الأول' }, { by: SARA, hours: 1, note: 'تعديل حسب طلب العميل' }],
        visits: [
          { id: id + '-v1', crew: 'فريق التركيب ١', date: day(opened + 1), from: '10:00', to: '11:00', task: 'معاينة' },
          { id: id + '-v2', crew: r % 2 ? 'فريق التركيب ٢' : 'فريق التركيب ١', date: due, from: '1' + r + ':00', to: '1' + (r + 2) + ':00', task: 'تركيب' },
        ],
        docs: [
          { id: id + '-po', type: 'أمر شراء PO', ref: 'PO-' + n, date: day(opened), value, due },
          { id: id + '-dep', type: 'عربون محصّل', ref: 'REC-' + n, date: day(opened + 1), value: Math.round(value / 2), due: day(opened + 1) },
          ...(done ? [{ id: id + '-inv', type: 'فاتورة آجلة', ref: 'INV-' + n, date: day(dueIn - 1), value, due: day(dueIn + 20) }] : []),
        ],
      },
      floorDesk: {
        ready: day(dueIn - 1) + 'T14:00',
        bag: ['شنيور وبنط', 'مسامير وفيشر', 'سيليكون', 'ميزان مياه', extra].map((name, k) => ({ name, checked: done || k < s })),
        marks: [
          { pic: art, x: 50, y: 22, note: 'العرض ' + w + ' سم' },
          { pic: picture('الموقع', client.address, '#8391a5', '#dfe5ee'), x: 82, y: 50, note: 'الارتفاع ' + h + ' سم' },
        ],
        events: [
          event('-e1', SHORTAGE, 'كريم', 'مراجعة رصيد ' + m.name + ' · إلى كريم', opened + 2, true),
          event('-e2', WORK_ACTIONS.redo, '', '1 قطعة · فرق درجة لون', opened + 3, false, { qty: 1 }),
          event('-e3', WORK_ACTIONS.shift, FIELD, 'تسليم الشغل للوردية المسائية · إلى محمود', opened + 4, true),
          event('-e4', WORK_ACTIONS.time, '', due + ' 14:00', opened + 4, false),
          ...(r === 0 && !done ? [event('-e5', SHORTAGE, owner, ['ملف اللوجو بجودة عالية', 'مقاس نهائي للواجهة', 'توقيع العميل على العينة', 'حبر أحمر للطابعة', 'سلم 6 متر'][s] + ' · إلى ' + (worker.displayName || owner), -1, false)] : []),
          ...(delivered ? [event('-e6', WORK_ACTIONS.deliver, '', delivered + ' قطعة · ' + client.person, done ? dueIn - 1 : -1, false, { qty: delivered, receiver: client.person })] : []),
        ],
      },
      operatingCosts: d.operatingRates.map((o) => {
        const unitRate = Math.round((o.rate / o.hours) * 100) / 100
        return { id: id + o.id, rateId: o.id, name: o.name, kind: o.kind, method: o.method, units: 3, people: 1, multiplier: 1, unitRate, total: Math.round(3 * unitRate * 100) / 100, date: day(opened + 3), note: 'تشغيل ' + title, by: 'نورا' }
      }),
    })

    d.ledger.push({ id: id + '-pay', job: id, type: 'تحصيل', date: day(opened + 1), value: Math.round(value / 2), detail: 'عربون REC-' + n, by: 'نورا', ...(done && { invoice: id + '-inv' }) })
    d.companyBooks.incidents.push({ id: id + '-i', job: id, kind: 'general', employee: '', date: day(opened + 3), cost: Math.min(250, Math.max(20, unitCost)), note: 'إعادة قطعة بسبب فرق درجة لون', points: 0, approved: true, by: 'محمود' })
    d.inventory.needs.push({ id: id + '-n', job: id, material: matId, qty: m.inv.type === 'sheet' ? 2 : 6, mode: 'base', note: w + ' × ' + h + ' سم' })
    // استهلاك فعلي من رصيد موجود
    const lot = d.inventory.lots.filter((l) => l.material === matId).find((l) => d.inventory.moves.filter((x) => x.lot === l.id).reduce((t, x) => t + x.delta, 0) >= (m.inv.type === 'sheet' ? 1 : 4))
    const used = m.inv.type === 'sheet' ? 1 : 4
    if (lot && s >= 3) d.inventory.moves.push({ id: id + '-m', lot: lot.id, material: matId, kind: 'استهلاك', delta: -used, at: at(opened + 4), by: owner, job: id, value: used * lot.rate, note: 'صرف على ' + code })
  }))
  return d
}
