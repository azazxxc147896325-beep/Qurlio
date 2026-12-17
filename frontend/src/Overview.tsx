import { Audience } from './Audience'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Link2, MousePointerClick, QrCode } from 'lucide-react'
import { LinkPicker, type Selection } from './LinkPicker'
import { api, type Stats, type Summary } from './api'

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
    <div className="@container"><Audience stats={stats}/></div>
  </Suspense>
}

export function Overview({summary,selected,choose,revision,edits,days,setDays}: Selection & {days:number,setDays:(days:number)=>void,edits:number,summary?:Summary}) {
  const counts = [
    {label:'ลิงก์ทั้งหมด', icon:Link2, value:summary?.linkCount, color:'bg-blue-100 text-blue-700'},
    {label:'คลิกรวมทุกลิงก์', icon:MousePointerClick, value:summary?.clickCount, color:'bg-teal-100 text-teal-800'},
    {label:'เปิดผ่าน QR', icon:QrCode, value:summary?.qrCount, color:'bg-violet-100 text-violet-700'}
  ]
  return <section id="overview" tabIndex={-1} aria-label="ภาพรวม" className="scroll-mt-4 panel mt-6">
    <dl className="grid grid-cols-3 divide-x divide-slate-200 rounded-t-2xl border-b border-slate-200 bg-linear-to-r from-blue-50/60 via-white to-violet-50/50 py-4 sm:py-5">
      {counts.map(({label,icon:Icon,value,color}) => <div key={label} className="grid min-w-0 grid-rows-[1fr_auto] justify-items-center gap-1 px-1 text-center sm:relative sm:justify-items-start sm:pl-20 sm:text-left lg:pl-24">
        <dt className="flex flex-col items-center gap-2 text-xs font-medium text-slate-600 sm:text-sm">
          <span className={'grid size-9 place-items-center rounded-xl sm:absolute sm:top-1/2 sm:left-5 sm:size-12 sm:-translate-y-1/2 lg:left-8 '+color}><Icon size={21} aria-hidden="true"/></span>
          {label}
        </dt>
        <dd className="max-w-full text-xl font-bold tabular-nums text-slate-900 sm:text-3xl [overflow-wrap:anywhere]">{value?.toLocaleString() ?? '–'}</dd>
      </div>)}
    </dl>
    <div className="flex min-h-44 min-w-0 flex-col p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="trend-title">แนวโน้มยอดคลิก</h2>
        <div className="flex w-full flex-wrap items-center justify-between gap-2 md:ml-auto md:w-auto">
          <LinkPicker selected={selected} choose={choose} revision={revision+edits}/>
          <div role="group" aria-label="ระยะเวลาย้อนหลัง" className="flex gap-1 rounded-xl bg-slate-100 p-1">
          {[7,30,90].map(n => <button key={n} aria-pressed={days===n} onClick={()=>setDays(n)}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 aria-pressed:bg-white aria-pressed:text-blue-700 aria-pressed:shadow-sm">{n} วัน</button>)}
          </div>
        </div>
      </div>
      {selected && <div className="mt-2 flex items-center justify-between gap-2 text-sm">
        <span className="truncate text-slate-600">{selected.shortUrl}</span>
        <button className="shrink-0 font-medium text-blue-700 hover:underline" onClick={()=>choose()}>ดูทุกลิงก์</button>
      </div>}
      {summary?.linkCount===0 ? <p className="my-auto text-sm text-slate-600">สร้างลิงก์แรกเพื่อดูแนวโน้มยอดคลิก</p>
        : <Trend key={selected?.id ?? 'all'} revision={revision} id={selected?.id} days={days}/>}
    </div>
  </section>
}
