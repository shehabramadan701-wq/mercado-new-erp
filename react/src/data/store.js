// مخزن البيانات
// دلوقتي كل حاجة بتتحفظ في localStorage في المتصفح.
// لما نعمل Laravel: نغيّر read و write بس عشان يكلموا الـ API، وباقي البرنامج زي ما هو.

export function createStore(key, makeEmpty, upgrade = (d) => d) {
  const listeners = new Set()
  let data = read()

  function read() {
    const raw = localStorage.getItem(key)
    if (raw) {
      try {
        return upgrade(JSON.parse(raw))
      } catch {
        // الملف بايظ: نحتفظ بنسخة منه قبل ما نبدأ من جديد
        try { localStorage.setItem(key + '-broken-' + Date.now(), raw) } catch { /* مفيش مساحة */ }
      }
    }
    const first = upgrade(makeEmpty())
    try { localStorage.setItem(key, JSON.stringify(first)) } catch { /* مفيش مساحة */ }
    return first
  }

  function write(next) {
    localStorage.setItem(key, JSON.stringify(next)) // لو المساحة خلصت بيرمي خطأ ومفيش حاجة بتتغير
    data = next
    listeners.forEach((fn) => fn())
  }

  // لو البيانات اتغيرت من تاب تاني في نفس المتصفح
  window.addEventListener('storage', (e) => {
    if (e.key !== key) return
    data = read()
    listeners.forEach((fn) => fn())
  })

  return {
    key,
    get: () => data,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    // change بيعدّل نسخة من البيانات؛ لو حصل خطأ جوّاه مفيش أي حاجة بتتحفظ
    update(change) {
      const draft = structuredClone(data)
      change(draft)
      write(draft)
    },
    replace(next) {
      write(upgrade(next))
    },
  }
}
