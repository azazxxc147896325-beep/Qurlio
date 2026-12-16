import { lazy, Suspense, useEffect, useState } from 'react'
import { Link2, MousePointerClick } from 'lucide-react'
import { api, type Link, type Stats } from './api'

const ClickChart = lazy(() => import('./ClickChart'))

function Trend({ links, id, days }: {links: Link[], id: string, days: number}) {
  const [stats, setStats] = useState<Stats | null>()
  useEffect(() => {
    let current = true
    const target = id || (links.length === 1 ? links[0].id : '')
    api<Stats>(target ? '/' + target + '/stats' : '/stats')
      .then(data => { if (current) setStats(data) })
      .catch(() => { if (current) setStats(null) })
    return () => { current = false }
  }, [links, id])
  if (!stats) return <p role="status" className="my-auto py-5 text-sm text-slate-600">
    {stats === null ? 'โหลดกราฟไม่ได้ ลองกดรีเฟรชอีกครั้ง' : 'กำลังโหลดกราฟ…'}
  </p>
  return <Suspense fallback={<p role="status">กำลังโหลดกราฟ…</p>}>
    <ClickChart stats={stats} days={days}/>
  </Suspense>
}

export function Overview({links, ready}: {links: Link[], ready: boolean}) {
  const [id, setId] = useState('')
  const [days, setDays] = useState(7)
  const selected = links.some(l => l.id === id) ? id : ''
  const counts = [
    {label:'ลิงก์ทั้งหมด', icon:Link2, value:links.length, color:'bg-blue-50 text-blue-700'},
    {label:'คลิกรวมทุกลิงก์', icon:MousePointerClick, value:links.reduce((sum,l)=>sum+l.clicks,0), color:'bg-teal-50 text-teal-700'}
  ]
  return <section aria-label="ภาพรวม" className="panel mt-6 grid grid-cols-2 lg:grid-cols-[1fr_4fr] lg:grid-rows-2">
    {counts.map(({label,icon:Icon,value,color}) => <div key={label} className="flex flex-col justify-center p-4 first:border-r border-slate-200 lg:first:border-r-0 lg:first:border-b sm:p-6">
      <span className={'mb-3 grid size-10 place-items-center rounded-xl '+color}><Icon size={21}/></span>
      <span className="text-sm text-slate-600">{label}</span>
      <strong className="mt-1 text-3xl tabular-nums">{ready || links.length ? value.toLocaleString() : '–'}</strong>
    </div>)}
    <div className="col-span-2 flex min-h-44 min-w-0 flex-col border-t border-slate-200 p-4 sm:px-6 lg:col-start-2 lg:col-span-1 lg:row-start-1 lg:row-span-2 lg:border-t-0 lg:border-l">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="trend-title">แนวโน้มยอดคลิก</h2>
        <select name="trendLink" aria-label="เลือกลิงก์สำหรับกราฟ" value={selected} onChange={e=>setId(e.target.value)} className="max-w-full truncate rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-sm text-slate-700 sm:max-w-64">
          <option value="">ทุกลิงก์</option>
          {links.map(l => <option key={l.id} value={l.id}>{l.shortUrl.replace(/^https?:\/\//,'')}</option>)}
        </select>
        <div role="group" aria-label="ระยะเวลาย้อนหลัง" className="flex gap-1 rounded-xl bg-slate-100 p-1">
          {[7,30,90].map(n => <button key={n} aria-pressed={days===n} onClick={()=>setDays(n)}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 aria-pressed:bg-white aria-pressed:text-blue-700 aria-pressed:shadow-sm">{n} วัน</button>)}
        </div>
      </div>
      {links.length ? <Trend key={selected} links={links} id={selected} days={days}/> : <p className="my-auto text-sm text-slate-600">{ready ? 'สร้างลิงก์แรกเพื่อดูแนวโน้มยอดคลิก' : 'ยังไม่มีข้อมูลสำหรับแสดงกราฟ'}</p>}
    </div>
  </section>
}
