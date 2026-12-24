// نقل الدليل (الخامات، المنتجات، الفئات، الموردين، الأسعار، الأرصدة) بملف
import { useState } from 'react'
import { Can, useApp } from '../../data/AppContext'
import { Card, Check } from '../../components/ui'
import { matName } from '../../logic/inventory'
import { exportCatalog, importPlan } from '../../logic/catalog'
import { day, download, readForm } from '../../logic/util'

function Export() {
  const { data, notify } = useApp()
  const mats = data.materials.filter((m) => m.inv)
  return (
    <form onSubmit={(e) => {
      e.preventDefault()
      const f = readForm(e.currentTarget)
      const out = exportCatalog(data, { ...f, materials: f.materials || [], products: f.products || [] })
      if (!out.materials.length && !out.products.length && !out.families.length && !out.vendors.length) return notify('اختار حاجة تصدّرها', 'bad')
      download('Mercado-catalog-' + day() + '.json', JSON.stringify(out))
    }}>
      <details>
        <summary>الخامات ({mats.length})</summary>
        <div className="form">{mats.map((m) => <label className="check" key={m.id}><input type="checkbox" name="materials[]" value={m.id} defaultChecked /> {matName(m)}</label>)}</div>
      </details>
      <details>
        <summary>المنتجات ({data.services.length})</summary>
        <div className="form">{data.services.map((s) => <label className="check" key={s.id}><input type="checkbox" name="products[]" value={s.id} defaultChecked /> {s.name}</label>)}</div>
      </details>
      <div className="form">
        <Check label="الفئات والشركات المصنّعة" name="directory" defaultChecked />
        <Check label="الموردون" name="vendors" defaultChecked />
        <Check label="الأسعار (تكلفة وبيع)" name="prices" />
        <Check label="الأرصدة الحالية" name="stock" />
      </div>
      <p className="hint">المنتج بياخد معاه الخامات المربوطة بيه تلقائيًا. الوحدات المحجوزة أو في عهدة أمر شغل مش بتتنقل.</p>
      <div className="actions"><button className="primary">تصدير ملف النقل</button></div>
    </form>
  )
}

function Import() {
  const { data, a, commit, notify } = useApp()
  const [file, setFile] = useState(null) // {name, payload, plan}

  async function pick(e) {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    try {
      const payload = JSON.parse(await f.text())
      setFile({ name: f.name, payload, plan: importPlan(data, payload) })
    } catch (err) {
      notify(err instanceof SyntaxError ? 'الملف مش JSON صحيح' : err.message, 'bad')
    }
  }

  if (!file)
    return (
      <label className="btn">اختار ملف نقل (JSON)<input type="file" hidden accept=".json,application/json" onChange={pick} /></label>
    )

  const { counts, lines, existingProducts, prices } = file.plan
  return (
    <form onSubmit={(e) => {
      e.preventDefault()
      const checked = readForm(e.currentTarget)
      try {
        commit((d) => importPlan(d, file.payload).commit(d, checked, a.user), 'تم استيراد الدليل')
        setFile(null)
      } catch (err) {
        notify(err.message, 'bad')
      }
    }}>
      <p><b>{file.name}</b></p>
      <div className="tiles">
        <div className="tile"><span>خامات جديدة</span><strong>{counts.materials}</strong></div>
        <div className="tile"><span>منتجات جديدة</span><strong>{counts.products}</strong></div>
        <div className="tile"><span>فئات / شركات / موردين</span><strong>{counts.families} / {counts.makers} / {counts.vendors}</strong></div>
        <div className="tile"><span>أرصدة</span><strong>{counts.lots}{counts.blocked ? ' · تخطي ' + counts.blocked : ''}</strong></div>
      </div>
      <details>
        <summary>مراجعة التفاصيل ({lines.length})</summary>
        <ul className="history">{lines.map((l, k) => <li key={k}>{l}</li>)}</ul>
      </details>
      <div className="form">
        {prices && <Check label="استبدال أسعار الخامات والمنتجات الموجودة" name="replacePrices" />}
        {existingProducts > 0 && <Check label={'تحديث مواصفات ' + existingProducts + ' منتج موجود'} name="replaceProducts" />}
        {counts.lots > 0 && <Check label="تسجيل الأرصدة كرصيد افتتاحي" name="postStock" defaultChecked />}
      </div>
      <div className="actions">
        <button className="primary">تأكيد الاستيراد</button>
        <button type="button" onClick={() => setFile(null)}>إلغاء</button>
      </div>
    </form>
  )
}

export default function Transfer() {
  return (
    <>
      <Can k="dExport"><Card title="تصدير الدليل">
        <Export />
      </Card></Can>
      <Can k="dImport"><Card title="استيراد دليل">
        <p className="hint">الاستيراد بيضيف الجديد بس؛ المطابق مش بيتكرر، ومفيش حاجة بتتمسح.</p>
        <Import />
      </Card></Can>
    </>
  )
}
