// أمر شغل جديد مباشر (بيروح للأكاونت مانجر يوجّهه) أو تعديل بياناته
import { useApp } from '../../data/AppContext'
import { Field, FormModal, NumberField, Select, TextArea } from '../../components/ui'
import { PRIORITIES, coordinator, createJob, editJob } from '../../logic/jobs'
import { day, unique } from '../../logic/util'

export default function JobForm({ job, onClose }) {
  const { data, a, commit } = useApp()
  const [, w, h] = /([\d.]+)\s*×\s*([\d.]+)/.exec(job?.size || '') || []
  return (
    <FormModal title={job ? 'تعديل بيانات الأمر · ' + job.code : 'أمر شغل جديد'} narrow={false} submitLabel={job ? 'حفظ التعديلات' : 'إنشاء الأمر'} onClose={onClose}
      onSubmit={(f) => commit((d) => (job ? editJob(d, job.id, a.user, f) : createJob(d, a.user, f)), job ? 'تم تعديل أمر الشغل' : 'تم إنشاء أمر الشغل')}>
      {!job && <p className="full notice">الأمر هيوصل إلى <b>{coordinator(data)}</b> توجّهه للقسم المناسب.</p>}
      <datalist id="jf-clients">{unique([...data.contacts.map((c) => c.name), ...data.jobs.map((j) => j.client)]).map((c) => <option key={c} value={c} />)}</datalist>
      <datalist id="jf-materials">{unique(data.materials.map((m) => m.name)).map((m) => <option key={m} value={m} />)}</datalist>
      <Field label="اسم الشغلانة" name="title" required defaultValue={job?.title} />
      <Field label="العميل" name="client" list="jf-clients" required defaultValue={job?.client} />
      {!job && data.services.length > 0 && <Select label="نوع الشغل" name="svc" options={data.services.map((s) => ({ value: s.id, label: s.name }))} />}
      {!job && <NumberField label="الكمية" name="quantity" step="1" min="1" required defaultValue={1} />}
      <NumberField label="العرض (سم)" name="w" required defaultValue={w || ''} />
      <NumberField label="الطول (سم)" name="h" required defaultValue={h || ''} />
      <Field label="الخامة" name="material" list="jf-materials" defaultValue={job?.material} />
      <Field label="ميعاد التسليم" name="due" type="date" required defaultValue={job?.due || day(3)} />
      <Select label="الأولوية" name="priority" options={PRIORITIES} defaultValue={job?.priority} />
      <Field label="عنوان التسليم" name="address" defaultValue={job?.address} />
      <TextArea label="مواصفات وملاحظات" name="notes" maxLength={2000} defaultValue={job?.notes} />
    </FormModal>
  )
}
