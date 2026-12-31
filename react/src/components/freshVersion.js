// لو اترفعت نسخة جديدة والصفحة مفتوحة من قبلها، بتتحدّث لوحدها أول ما المستخدم يرجعلها.
// من غير كده شاشتين على نسختين مختلفتين بيعرضوا نفس البيانات بشكل مختلف
const bundle = (html) => html.match(/assets\/index-[\w-]+\.js/)?.[0]
const mine = bundle(document.documentElement.innerHTML)
const writing = () => document.querySelector('dialog[open], .chat-rec, .picks') || [...document.querySelectorAll('textarea')].some((t) => t.value)

async function check() {
  if (document.hidden || writing()) return
  const now = await fetch(location.pathname + location.search, { cache: 'reload' }).then((r) => (r.ok ? r.text() : '')).then(bundle, () => '')
  if (!now || now === mine || sessionStorage.updatedTo === now || writing()) return
  sessionStorage.updatedTo = now // مرة واحدة لكل نسخة
  location.reload()
}
export function keepFresh() {
  if (!mine) return // تشغيل محلي
  document.addEventListener('visibilitychange', check)
  setInterval(check, 5 * 60000)
}
