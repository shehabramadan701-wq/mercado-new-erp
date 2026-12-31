// تاب التصميم: المطلوب من العميل وشغل المصمم بيترفعوا لوحدهم، والشات للاستفسارات بس
// كله بين الأكاونت مانجر والمصمم اللي ماسك الشغل، والمدير يقدر يكتب في الشات
import { useEffect, useRef, useState } from 'react'
import { Check as Tick, CheckCheck, Download, FileText, Image, Lightbulb, Lock, Mic, Paperclip, PenTool, Plus, Send, ShieldCheck, Sparkles, StickyNote, Trash2, X } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { FormModal, Modal, Tabs, TextArea } from '../../components/ui'
import { showError } from '../../components/ErrorAlert'
import { getFile, removeFiles, saveFiles } from '../../data/files'
import { CLIENT_KINDS, KINDS, WORK_KINDS, clientBrief, designerOf, forwardBrief, markSeen, messagesOf, seenBy, sendMessage, threadsOf, unreadOf } from '../../logic/chat'
import { coordinator } from '../../logic/jobs'
import { day } from '../../logic/util'
import VoiceNote, { clock, useRecorder } from './VoiceNote'

const LOOK = { photos: [Image, 'info'], ref: [Lightbulb, 'warn'], notes: [StickyNote, 'ok'], ask: [PenTool, 'bad'], proof: [Image, 'warn'], final: [Sparkles, 'ok'] }
const PICK_FIRST = ['photos', 'proof', 'final'] // دول ملفات، فبيفتح اختيار الملفات على طول
const isPicture = (f) => /^image\/(png|jpeg|webp|gif)$/.test(f.type)
const isSound = (f) => /^audio\//.test(f.type)
const sizeOf = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB')
const format = (iso, options) => new Date(iso).toLocaleString('ar-EG-u-nu-latn', options)
const hour = (iso) => format(iso, { hour: 'numeric', minute: '2-digit' })
const localDay = (iso) => new Date(iso).toLocaleDateString('en-CA')
const dayName = (d) => (d === day() ? 'النهارده' : d === day(-1) ? 'امبارح' : format(d + 'T12:00', { day: 'numeric', month: 'long' }))
const when = (iso) => dayName(localDay(iso)) + ' ' + hour(iso)

export function ChatFile({ file }) {
  const [got, setGot] = useState() // {url, blob}
  const [big, setBig] = useState(false)
  useEffect(() => {
    let made
    let off = false
    getFile(file.id).then((blob) => { if (!off) setGot(blob ? { blob, url: (made = URL.createObjectURL(blob)) } : null) }, () => !off && setGot(null))
    return () => { off = true; if (made) URL.revokeObjectURL(made) }
  }, [file.id])
  if (got === undefined) return <span className="chat-file muted">بيحمّل…</span>
  if (!got) return <span className="chat-file muted"><FileText size={18} /> الملف مش على الجهاز ده</span>
  if (isSound(file)) return <VoiceNote {...got} />
  const save = (text) => <a className={text ? 'btn' : 'chat-save'} href={got.url} download={file.name} title="تنزيل" aria-label={'تنزيل ' + file.name}><Download size={18} />{text}</a>
  if (!isPicture(file)) return <span className="chat-file"><FileText size={20} /><span className="grow"><b>{file.name}</b><small>{sizeOf(file.size)}</small></span>{save()}</span>
  return (
    <figure className="chat-pic">
      <button type="button" onClick={() => setBig(true)} aria-label={'تكبير ' + file.name}><img src={got.url} alt={file.name} /></button>
      {save()}
      {big && <Modal title={file.name} onClose={() => setBig(false)}><img className="chat-big" src={got.url} alt={file.name} /><div className="actions">{save(' تنزيل')}</div></Modal>}
    </figure>
  )
}

function Preview({ file, onRemove }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!isPicture(file)) return
    const made = URL.createObjectURL(file)
    setUrl(made)
    return () => URL.revokeObjectURL(made)
  }, [file])
  return (
    <span className="pick">
      {url ? <img src={url} alt={file.name} /> : <span className="pick-file"><FileText size={24} /><small>{file.name}</small></span>}
      <button type="button" aria-label={'شيل ' + file.name} onClick={onRemove}><X size={16} /></button>
    </span>
  )
}

// الملفات اللي اختارها قبل ما تترفع: الصورة بتظهر صورة. add: مربع «ضيف» جنبهم
export function PickedFiles({ files, onChange, add }) {
  if (!files.length && !add) return null
  return (
    <div className="picks">
      {files.map((f) => <Preview key={f.name + f.size + f.lastModified} file={f} onRemove={() => onChange(files.filter((x) => x !== f))} />)}
      {add && <label className="pick pick-add"><Plus size={24} /><small>ضيف صور أو ملفات</small><input type="file" multiple hidden onChange={(e) => { onChange([...files, ...e.target.files]); e.target.value = '' }} /></label>}
    </div>
  )
}

// بيحفظ الملفات وبعدها الرسالة، ولو الرسالة ما اتحفظتش بيشيل الملفات. بيرجّع true لو تمام
// write(d, files): اللي بيكتب الرسالة نفسها
export function useSend(write) {
  const { commit } = useApp()
  const [busy, setBusy] = useState(false)
  async function send(message, files, ok) {
    if (busy) return false
    setBusy(true)
    let saved = []
    try {
      saved = files.length ? await saveFiles(files) : []
      commit((d) => write(d, { ...message, text: message.text.trim(), files: saved }), ok)
      return true
    } catch (err) {
      if (saved.length) removeFiles(saved.map((f) => f.id)).catch(() => {})
      showError(err.message)
      return false
    } finally { setBusy(false) }
  }
  return [send, busy]
}

const toJob = (j, to, a) => (d, m) => sendMessage(d, d.jobs.find((x) => x.id === j.id), a, { to, ...m })

function UploadForm({ j, to, kind, first, onClose }) {
  const { a } = useApp()
  const [files, setFiles] = useState(first)
  const [send, busy] = useSend(toJob(j, to, a))
  return (
    <FormModal title={KINDS[kind] + ' · ' + j.code} submitLabel={busy ? 'بيترفع…' : ['notes', 'ask'].includes(kind) ? 'إرسال' : 'ارفع'} busy={busy} onClose={onClose}
      onSubmit={(f) => { send({ kind, text: f.text }, files, 'اتسجّل ووصل').then((ok) => ok && onClose()); return false }}>
      <div className="full"><PickedFiles files={files} onChange={setFiles} add /></div>
      <TextArea label={kind === 'notes' ? 'ملاحظات العميل' : kind === 'ask' ? 'المطلوب في البروفة (اختياري)' : kind === 'ref' ? 'لينك أو ملاحظة (اختياري)' : 'ملاحظة (اختياري)'} name="text" rows={3} maxLength={4000} required={kind === 'notes'} />
    </FormModal>
  )
}

function Files({ title, empty, kinds, items, canAdd, onAdd, nameOf }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      {canAdd && (
        <div className="work-actions">
          {kinds.map((k) => {
            const [Icon, tone] = LOOK[k]
            if (!PICK_FIRST.includes(k)) return <button key={k} type="button" className={tone} onClick={() => onAdd(k, [])}><Icon size={22} />{KINDS[k]}</button>
            return <label key={k} className={'action ' + tone} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.click() } }}><Icon size={22} />{KINDS[k]}
              <input type="file" multiple hidden onChange={(e) => { const list = [...e.target.files]; e.target.value = ''; if (list.length) onAdd(k, list) }} /></label>
          })}
        </div>
      )}
      {items.map((m) => (
        <article className="brief" key={m.id}>
          <header><span className={'badge ' + LOOK[m.kind][1]}>{KINDS[m.kind]}</span><small>{nameOf(m.by)} · {when(m.at)}</small></header>
          {m.text && <p dir="auto">{m.text}</p>}
          {m.files.length > 0 && <div className="chat-files">{m.files.map((f) => <ChatFile key={f.id} file={f} />)}</div>}
        </article>
      ))}
      {!items.length && <p className="empty">{empty}</p>}
    </section>
  )
}

export function Composer({ write, first = '' }) {
  const [text, setText] = useState(first)
  const [files, setFiles] = useState([])
  const [send, busy] = useSend(write)
  const mic = useRecorder((f) => send({ kind: 'msg', text: '' }, [f]))
  const add = (list) => setFiles((old) => [...old, ...list])
  const ready = text.trim() || files.length > 0
  async function submit(e) {
    e.preventDefault()
    if (ready && (await send({ kind: 'msg', text }, files))) { setText(''); setFiles([]) }
  }
  if (mic.seconds >= 0) {
    return (
      <div className="chat-send">
        <button type="button" className="chat-icon" onClick={() => mic.stop(false)} aria-label="إلغاء التسجيل"><Trash2 size={20} /></button>
        <span className="chat-rec"><i /><bdi>{clock(mic.seconds)}</bdi> بيسجّل…</span>
        <button type="button" className="chat-go" onClick={() => mic.stop(true)} aria-label="ابعت التسجيل"><Send size={20} /></button>
      </div>
    )
  }
  return (
    <form onSubmit={submit}>
      <PickedFiles files={files} onChange={setFiles} />
      <div className="chat-send">
        <label className="chat-icon" title="صورة أو ملف"><Paperclip size={20} /><input type="file" multiple hidden onChange={(e) => { add([...e.target.files]); e.target.value = '' }} /></label>
        <textarea rows={1} maxLength={4000} placeholder="اكتب رسالة" aria-label="الرسالة" value={text} onChange={(e) => setText(e.target.value)}
          onPaste={(e) => { const list = [...e.clipboardData.files]; if (list.length) { e.preventDefault(); add(list) } }}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e) }} />
        {ready ? <button className="chat-go" disabled={busy} aria-label="إرسال"><Send size={20} /></button>
          : <button type="button" className="chat-go" disabled={busy} onClick={mic.start} aria-label="سجّل ريكورد"><Mic size={20} /></button>}
      </div>
    </form>
  )
}

// الرسايل نفسها. اسم اللي كتب بيظهر عند المدير، وفوق رسايل المدير عند الباقي. extra: حاجة تظهر فوق الرسالة
export function ChatList({ chat, mine, nameOf, seen, empty, extra }) {
  const { a } = useApp()
  const box = useRef(null)
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight }, [chat.length, chat[0]?.id])
  return (
    <div className="chat-list" ref={box}>
      {chat.map((m, k) => {
        const date = localDay(m.at)
        const only = m.files.length > 0 && !m.text && m.files.every(isPicture)
        return [
          date !== (k && localDay(chat[k - 1].at)) && <span key={'d' + m.id} className="chat-day">{dayName(date)}</span>,
          <article key={m.id} className={(mine(m) ? 'mine' : '') + (k && mine(chat[k - 1]) === mine(m) && date === localDay(chat[k - 1].at) ? ' next' : '') + (only ? ' only-pic' : '') + (m.role === 'manager' ? ' boss' : '')}>
            {m.role === 'manager' ? <b className="chat-name"><ShieldCheck size={16} /> {m.by === a.user ? 'أنت · المدير' : 'المدير'}</b> : a.isManager && <b className="chat-name">{nameOf(m.by)}</b>}
            {extra?.(m)}
            {m.files.length > 0 && <div className="chat-files">{m.files.map((f) => <ChatFile key={f.id} file={f} />)}</div>}
            {m.text && <p dir="auto">{m.text}</p>}
            <small>{hour(m.at)} {m.by === a.user && (seen(m) ? <CheckCheck size={15} className="seen" aria-label="اتقرت" /> : <Tick size={15} aria-label="اتبعتت" />)}</small>
          </article>,
        ]
      })}
      {!chat.length && <p className="empty">{empty}</p>}
    </div>
  )
}

// بيعلّم الرسايل إنها اتقرت طول ما الشاشة مفتوحة قدامه
export function useMarkSeen(unread, mark) {
  const { commit } = useApp()
  const run = useRef(mark)
  run.current = mark
  useEffect(() => {
    if (!unread) return
    const now = () => { if (!document.hidden) try { commit((d) => run.current(d)) } catch { /* مفيش مساحة: الرسالة تفضل جديدة */ } }
    now()
    document.addEventListener('visibilitychange', now)
    return () => document.removeEventListener('visibilitychange', now)
  }, [unread, commit])
}

// focus: ينزل على الشات أول ما الشاشة تفتح (جاي من رسالة جديدة)
export default function DesignChat({ j, focus }) {
  const { data, a, save } = useApp()
  const [picked, setPicked] = useState(null)
  const [form, setForm] = useState(null) // {kind, first}
  const room = useRef(null)
  const role = a.chatAs(j)
  const now = designerOf(j)
  const threads = threadsOf(j, a)
  const to = threads.includes(picked) ? picked : threads.includes(now) ? now : threads[0]
  const all = messagesOf(j).filter((m) => m.to === to)
  const chat = all.filter((m) => m.kind === 'msg')
  const only = (kinds) => all.filter((m) => kinds.includes(m.kind)).reverse()
  const unread = role ? unreadOf(j, a, [to]) : 0
  const nameOf = (name) => data.staff.find((p) => p.name === name)?.displayName || name

  useEffect(() => { if (focus) room.current?.scrollIntoView({ block: 'start' }) }, [focus])
  useMarkSeen(unread && to + unread, (d) => markSeen(d.jobs.find((x) => x.id === j.id), a, to))

  if (!role) return a.canDesign() && a.canTake(j) ? <p className="notice">استلم الشغل الأول عشان تشوف المطلوب وتفتح الشات.</p> : null

  const account = nameOf(coordinator(data))
  const designer = to ? nameOf(to) : 'المصمم اللي هيستلم'
  const brief = role === 'account' && to && to === now && !all.length ? clientBrief(j, to).length : 0
  const mine = (m) => m.by === a.user
  const add = (kind, first) => setForm({ kind, first })

  return (
    <div ref={room}>
      {threads.length > 1 && <Tabs tabs={threads.map((t) => [t, (t ? nameOf(t) : 'اللي هيستلم') + (t && t === now ? ' · معاه الشغل' : '')])} value={to} onChange={setPicked} />}
      {brief > 0 && <div className="notice row"><span className="grow">مطلوب العميل عند المصمم اللي قبله.</span><button className="sm" onClick={() => save((d) => forwardBrief(d.jobs.find((x) => x.id === j.id), a, to), 'اتبعت مطلوب العميل')}>ابعته إلى {designer} ({brief})</button></div>}
      <div className="design-room">
        <div>
          <Files title="المطلوب من العميل" empty={role === 'account' ? 'ارفع اللي العميل بعته على الواتساب من الزراير اللي فوق.' : 'لسه مفيش حاجة مرفوعة.'} kinds={CLIENT_KINDS} items={only(CLIENT_KINDS)} canAdd={role === 'account'} onAdd={add} nameOf={nameOf} />
          <Files title="شغل المصمم" empty={role === 'designer' ? 'ارفع البروفة أو التصميم من الزراير اللي فوق.' : 'المصمم لسه ما رفعش حاجة.'} kinds={WORK_KINDS} items={only(WORK_KINDS)} canAdd={role === 'designer'} onAdd={add} nameOf={nameOf} />
        </div>
        <section className="card chat">
          <div className="card-head">
            <h2>{role === 'manager' ? account + ' و' + designer : role === 'designer' ? account : designer}</h2>
            <span className="muted" title="الشات خاص، والمدير يقدر يشوفه"><Lock size={15} /> {role === 'manager' ? 'رسالتك هتوصل للاتنين' : 'للاستفسارات'}</span>
          </div>
          <ChatList chat={chat} mine={mine} nameOf={nameOf} seen={(m) => seenBy(j, m)} empty="عندك سؤال؟ اكتبه أو سجّل ريكورد." />
          <Composer key={to} write={toJob(j, to, a)} />
        </section>
      </div>
      {form && <UploadForm j={j} to={to} {...form} onClose={() => setForm(null)} />}
    </div>
  )
}
