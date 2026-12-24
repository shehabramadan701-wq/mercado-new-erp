// المخزنين: النظام الرئيسي والمعرض (كل واحد ليه بياناته)
import { createStore } from './store'
import { MAIN_KEY, SHOWROOM_KEY, sampleMain, sampleShowroom, upgradeMain, upgradeShowroom } from './seed'
import { BOARD_KEY, sampleBoard, upgradeBoard } from './boardSeed'
import { linkJobs } from '../logic/jobs'

export const mainStore = createStore(MAIN_KEY, sampleMain, upgradeMain)
export const showroomStore = createStore(SHOWROOM_KEY, sampleShowroom, upgradeShowroom)

// أوامر لوحة متابعة الشغل: بياناتها لوحدها، بس الموظفين دايمًا هم موظفين النظام الرئيسي
const board = createStore(BOARD_KEY, sampleBoard, upgradeBoard)
let last = {}
export const boardStore = {
  ...board,
  get() {
    const d = board.get()
    const { staff } = mainStore.get()
    if (last.d !== d || last.staff !== staff) last = { d, staff, out: { ...d, staff } }
    return last.out
  },
  subscribe(fn) {
    const stops = [board.subscribe(fn), mainStore.subscribe(fn)]
    return () => stops.forEach((stop) => stop())
  },
  update: (change) => board.update((d) => { d.staff = structuredClone(mainStore.get().staff); change(d) }),
}
linkJobs(() => [...mainStore.get().jobs, ...board.get().jobs])

// المستخدم الحالي على الجهاز ده
const USER_KEY = 'mercado-user'
export const getUser = () => localStorage.getItem(USER_KEY) || ''
export const setUser = (name) => (name ? localStorage.setItem(USER_KEY, name) : localStorage.removeItem(USER_KEY))
