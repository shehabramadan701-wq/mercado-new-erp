// موديريتور: إدارة المنتجات والخامات في النظام الرئيسي (للحسابات والمدير)
import { useState } from 'react'
import { Tabs } from '../../components/ui'
import Catalog from './Catalog'
import Products from './Products'
import { Directory, Vendors } from './Directory'
import Transfer from './Transfer'

const TABS = [
  ['materials', 'الخامات'],
  ['products', 'المنتجات والمواصفات'],
  ['directory', 'الفئات والشركات'],
  ['vendors', 'الموردون'],
  ['opening', 'الجرد الافتتاحي'],
  ['transfer', 'نقل البيانات'],
]

export default function Moderator() {
  const [tab, setTab] = useState('materials')
  return (
    <>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {tab === 'materials' && <Catalog key="prices" mode="prices" />}
      {tab === 'products' && <Products />}
      {tab === 'directory' && <Directory />}
      {tab === 'vendors' && <Vendors />}
      {tab === 'opening' && <Catalog key="opening" mode="opening" />}
      {tab === 'transfer' && <Transfer />}
    </>
  )
}
