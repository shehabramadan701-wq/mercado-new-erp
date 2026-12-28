// الريكورد: التسجيل من المايك، وتشغيله بموجة الصوت زي الواتساب
import { useCallback, useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { showError } from '../../components/ErrorAlert'

const BARS = 34
export const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')

// المدة وشكل الموجة من الملف نفسه (تسجيلات المتصفح مش مكتوب فيها المدة)
async function readSound(blob) {
  const sound = await new OfflineAudioContext(1, 1, 8000).decodeAudioData(await blob.arrayBuffer())
  const wave = sound.getChannelData(0)
  const step = Math.max(1, Math.floor(wave.length / BARS))
  const peaks = Array.from({ length: BARS }, (_, k) => wave.subarray(k * step, (k + 1) * step).reduce((m, v) => Math.max(m, Math.abs(v)), 0))
  const top = Math.max(...peaks) || 1
  return { secs: sound.duration, peaks: peaks.map((p) => p / top) }
}

let playing = null // تسجيل واحد بس يشتغل في نفس الوقت
export default function VoiceNote({ url, blob }) {
  const audio = useRef(null)
  const [info, setInfo] = useState({ secs: 0, peaks: Array(BARS).fill(0.3) })
  const [on, setOn] = useState(false)
  const [at, setAt] = useState(0)
  useEffect(() => {
    let off = false
    readSound(blob).then((x) => !off && setInfo(x), () => {})
    return () => { off = true }
  }, [blob])
  const toggle = () => (on ? audio.current.pause() : audio.current.play().catch(() => showError('تعذر تشغيل التسجيل')))
  const seek = (e) => {
    const box = e.currentTarget.getBoundingClientRect()
    if (info.secs) audio.current.currentTime = ((e.clientX - box.left) / box.width) * info.secs
  }
  return (
    <span className="voice" dir="ltr">
      <audio ref={audio} src={url} preload="auto"
        onPlay={() => { if (playing !== audio.current) playing?.pause(); playing = audio.current; setOn(true) }} onPause={() => setOn(false)}
        onEnded={() => { setOn(false); setAt(0) }} onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)} />
      <button type="button" onClick={toggle} aria-label={on ? 'وقف التسجيل' : 'شغّل التسجيل'}>{on ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}</button>
      <span className="voice-wave" onClick={seek}>{info.peaks.map((p, k) => <i key={k} className={at && k / BARS < at / info.secs ? 'on' : ''} style={{ height: 4 + p * 20 }} />)}</span>
      <small>{clock(at || info.secs)}</small>
    </span>
  )
}

// seconds: -1 يعني مش بيسجّل
export function useRecorder(onDone) {
  const [seconds, setSeconds] = useState(-1)
  const live = useRef(null)
  const done = useRef(onDone)
  done.current = onDone
  const stop = useCallback((keep) => { if (live.current?.recorder.state === 'recording') { live.current.keep = keep; live.current.recorder.stop() } }, [])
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
      const { keep } = live.current
      live.current = null
      setSeconds(-1)
      if (keep && parts.length) done.current(new File(parts, 'voice.' + type.split('/')[1], { type }))
    }
    recorder.start()
    setSeconds(0)
  }
  return { seconds, start, stop }
}
