// فوق أوامر الشغل: كل شغلانة فيها جديد في التصميم، بآخر رسالة وصلت. الضغط بيفتح الشغلانة على الشات
import { MessageCircle } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { KINDS, unreadMessages } from '../../logic/chat'

const textOf = (m) => [m.kind !== 'msg' && KINDS[m.kind], m.text || (m.kind === 'msg' && (m.files.some((f) => /^audio/.test(f.type)) ? 'ريكورد' : m.files.some((f) => /^image/.test(f.type)) ? 'صورة' : 'ملف'))].filter(Boolean).join(': ')

export default function NewMessages({ onOpen }) {
  const { data, a } = useApp()
  const list = data.jobs.map((j) => [j, unreadMessages(j, a)]).filter(([, m]) => m.length).sort(([, x], [, y]) => y.at(-1).at.localeCompare(x.at(-1).at))
  const nameOf = (name) => data.staff.find((p) => p.name === name)?.displayName || name
  if (!list.length) return null
  return (
    <section className="card inbox">
      <h2><MessageCircle size={20} /> رسايل جديدة</h2>
      {list.map(([j, m]) => (
        <button key={j.id} onClick={() => onOpen(j.id)}>
          <span className="code-chip">{j.code}</span>
          <span className="grow"><b>{j.title}</b><small>{nameOf(m.at(-1).by)}: {textOf(m.at(-1))}</small></span>
          <span className="count">{m.length}</span>
        </button>
      ))}
    </section>
  )
}
