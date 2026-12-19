// اختيار المستخدم (نسخة المتصفح)
// الدخول بكلمة سر هيتفعل لما نربط Laravel وقاعدة البيانات.
import { UserRound } from 'lucide-react'
import { staffLabel } from '../logic/access'

export default function Login({ staff, onPick }) {
  return (
    <main className="login">
      <section className="card">
        <h1>ميركادو</h1>
        <p className="muted">اختار اسمك عشان تبدأ</p>
        <div className="people">
          {staff.map((p) => (
            <button key={p.name} onClick={() => onPick(p.name)}>
              <span>{staffLabel(p)}</span>
              <UserRound size={22} />
            </button>
          ))}
        </div>
        <p className="hint" style={{ marginTop: 16 }}>
          النسخة دي بتحفظ على الجهاز ده بس. الدخول بكلمة سر هيكون في نسخة السيرفر.
        </p>
      </section>
    </main>
  )
}
