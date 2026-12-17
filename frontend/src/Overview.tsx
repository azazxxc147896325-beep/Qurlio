import { lazy, Suspense, useEffect, useState } from 'react'
import { Link2, MousePointerClick } from 'lucide-react'
import { ChartNoAxesCombined } from 'lucide-react'
import { LinkPicker, type Selection } from './LinkPicker'
import { api, type Stats } from './api'

const CompareDialog = lazy(() => import('./CompareDialog'))
const ClickChart = lazy(() => import('./ClickChart'))

function Trend({ revision, id, days }: {revision: number, id?: string, days: number}) {
  const [stats, setStats] = useState<Stats | null>()
  useEffect(() => {
    const controller = new AbortController()
    api<Stats>(id ? '/' + id + '/stats' : '/stats', {signal:controller.signal})
      .then(data => { if (!controller.signal.aborted) setStats(data) })
      .catch(() => { if (!controller.signal.aborted) setStats(null) })
    return () => controller.abort()
  }, [revision, id])
  if (stats === null) return <p role="status" className="my-auto py-5 text-sm text-slate-600">โหลดกราฟไม่ได้ ลองกดรีเฟรชอีกครั้ง</p>
  const pending = <p role="status" className="mt-3 grid min-h-[21rem] place-items-center text-sm text-slate-600 sm:min-h-[17.5625rem]">กำลังโหลดกราฟ…</p>
  if (!stats) return pending
  return <Suspense fallback={pending}>
    <ClickChart stats={stats} days={days}/>
  </Suspense>
}

export function Overview({summary,selected,choose,revision,edits}: Selection & {edits:number,summary?:{linkCount:number, clickCount:number}}) {
  const [days, setDays] = useState(7)
  const [compare,setCompare] = useState(false)
  const counts = [
    {label:'ลิงก์ทั้งหมด', icon:Link2, value:summary?.linkCount, color:'bg-blue-50 text-blue-700'},
    {label:'คลิกรวมทุกลิงก์', icon:MousePointerClick, value:summary?.clickCount, color:'bg-teal-50 text-teal-700'}
  ]
  return <section id="overview" tabIndex={-1} aria-label="ภาพรวม" className="scroll-mt-4 panel mt-6 grid grid-cols-2 lg:grid-cols-[1fr_4fr] lg:grid-rows-2">
    {counts.map(({label,icon:Icon,value,color}) => <div key={label} className="flex flex-col justify-center p-4 first:border-r border-slate-200 lg:first:border-r-0 lg:first:border-b sm:p-6">
      <span className={'mb-3 grid size-10 place-items-center rounded-xl '+color}><Icon size={21}/></span>
      <span className="text-sm text-slate-600">{label}</span>
      <strong className="mt-1 text-3xl tabular-nums">{value?.toLocaleString() ?? '–'}</strong>
    </div>)}
    <div className="col-span-2 flex min-h-44 min-w-0 flex-col border-t border-slate-200 p-4 sm:px-6 lg:col-start-2 lg:col-span-1 lg:row-start-1 lg:row-span-2 lg:border-t-0 lg:border-l">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="trend-title">แนวโน้มยอดคลิก</h2>
        <button className="flex min-h-10 items-center gap-1.5 rounded-xl bg-blue-50 px-3 text-sm font-semibold text-blue-700 hover:bg-blue-100"
          aria-haspopup="dialog" onClick={()=>setCompare(true)}><ChartNoAxesCombined size={17}/>เปรียบเทียบยอดเข้าชม</button>
        <LinkPicker selected={selected} choose={choose} revision={revision+edits}/>
        <div role="group" aria-label="ระยะเวลาย้อนหลัง" className="flex gap-1 rounded-xl bg-slate-100 p-1">
          {[7,30,90].map(n => <button key={n} aria-pressed={days===n} onClick={()=>setDays(n)}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 aria-pressed:bg-white aria-pressed:text-blue-700 aria-pressed:shadow-sm">{n} วัน</button>)}
        </div>
      </div>
      {selected && <div className="mt-2 flex items-center justify-between gap-2 text-sm">
        <span className="truncate text-slate-600">{selected.shortUrl}</span>
        <button className="shrink-0 font-medium text-blue-700 hover:underline" onClick={()=>choose()}>ดูทุกลิงก์</button>
      </div>}
      {summary?.linkCount===0 ? <p className="my-auto text-sm text-slate-600">สร้างลิงก์แรกเพื่อดูแนวโน้มยอดคลิก</p>
        : <Trend key={selected?.id ?? 'all'} revision={revision} id={selected?.id} days={days}/>}
    </div>
    {compare && <Suspense fallback={<p role="status">กำลังเปิดหน้าเปรียบเทียบ…</p>}>
      <CompareDialog initial={selected} period={days} revision={revision+edits} close={()=>setCompare(false)}/>
    </Suspense>}
  </section>
}
