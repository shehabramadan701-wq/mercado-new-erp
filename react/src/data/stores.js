// المخزنين: النظام الرئيسي والمعرض (كل واحد ليه بياناته)
import { createStore } from './store'
import { MAIN_KEY, SHOWROOM_KEY, sampleMain, emptyShowroom, upgradeMain, upgradeShowroom } from './seed'

export const mainStore = createStore(MAIN_KEY, sampleMain, upgradeMain)
export const showroomStore = createStore(SHOWROOM_KEY, emptyShowroom, upgradeShowroom)

// المستخدم الحالي على الجهاز ده
const USER_KEY = 'mercado-user'
export const getUser = () => localStorage.getItem(USER_KEY) || ''
export const setUser = (name) => (name ? localStorage.setItem(USER_KEY, name) : localStorage.removeItem(USER_KEY))
