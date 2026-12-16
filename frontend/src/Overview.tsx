import { useEffect, useState } from 'react'
import { Link2, MousePointerClick } from 'lucide-react'
import { api, type Link, type Stats } from './api'

const isoDay = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Bangkok'})
const shortDay = new Intl.DateTimeFormat('th-TH', {timeZone:'Asia/Bangkok', day:'numeric', month:'short'})

function Trend({ link }: { link: Link }) {
  const [stats, setStats] = useState<Stats | null>()
  useEffect(() => {
    let current = true
    api<Stats>('/' + link.id + '/stats')
      .then(data => { if (current) setStats(data) })
      .catch(() => { if (current) setStats(null) })
    return () => { current = false }
  }, [link])
  if (!stats) return <p role="status" className="my-auto py-5 text-sm text-slate-600">
    {stats === null ? 'โหลดกราฟไม่ได้ ลองกดรีเฟรชอีกครั้ง' : 'กำลังโหลดกราฟ…'}
  </p>
  const totals = new Map(stats.daily.map(d => [d.day, d.clicks]))
  const now = Date.now()
  const week = Array.from({length:7}, (_,i) => {
    const date = new Date(now - (6-i)*86400000)
    return { label: shortDay.format(date), value: totals.get(isoDay.format(date)) ?? 0 }
  })
  const max = Math.max(1, ...week.map(d => d.value))
  return <ol className="mt-3 grid grid-cols-7 text-center text-xs tabular-nums" aria-label="จำนวนคลิกรายวัน เวลาไทย">
    {week.map(({label,value}) => <li key={label} className="flex min-w-0 flex-col-reverse gap-1">
      <span className="whitespace-nowrap text-slate-600">{label}</span>
      <span aria-hidden="true" className="flex h-12 items-end justify-center border-b border-slate-100">
        <span className={'w-1/2 rounded-t-md '+(value ? 'bg-blue-600' : 'bg-slate-200')} style={{height: value ? Math.max(6,100*value/max)+'%' : 3}}/>
      </span>
      <strong className={value ? 'text-blue-700' : 'font-normal text-slate-500'}>{value.toLocaleString()}</strong>
    </li>)}
  </ol>
}

export function Overview({links, ready}: {links: Link[], ready: boolean}) {
  const [id, setId] = useState('')
  const selected = links.find(l => l.id === id) ?? links[0]
  const counts = [
    {label:'ลิงก์ทั้งหมด', icon:Link2, value:links.length, color:'bg-blue-50 text-blue-700'},
    {label:'คลิกรวมทุกลิงก์', icon:MousePointerClick, value:links.reduce((sum,l)=>sum+l.clicks,0), color:'bg-teal-50 text-teal-700'}
  ]
  return <section aria-label="ภาพรวม" className="panel mt-6 grid grid-cols-2 lg:grid-cols-[1fr_1fr_3fr]">
    {counts.map(({label,icon:Icon,value,color}) => <div key={label} className="flex flex-col justify-center p-4 first:border-r border-slate-200 sm:p-6">
      <span className={'mb-3 grid size-10 place-items-center rounded-xl '+color}><Icon size={21}/></span>
      <span className="text-sm text-slate-600">{label}</span>
      <strong className="mt-1 text-3xl tabular-nums">{ready || links.length ? value.toLocaleString() : '–'}</strong>
    </div>)}
    <div className="col-span-2 flex min-h-44 min-w-0 flex-col border-t border-slate-200 p-4 sm:px-6 lg:col-span-1 lg:border-t-0 lg:border-l">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="trend-title">ยอดคลิก 7 วันล่าสุด</h2>
        {selected && <select name="trendLink" aria-label="เลือกลิงก์สำหรับกราฟ" value={selected.id} onChange={e=>setId(e.target.value)} className="max-w-full truncate rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-sm text-slate-700 sm:max-w-64">
          {links.map(l => <option key={l.id} value={l.id}>{l.shortUrl.replace(/^https?:\/\//,'')}</option>)}
        </select>}
      </div>
      {selected ? <Trend key={selected.id} link={selected}/> : <p className="my-auto text-sm text-slate-600">{ready ? 'สร้างลิงก์แรกเพื่อดูแนวโน้มยอดคลิก' : 'ยังไม่มีข้อมูลสำหรับแสดงกราฟ'}</p>}
    </div>
  </section>
}
