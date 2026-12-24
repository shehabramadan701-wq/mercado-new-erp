// المخزن التفصيلي: الخامات والمنتجات والشركات والموردين (صلاحية «المخزن التفصيلي» أو قسم موديريتور)
import { useState } from 'react'
import { useApp } from '../../data/AppContext'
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
  const { a } = useApp()
  const tabs = TABS.filter(([k]) => (k === 'opening' ? a.can('dOpening') : k !== 'transfer' || a.any(['dExport', 'dImport'])))
  const [tab, setTab] = useState('materials')
  const [start, setStart] = useState(null) // الخامة اللي تفتح لما ندوس على شركة أو فئة أو مورد
  const openMaterials = (target) => { setStart(target); setTab('materials') }
  return (
    <>
      <Tabs tabs={tabs} value={tab} onChange={(t) => { setStart(null); setTab(t) }} />
      {tab === 'materials' && <Catalog key="prices" mode="prices" start={start} />}
      {tab === 'products' && <Products />}
      {tab === 'directory' && <Directory onOpen={openMaterials} />}
      {tab === 'vendors' && <Vendors onOpen={openMaterials} />}
      {tab === 'opening' && <Catalog key="opening" mode="opening" />}
      {tab === 'transfer' && <Transfer />}
    </>
  )
}
