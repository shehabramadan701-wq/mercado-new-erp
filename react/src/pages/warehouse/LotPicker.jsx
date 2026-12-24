// اختيار رول أو لوح لأمر الشغل: بحث + فلتر، وكل خامة سطر بيتفتح على وحداتها
import { useState } from 'react'
import { ChevronDown, ChevronLeft, MapPin } from 'lucide-react'
import { finishOf, getMat, sizeOf, unitName } from '../../logic/inventory'
import { matches, money, round, unique } from '../../logic/util'
import { useApp } from '../../data/AppContext'

const NEEDED = 'needed'

export default function LotPicker({ lots, bal, needIds, onPick }) {
  const { data } = useApp()
  const groups = unique(lots.map((l) => l.material)).map((id) => {
    const m = getMat(data, id)
    return {
      id, m, needed: needIds.includes(id),
      info: [m.inv?.brand, finishOf(m), m.inv?.color, sizeOf(m)].filter((x) => x && x !== 'غير محدد').join(' · '),
      lots: lots.filter((l) => l.material === id).sort((x, y) => (bal.get(x.id) || 0) - (bal.get(y.id) || 0)), // البواقي الأول عشان تتستهلك
    }
  })
  const hasNeeded = groups.some((g) => g.needed)
  const [query, setQuery] = useState('')
  const [show, setShow] = useState(hasNeeded ? NEEDED : '') // needed | اسم فئة | '' = الكل
  const [open, setOpen] = useState('')

  if (!lots.length) return <p className="empty">لا توجد وحدات متاحة.</p>

  const families = unique(groups.map((g) => g.m.family).filter(Boolean))
  const text = query.trim()
  // البحث بيدوّر في كل الخامات، ولو الكلام كود رول بيطلّع الرول ده لوحده
  const found = groups.flatMap((g) => {
    if (!text) return !show || (show === NEEDED ? g.needed : g.m.family === show) ? [g] : []
    if (matches([g.m.name, g.m.family, g.info].join(' '), text)) return [g]
    const hit = g.lots.filter((l) => matches([l.code, l.location].join(' '), text))
    return hit.length ? [{ ...g, lots: hit, hit: true }] : []
  })
  const chip = (key, label, count) => (
    <button type="button" key={key} aria-pressed={!text && show === key} onClick={() => { setShow(key); setQuery('') }}>{label} <small>{count}</small></button>
  )

  return (
    <div className="lots">
      <input type="search" aria-label="بحث في الرولات والألواح" placeholder="ابحث باسم الخامة، الماركة، المقاس أو كود الرول" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="chips">
        {hasNeeded && chip(NEEDED, 'المطلوب للأمر ده', groups.filter((g) => g.needed).length)}
        {chip('', 'الكل', groups.length)}
        {families.length > 1 && families.map((f) => chip(f, f, groups.filter((g) => g.m.family === f).length))}
      </div>
      <div className="lot-list">
        {found.map((g) => {
          const on = g.hit || open === g.id || found.length === 1
          return (
            <section key={g.id} className={'lot-group' + (on ? ' on' : '')}>
              <button type="button" className="lot-head" aria-expanded={on} onClick={() => setOpen(open === g.id ? '' : g.id)}>
                {on ? <ChevronDown size={18} /> : <ChevronLeft size={18} />}
                <span className="grow"><b>{g.m.name}</b>{g.info && <small>{g.info}</small>}</span>
                {g.needed && <span className="badge ok">مطلوب</span>}
                <span className="lot-total"><b>{money(matTotalOf(g, bal))} {unitName(g.m)}</b><small>{g.lots.length} وحدة</small></span>
              </button>
              {on && (
                <div className="lot-units">
                  {g.lots.map((l) => {
                    const qty = bal.get(l.id) || 0
                    const left = l.initial ? Math.min(100, Math.round((100 * qty) / l.initial)) : 100
                    return (
                      <button type="button" key={l.id} className="lot-unit" onClick={() => onPick(l.id)}>
                        <span className="code-chip">{l.code}</span>
                        <b>{money(qty)} {unitName(g.m)}{g.m.inv?.type === 'sheet' && l.width ? <small> · {l.width} × {l.length} سم</small> : null}</b>
                        <span className="bar"><i className={left > 30 ? 'ok' : ''} style={{ width: left + '%' }} /></span>
                        <small><MapPin size={14} /> {l.location}</small>
                      </button>
                    )
                  })}
                </div>
              )}
            </section>
          )
        })}
        {!found.length && <p className="empty">مفيش خامة متاحة بالبحث ده.</p>}
      </div>
    </div>
  )
}

const matTotalOf = (g, bal) => round(g.lots.reduce((s, l) => s + (bal.get(l.id) || 0), 0))
