// تأكيد استلام العميل: كود QR على إذن التسليم بيفتح واتساب الشركة برسالة جاهزة، ورقم الموبايل اللي بعت هو الإثبات
// الكود بيتستخدم مرة واحدة بس. لما نعمل سيرفر: نفس الكود يتسجل لوحده أول ما العميل يصوّره
import { log } from './jobs'
import { check, nowISO } from './util'

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // من غير الحروف اللي بتتلخبط
export const waNumber = (phone) => String(phone || '').replace(/\D/g, '').replace(/^00/, '').replace(/^0/, '20')
export const waLink = (phone, text) => 'https://wa.me/' + waNumber(phone) + '?text=' + encodeURIComponent(text)

export function makeReceipt(j) {
  j.receipt ??= { code: [...crypto.getRandomValues(new Uint32Array(6))].map((n) => LETTERS[n % LETTERS.length]).join('') }
}
export const receiptText = (j) => 'استلمت الشغل ' + j.code + ' كود ' + j.receipt.code
export const receiptLink = (d, j) => waLink(d.whatsapp, receiptText(j))

export function saveWhatsapp(d, a, phone) {
  check(a.can('route'), 'رقم الشركة بيكتبه المدير أو الأكاونت مانجر')
  check(/^\d{10,15}$/.test(waNumber(phone)), 'راجع رقم الواتساب')
  d.whatsapp = phone
}

// message: رسالة العميل كلها أو الكود لوحده
export function confirmReceipt(j, a, { message, phone }) {
  check(a.can('route'), 'تأكيد الاستلام للأكاونت مانجر أو المدير بس')
  const used = j.receipt?.used
  check(j.receipt, 'اطبع إذن التسليم الأول عشان الكود يطلع')
  check(!used, 'الكود ده اتستخدم قبل كده ومينفعش يتستخدم تاني')
  check(message.toUpperCase().includes(j.receipt.code), 'الكود مش بتاع الشغلانة دي. راجع رسالة العميل')
  check(/^\d{10,15}$/.test(waNumber(phone)), 'اكتب رقم الموبايل اللي بعت الرسالة')
  j.receipt.used = { at: nowISO(), phone, by: a.user }
  log(j, a.user, 'العميل أكّد الاستلام من رقم ' + phone)
}
