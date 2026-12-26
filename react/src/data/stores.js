// المخزنين: النظام الرئيسي (وفيه كل أوامر الشغل) والمعرض
import { createStore } from './store'
import { MAIN_KEY, SHOWROOM_KEY, sampleBase, sampleShowroom, upgradeMain, upgradeShowroom } from './seed'
import { BOARD_KEY, sampleBoard, upgradeBoard } from './boardSeed'
import { DONE } from '../logic/jobs'
import { mergeBoard } from '../logic/mergeBoard'

const main = createStore(MAIN_KEY, sampleBase, upgradeMain)
export const mainStore = {
  ...main,
  replace(next) {
    main.replace(next)
    absorbBoard() // نسخة احتياطية من قبل ضم اللوحة
    sampleWaiting()
  },
}
export const showroomStore = createStore(SHOWROOM_KEY, sampleShowroom, upgradeShowroom)

// مرة واحدة: أوامر لوحة المتابعة كانت في بيانات لوحدها، فبتتضم لأوامر النظام
// النسخة القديمة بتفضل على الجهاز احتياطي (بتتمسح مع «مسح بيانات النظام»)
function absorbBoard() {
  if (main.get().boardMerged) return
  const raw = localStorage.getItem(BOARD_KEY)
  const d = structuredClone(main.get())
  try {
    const board = raw ? upgradeBoard(JSON.parse(raw)) : d.demo ? sampleBoard(sampleBase()) : { jobs: [] }
    mergeBoard(d, board, !!d.demo)
  } catch (e) {
    console.error('تعذر ضم أوامر اللوحة', e) // مفيش حاجة اتغيرت، والنسخة القديمة زي ما هي
    return
  }
  try {
    main.replace(d)
  } catch {
    // المساحة مش مكفّية للنسختين: الأوامر كلها بقت في d، فنفضّي مكان القديمة
    localStorage.removeItem(BOARD_KEY)
    try { main.replace(d) } catch (e) {
      if (raw) localStorage.setItem(BOARD_KEY, raw)
      console.error('تعذر ضم أوامر اللوحة', e)
    }
  }
}
absorbBoard()

// مرة واحدة على البيانات التجريبية: شوية أوامر تبقى مستنية استلام القسم
function sampleWaiting() {
  if (main.get().waitingReady) return
  const d = structuredClone(main.get())
  d.waitingReady = true
  if (d.demo) {
    const seen = {}
    for (const j of d.jobs) if (j.stage !== DONE && !j.waiting && (j.stage === 'جديد' || (seen[j.stage] = (seen[j.stage] || 0) + 1) % 2)) j.waiting = 'dept'
  }
  try { main.replace(d) } catch { /* مفيش مساحة: البيانات زي ما هي */ }
}
sampleWaiting()
export const forgetOldBoard = () => localStorage.removeItem(BOARD_KEY)

// المستخدم الحالي على الجهاز ده
const USER_KEY = 'mercado-user'
export const getUser = () => localStorage.getItem(USER_KEY) || ''
export const setUser = (name) => (name ? localStorage.setItem(USER_KEY, name) : localStorage.removeItem(USER_KEY))
