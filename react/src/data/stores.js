// المخزنين: النظام الرئيسي والمعرض (كل واحد ليه بياناته)
import { createStore } from './store'
import { MAIN_KEY, SHOWROOM_KEY, sampleMain, sampleShowroom, upgradeMain, upgradeShowroom } from './seed'
import { BOARD_KEY, sampleBoard, upgradeBoard } from './boardSeed'

export const mainStore = createStore(MAIN_KEY, sampleMain, upgradeMain)
export const showroomStore = createStore(SHOWROOM_KEY, sampleShowroom, upgradeShowroom)
export const boardStore = createStore(BOARD_KEY, sampleBoard, upgradeBoard) // لوحة متابعة الشغل

// المستخدم الحالي على الجهاز ده
const USER_KEY = 'mercado-user'
export const getUser = () => localStorage.getItem(USER_KEY) || ''
export const setUser = (name) => (name ? localStorage.setItem(USER_KEY, name) : localStorage.removeItem(USER_KEY))
