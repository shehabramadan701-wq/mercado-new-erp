// التنقل بين القوايم وصفحة الشغلانة: الرجوع بيرجّع القايمة بنفس البحث والفلتر والمكان
import { useEffect, useLayoutEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../data/AppContext'

const kept = new Map() // المفتاح فيه خطوة التصفح، فالدخول من القايمة الجانبية بيبدأ من الأول

export function useKept(name, initial) {
  const { a } = useApp()
  const { key, pathname } = useLocation()
  const id = [a.user, key, pathname, name].join('|')
  const [value, setValue] = useState(() => (kept.has(id) ? kept.get(id) : initial))
  useEffect(() => { kept.set(id, value) }, [id, value])
  return [value, setValue]
}

const placeOf = (user, { key, pathname }) => [user, key, pathname, 'scroll'].join('|')

// tab: التاب اللي الصفحة تفتح عليه، زي design للشات
export function useOpenJob() {
  const { a, store } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  return (id, tab) => {
    const path = '/jobs/' + store.get().jobs.find((j) => j.id === id).code
    kept.set(placeOf(a.user, location), window.scrollY)
    navigate(path + (tab ? '?tab=' + tab : ''), { replace: location.pathname === path })
  }
}

export function useScrollPlace() {
  const { a } = useApp()
  const location = useLocation()
  const place = placeOf(a.user, location)
  useLayoutEffect(() => { window.scrollTo(0, kept.get(place) || 0) }, [location.pathname]) // تغيير التاب جوه الشغلانة مايحركش الصفحة
}
