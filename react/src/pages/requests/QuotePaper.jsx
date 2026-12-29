// عرض السعر للعميل: طباعة أو PDF أو رسالة واتساب جاهزة
import { MessageCircle, Printer } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { Modal, Table, Thumb, usePrint } from '../../components/ui'
import { quoteTotal } from '../../logic/requests'
import { waLink } from '../../logic/receipt'
import { money } from '../../logic/util'

export function QuoteSheet({ r, q, contacts }) {
  const card = contacts.find((c) => c.name === r.client)
  const person = card?.people?.find((p) => p.id === (q.contactId ?? r.contactId))
  return (
    <>
      <p>{[r.client, person?.name].filter(Boolean).join(' · ')} · {q.number} · صالح حتى {q.valid}</p>
      <Table
        head={['المنتج ومواصفاته', 'عدد', 'الوحدة', 'الإجمالي']}
        rows={[
          ...q.rows.map((i) => [<><Thumb src={i.pic} /> {i.name}<br /><small>{i.spec}</small></>, i.qty, money(i.price), money(i.price * i.qty)]),
          ...(q.fees || []).filter((f) => f.sale).map((f) => [f.name, '١', money(f.sale), money(f.sale)]),
        ]}
      />
      <h3>الإجمالي {money(quoteTotal(q))} جنيه</h3>
      <p>{q.terms}</p>
    </>
  )
}

const textOf = (r, q) => ['عرض سعر من ميركادو · ' + q.number, r.title,
  ...q.rows.map((i) => '- ' + i.name + ' · عدد ' + i.qty + ' · ' + money(i.price * i.qty) + ' جنيه'),
  ...(q.fees || []).filter((f) => f.sale).map((f) => '- ' + f.name + ' · ' + money(f.sale) + ' جنيه'),
  'الإجمالي: ' + money(quoteTotal(q)) + ' جنيه', q.terms, 'العرض صالح حتى ' + q.valid].filter(Boolean).join('\n')

export default function QuotePaper({ r, onClose }) {
  const { data } = useApp()
  const [print, paper] = usePrint()
  const q = r?.quotes.at(-1)
  if (!q) return null
  const card = data.contacts.find((c) => c.name === r.client)
  const phone = card?.people?.find((p) => p.id === r.contactId)?.phone || card?.phone
  const sheet = <QuoteSheet r={r} q={q} contacts={data.contacts} />
  return (
    <Modal title="عرض السعر" onClose={onClose}>
      {sheet}
      <div className="actions">
        {phone && <a className="btn primary" href={waLink(phone, textOf(r, q))} target="_blank" rel="noreferrer"><MessageCircle size={18} /> ابعته واتساب</a>}
        <button className={phone ? '' : 'primary'} onClick={() => print('عرض سعر', sheet)}><Printer size={18} /> طباعة أو PDF</button>
      </div>
      {paper}
    </Modal>
  )
}
