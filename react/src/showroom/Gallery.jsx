// مخزن المعرض جوّه النظام الرئيسي للمصمم: نفس كروت المخزن، بس بيضيف صور ومفيش أي تعديل تاني
import { useCallback } from 'react'
import { AppProvider, useApp } from '../data/AppContext'
import { showroomStore } from '../data/stores'
import Stock from './Stock'

export default function Gallery() {
  const { a, notify } = useApp()
  const accessFor = useCallback(() => a, [a])
  return <AppProvider store={showroomStore} accessFor={accessFor} notify={notify}><Stock photosOnly /></AppProvider>
}
