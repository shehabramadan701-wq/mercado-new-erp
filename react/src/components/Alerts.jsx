// التنبيهات: أي حاجة جديدة وصلت للمستخدم بتطلّع صوت ورسالة، حتى لو فاتح شاشة تانية
import { useEffect, useMemo, useRef } from 'react'
import { useApp } from '../data/AppContext'
import { unreadMessages } from '../logic/chat'
import { unreadInbox } from '../logic/inbox'
import { needsRoute } from '../logic/jobs'
import { ASK_PRICE, NEW, SURVEYED } from '../logic/phases'

let sound = null
function beep() {
  try {
    sound ??= new AudioContext()
    sound.resume()
    for (const [at, tone] of [[0, 880], [0.16, 1175]]) {
      const start = sound.currentTime + at
      const wave = sound.createOscillator()
      const level = sound.createGain()
      wave.frequency.value = tone
      level.gain.setValueAtTime(0.0001, start)
      level.gain.exponentialRampToValueAtTime(0.35, start + 0.02)
      level.gain.exponentialRampToValueAtTime(0.0001, start + 0.3)
      wave.connect(level).connect(sound.destination)
      wave.start(start)
      wave.stop(start + 0.32)
    }
  } catch { /* المتصفح مانع الصوت لحد أول ضغطة */ }
}

// كل حاجة مستنية المستخدم: مفتاح ثابت ونص التنبيه
function waitingFor(data, a) {
  const nameOf = (name) => data.staff.find((p) => p.name === name)?.displayName || name
  const route = a.can('route')
  const news = [
    ...unreadInbox(data, a).map((m) => [m.id, 'رسالة من ' + nameOf(m.by)]),
    ...data.jobs.flatMap((j) => unreadMessages(j, a).map((m) => [m.id, 'جديد في ' + j.code + ' من ' + nameOf(m.by)])),
  ]
  if (a.isManager) return news // المدير بيتنبّه بالردود عليه بس
  return [
    ...news,
    ...data.jobs.filter((j) => (route ? needsRoute(j) && j.history.at(-1)?.by !== a.user : a.canTake(j))).map((j) => [[j.id, j.stage, j.place, j.waiting, j.steps?.[j.stage]?.at].join('|'), (route ? 'مستني توجيهك: ' : 'شغل جديد: ') + j.title]),
    ...data.requests.filter((r) => (route ? [NEW, SURVEYED].includes(r.phase) && r.history.at(-1)?.by !== a.user : a.accounting() && r.phase === ASK_PRICE)).map((r) => [r.id + r.phase, (route ? 'طلب جديد: ' : 'محتاج تسعير: ') + r.title]),
  ]
}

export default function Alerts() {
  const { data, a, notify } = useApp()
  const known = useRef(null)
  const list = useMemo(() => waitingFor(data, a), [data, a])
  useEffect(() => {
    if (known.current?.user === a.user) {
      const fresh = list.filter(([id]) => !known.current.ids.has(id))
      if (fresh.length) { beep(); notify(fresh.at(-1)[1] + (fresh.length > 1 ? ' · و' + (fresh.length - 1) + ' كمان' : '')) }
    }
    known.current = { user: a.user, ids: new Set(list.map((x) => x[0])) }
  }, [list, a.user, notify])
  return null
}
