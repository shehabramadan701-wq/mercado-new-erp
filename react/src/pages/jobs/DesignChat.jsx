// شات التصميم جوّه أمر الشغل: أسماء والمصمم اللي ماسك الشغل، بالصور والملفات والريكوردات
import { useCallback, useEffect, useRef, useState } from 'react'
import { Download, FileText, Lock, Mic, Paperclip, Send, Square, Trash2, X } from 'lucide-react'
import { useApp } from '../../data/AppContext'
import { Modal, Tabs } from '../../components/ui'
import { showError } from '../../components/ErrorAlert'
import { getFile, removeFiles, saveFiles } from '../../data/files'
import { CLIENT_KINDS, KINDS, WORK_KINDS, clientBrief, designerOf, forwardBrief, kindsFor, markSeen, messagesOf, sendMessage, threadsOf, unreadOf } from '../../logic/chat'
import { coordinator } from '../../logic/jobs'

const HINTS = {
  msg: 'اكتب رسالة…', photos: 'ضيف صور العميل، ولو عايز اكتب عليها حاجة…', ref: 'ضيف صورة الريفرنس أو حط اللينك…',
  notes: 'اكتب ملاحظات العميل زي ما بعتها على الواتساب…', ask: 'العميل عايز يشوف بروفة؟ اكتب المطلوب فيها…',
  proof: 'ضيف صورة البروفة، ولو في ملاحظة اكتبها…', final: 'ضيف ملف التصميم النهائي…',
}
const timeOf = (iso) => new Date(iso).toLocaleString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
const isPicture = (f) => /^image\/(png|jpeg|webp|gif)$/.test(f.type)
const isSound = (f) => /^audio\//.test(f.type)
const sizeOf = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB')

function ChatFile({ file }) {
  const [url, setUrl] = useState()
  const [big, setBig] = useState(false)
  useEffect(() => {
    let made
    let off = false
    getFile(file.id).then((blob) => { if (!off) setUrl(blob ? (made = URL.createObjectURL(blob)) : '') }, () => !off && setUrl(''))
    return () => { off = true; if (made) URL.revokeObjectURL(made) }
  }, [file.id])
  if (url === undefined) return <span className="chat-file muted">بيحمّل…</span>
  if (!url) return <span className="chat-file muted"><FileText size={18} /> {file.name} · الملف مش على الجهاز ده</span>
  const save = <a className="btn sm" href={url} download={file.name}><Download size={16} /> تنزيل</a>
  if (isSound(file)) return <span className="chat-sound"><audio controls src={url} />{save}</span>
  if (!isPicture(file)) return <span className="chat-file"><FileText size={20} /><span className="grow"><b>{file.name}</b><small>{sizeOf(file.size)}</small></span>{save}</span>
  return (
    <figure className="chat-pic">
      <button type="button" onClick={() => setBig(true)} aria-label={'تكبير ' + file.name}><img src={url} alt={file.name} /></button>
      {save}
      {big && <Modal title={file.name} onClose={() => setBig(false)}><img className="chat-big" src={url} alt={file.name} /><div className="actions">{save}</div></Modal>}
    </figure>
  )
}

// تسجيل صوت من المايك
function useRecorder(onDone) {
  const [seconds, setSeconds] = useState(-1) // -1 = مش بيسجّل
  const live = useRef(null)
  const stop = useCallback((keep) => { if (live.current) { live.current.keep = keep; live.current.recorder.stop() } }, [])
  useEffect(() => () => stop(false), [stop])
  async function start() {
    let stream
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }) } catch { return showError('المايك مقفول. اسمح للموقع باستخدام المايك من المتصفح وجرّب تاني.') }
    const recorder = new MediaRecorder(stream)
    const parts = []
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000)
    live.current = { recorder, keep: false }
    recorder.ondataavailable = (e) => parts.push(e.data)
    recorder.onstop = () => {
      clearInterval(timer)
      stream.getTracks().forEach((t) => t.stop())
      const type = recorder.mimeType.split(';')[0] || 'audio/webm'
      if (live.current.keep && parts.length) onDone(new File(parts, 'ريكورد-' + new Date().toTimeString().slice(0, 5).replace(':', '-') + '.' + type.split('/')[1], { type }))
      live.current = null
      setSeconds(-1)
    }
    recorder.start()
    setSeconds(0)
  }
  return { seconds, start, stop }
}

export function PickedFiles({ files, onChange }) {
  if (!files.length) return null
  return <div className="chat-picked">{files.map((f, k) => <span key={k}>{f.name} <small>{sizeOf(f.size)}</small><button type="button" aria-label={'شيل ' + f.name} onClick={() => onChange(files.filter((x) => x !== f))}><X size={14} /></button></span>)}</div>
}

function Composer({ j, role, to }) {
  const { a, commit } = useApp()
  const [kind, setKind] = useState('msg')
  const [text, setText] = useState('')
  const [files, setFiles] = useState([])
  const [busy, setBusy] = useState(false)
  const add = (list) => setFiles((old) => [...old, ...list])
  const mic = useRecorder((f) => add([f]))
  const recording = mic.seconds >= 0

  async function send(e) {
    e?.preventDefault()
    if (busy || recording) return
    setBusy(true)
    let saved = []
    try {
      saved = files.length ? await saveFiles(files) : []
      commit((d) => sendMessage(d, d.jobs.find((x) => x.id === j.id), a, { to, kind, text: text.trim(), files: saved }))
      setText(''); setFiles([]); setKind('msg')
    } catch (err) {
      if (saved.length) removeFiles(saved.map((f) => f.id)).catch(() => {})
      showError(err.message)
    }
    setBusy(false)
  }

  return (
    <form className="chat-send" onSubmit={send}>
      <div className="chat-kinds" role="group" aria-label="نوع الرسالة">
        {kindsFor(role).map((k) => <button type="button" key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{KINDS[k]}</button>)}
      </div>
      <textarea rows={2} maxLength={4000} placeholder={HINTS[kind]} aria-label="الرسالة" value={text} onChange={(e) => setText(e.target.value)}
        onPaste={(e) => { const list = [...e.clipboardData.files]; if (list.length) { e.preventDefault(); add(list) } }}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) send(e) }} />
      <PickedFiles files={files} onChange={setFiles} />
      <div className="chat-tools">
        {recording ? (
          <>
            <button type="button" className="danger" onClick={() => mic.stop(false)}><Trash2 size={18} /> إلغاء</button>
            <span className="chat-rec"><i /> بيسجّل <bdi>{Math.floor(mic.seconds / 60)}:{String(mic.seconds % 60).padStart(2, '0')}</bdi></span>
            <button type="button" className="primary" onClick={() => mic.stop(true)}><Square size={16} /> خلصت</button>
          </>
        ) : (
          <>
            <label className="btn"><Paperclip size={18} /> صور وملفات<input type="file" multiple hidden onChange={(e) => { add([...e.target.files]); e.target.value = '' }} /></label>
            <button type="button" onClick={mic.start}><Mic size={18} /> ريكورد</button>
            <span className="grow" />
            <button className="primary" disabled={busy || (!text.trim() && !files.length && kind !== 'ask')}><Send size={18} /> {busy ? 'بيتبعت…' : 'إرسال'}</button>
          </>
        )}
      </div>
    </form>
  )
}

const VIEWS = { all: ['الكل', () => true], client: ['من العميل', (m) => CLIENT_KINDS.includes(m.kind)], work: ['شغل المصمم', (m) => WORK_KINDS.includes(m.kind)] }

export default function DesignChat({ j }) {
  const { data, a, save, commit } = useApp()
  const [picked, setPicked] = useState(null)
  const [view, setView] = useState('all')
  const box = useRef(null)
  const role = a.chatAs(j)
  const now = designerOf(j)
  const threads = threadsOf(j, a)
  const to = threads.includes(picked) ? picked : threads.includes(now) ? now : threads[0]
  const all = messagesOf(j).filter((m) => m.to === to)
  const list = all.filter(VIEWS[view][1])
  const unread = role ? unreadOf(j, a, [to]) : 0
  const nameOf = (name) => data.staff.find((p) => p.name === name)?.displayName || name

  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight }, [all.length, to, view])
  useEffect(() => {
    if (!unread) return
    const mark = () => { if (!document.hidden) try { commit((d) => markSeen(d.jobs.find((x) => x.id === j.id), a, to)) } catch { /* مفيش مساحة: الرسالة تفضل جديدة */ } }
    mark()
    document.addEventListener('visibilitychange', mark)
    return () => document.removeEventListener('visibilitychange', mark)
  }, [unread, to, j.id, a, commit])

  if (!role) {
    const wait = a.canDesign() && a.canTake(j)
    return wait ? <p className="notice">استلم الشغل الأول عشان تشوف المطلوب وتفتح الشات.</p> : null
  }
  const brief = role === 'account' && to && to === now && !all.length ? clientBrief(j, to).length : 0
  const other = role === 'designer' ? nameOf(coordinator(data)) : to ? nameOf(to) : 'المصمم اللي هيستلم'

  return (
    <section className="card chat">
      <div className="card-head">
        <h2>{role === 'viewer' ? 'شات ' + nameOf(coordinator(data)) + ' مع ' + other : 'الشات مع ' + other}</h2>
        <span className="muted"><Lock size={15} /> {role === 'viewer' ? 'مشاهدة بس' : 'خاص بينكم، والمدير يقدر يشوفه'}</span>
      </div>
      {threads.length > 1 && <Tabs tabs={threads.map((t) => [t, (t ? nameOf(t) : 'اللي هيستلم') + (t && t === now ? ' · معاه الشغل' : '')])} value={to} onChange={setPicked} />}
      {all.some((m) => m.kind !== 'msg') && (
        <div className="chat-view" role="group" aria-label="عرض">
          {Object.entries(VIEWS).map(([k, [label, test]]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)}>{label} <span>{all.filter(test).length}</span></button>)}
        </div>
      )}
      <div className="chat-list" ref={box}>
        {list.map((m) => (
          <article key={m.id} className={(role === 'viewer' ? m.role === 'account' : m.by === a.user) ? 'mine' : ''}>
            <header><b>{nameOf(m.by)}</b>{m.kind !== 'msg' && <span className={'badge ' + (WORK_KINDS.includes(m.kind) ? 'ok' : 'warn')}>{KINDS[m.kind]}</span>}</header>
            {m.text && <p dir="auto">{m.text}</p>}
            {m.files.length > 0 && <div className="chat-files">{m.files.map((f) => <ChatFile key={f.id} file={f} />)}</div>}
            <small>{timeOf(m.at)}</small>
          </article>
        ))}
        {!list.length && <p className="empty">{role === 'viewer' ? 'لسه مفيش رسايل.' : 'لسه مفيش رسايل. ابعت أول رسالة من تحت.'}</p>}
      </div>
      {brief > 0 && <div className="notice row"><span className="grow">مطلوب العميل عند المصمم اللي قبله.</span><button className="sm" onClick={() => save((d) => forwardBrief(d.jobs.find((x) => x.id === j.id), a, to), 'اتبعت مطلوب العميل')}>ابعته إلى {nameOf(to)} ({brief})</button></div>}
      {role !== 'viewer' && <Composer key={to} j={j} role={role} to={to} />}
    </section>
  )
}
