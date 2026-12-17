import { useEffect, useRef, useState } from 'react'
import { ChartNoAxesCombined, Check, ChevronLeft, ChevronRight, Clock3, Pencil, Search, X } from 'lucide-react'
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, titleOf, type Link } from './api'
import { channels, chartData, colors, totals, type Filter, type Report, type Source } from './comparison'
import { Favicon } from './Favicon'
import { usePage } from './usePage'

const formatTime = new Intl.DateTimeFormat('th-TH',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',
  year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})

function useReport<T>(path:string,revision:number) {
  const [result,setResult]=useState<{path:string,data?:T,error?:string}>()
  useEffect(()=>{
    const controller=new AbortController()
    api<T>(path,{signal:controller.signal}).then(data=>{
      if (!controller.signal.aborted) setResult({path,data})
    }).catch(error=>{
      if (!controller.signal.aborted) setResult({path,error:error.message})
    })
    return ()=>controller.abort()
  },[path,revision])
  return result?.path===path ? result : undefined
}

function SelectLinks({links,change,revision,show}:{links:Link[],change:(links:Link[])=>void,revision:number,show:()=>void}) {
  const [query,search]=useState('')
  const [page,setPage]=useState(1)
  const [attempt,retry]=useState(0)
  const {data,error,loading}=usePage({query,page,size:10,revision:revision+attempt})
  const remove=(link:Link)=>change(links.filter(item=>item.id!==link.id))
  return <>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <span aria-live="polite" className="font-semibold">เลือกแล้ว {links.length} จาก 5 ลิงก์</span>
      <button disabled={!links.length} className="auth-link" onClick={()=>change([])}>ล้างที่เลือก</button>
    </div>
    {links.length>0 && <div className="mb-3 flex flex-wrap gap-2">
      {links.map((link,i)=><button key={link.id} onClick={()=>remove(link)} aria-label={'นำออก '+titleOf(link)+' '+link.shortCode}
        className="flex max-w-full items-center gap-2 rounded-full bg-slate-100 px-3 py-2">
        <span className="size-2.5 shrink-0 rounded-full" style={{background:colors[i]}}/>
        <span className="max-w-40 truncate">{titleOf(link)}</span><X size={15}/></button>)}
    </div>}
    <label className="field flex items-center gap-2 bg-slate-50"><Search size={17}/>
      <input type="search" className="min-w-0 flex-1" aria-label="ค้นหาลิงก์เพื่อเปรียบเทียบ" placeholder="ค้นหาชื่อ โดเมน หรือรหัส"
        value={query} maxLength={256} onChange={e=>{search(e.target.value);setPage(1)}}/>
    </label>
    <div className="my-3 max-h-[41dvh] min-h-32 overflow-y-auto rounded-xl border border-slate-200" key={page+query}>
      {loading?<p className="p-5" role="status">กำลังโหลดรายการ…</p>:error?<button className="auth-link p-5" onClick={()=>retry(a=>a+1)}>โหลดไม่ได้ ลองอีกครั้ง</button>
        :!data?.items.length?<p role="status" className="p-5">{query?'ไม่พบลิงก์ที่ตรงกัน':'ยังไม่มีลิงก์ ลองย่อลิงก์ก่อน'}</p>
        :data.items.map(link=>{
          const checked=links.some(l=>l.id===link.id)
          const disabled=!checked && links.length>=5
          return <label key={link.id} className={'flex items-center gap-3 border-b border-slate-100 p-3 last:border-0 '+
            (disabled?'opacity-50':checked?'cursor-pointer bg-blue-50':'cursor-pointer hover:bg-slate-50')}>
            <input type="checkbox" className="size-4 shrink-0 accent-blue-600" checked={checked} disabled={disabled}
              onChange={()=>checked?remove(link):change([...links,link])}/>
            <Favicon url={link.originalUrl} size={28}/>
            <span className="min-w-0 flex-1"><strong className="block truncate">{titleOf(link)}</strong>
              <span className="block truncate text-xs text-slate-600">{new URL(link.originalUrl).hostname} · /{link.shortCode}</span></span>
          </label>
        })}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <button className="icon" aria-label="หน้าก่อนหน้า" disabled={loading||page===1} onClick={()=>setPage(page-1)}><ChevronLeft/></button>
        <span>หน้า {page} / {Math.max(1,Math.ceil((data?.total??0)/10))}</span>
        <button className="icon" aria-label="หน้าถัดไป" disabled={!data||page*10>=data.total} onClick={()=>setPage(page+1)}><ChevronRight/></button>
      </div>
      <button className="action" onClick={show} disabled={!links.length}><Check size={18}/>{links.length<2?'ดูสถิติ':'เปรียบเทียบ '+links.length+' ลิงก์'}</button>
    </div>
  </>
}

function VisitLog({link,days,filter,revision}:{link:Link,days:number,filter:Filter,revision:number}) {
  const [cursors,setCursors]=useState<string[]>([])
  const params=new URLSearchParams({days:String(days)})
  if (filter!=='all') params.set('source',filter)
  if (cursors.length) params.set('before',cursors.at(-1)!)
  const result=useReport<{items:{stamp:string,source:Source}[],next:string|null}>('/'+link.id+'/times?'+params,revision)
  const next=result?.data?.next
  return <section className="mt-4 rounded-xl border border-slate-200 p-3">
    <h3 className="flex items-center gap-2 font-semibold"><Clock3 size={17}/>เวลาเข้าชม · {channels[filter]}</h3>
    <p className="my-1 truncate text-slate-600">{titleOf(link)} · /{link.shortCode}</p>
    {!result?<p role="status">กำลังโหลดเวลา…</p>:result.error?<p role="alert">{result.error}</p>
      :!result.data?.items.length?<p className="py-4">ไม่มีการเข้าชมในช่วงนี้</p>
      :<ol className="max-h-60 overflow-y-auto" key={cursors.length}>
        {result.data.items.map(({stamp,source},i)=><li key={i} className="flex flex-wrap justify-between gap-1 border-b border-slate-100 py-2 tabular-nums">
          <time dateTime={stamp}>{formatTime.format(new Date(stamp))}</time><span>{channels[source]}</span>
        </li>)}
      </ol>}
    <div className="mt-2 flex items-center justify-between">
      <button className="auth-link py-2" disabled={!cursors.length} onClick={()=>setCursors(cursors.slice(0,-1))}>ใหม่กว่า</button>
      <span>หน้า {cursors.length+1}</span>
      <button className="auth-link py-2" disabled={!next} onClick={()=>next && setCursors([...cursors,next])}>เก่ากว่า</button>
    </div>
  </section>
}

function Results({links,days,setDays,revision}:{links:Link[],days:number,setDays:(days:number)=>void,revision:number}) {
  const [mode,setMode]=useState<'hourly'|'daily'>('hourly')
  const [filter,setFilter]=useState<Filter>('all')
  const [detail,setDetail]=useState(0)
  const [attempt,retry]=useState(0)
  const path='/compare?days='+days+'&ids='+links.map(l=>l.id).join(',')
  const report=useReport<Report>(path,revision+attempt)
  const log=useRef<HTMLDivElement>(null)
  const data=report?.data
  const points=data?chartData(data,days,mode,filter):[]
  const counts=data?.items.map(item=>totals(item.hourly))??[]
  const grouped=mode==='hourly'||days<=30
  const highest=Math.max(1,...counts.map(c=>c.all))
  return <>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
        {[7,30,90].map(n=><button key={n} className="compare-tab" aria-pressed={days===n} onClick={()=>setDays(n)}>{n} วัน</button>)}
      </div>
      <button className="auth-link" onClick={()=>retry(n=>n+1)}>รีเฟรชข้อมูล</button>
    </div>
    {!data?<p role="status" className="py-10 text-center">{report?.error??'กำลังเปรียบเทียบ…'}</p>:<>
      <p className="my-3 text-xs leading-5 text-slate-600">นับตั้งแต่เริ่มแยกช่องทาง · เวลาไทย (UTC+7) · กดชื่อลิงก์เพื่อดูเวลาแต่ละครั้ง</p>
      <div className="space-y-1">
        {links.map((link,i)=>{
          const n=counts[i]
          return <button key={link.id} aria-pressed={i===detail} onClick={()=>{
            setDetail(i);log.current?.focus({preventScroll:true});log.current?.scrollIntoView({block:'nearest'})
          }} className="grid w-full min-w-0 gap-1.5 rounded-xl border border-transparent px-3 py-2 text-left hover:bg-slate-50 aria-pressed:border-blue-200 aria-pressed:bg-blue-50/60 sm:grid-cols-[minmax(0,2fr)_3fr] sm:items-center sm:gap-5">
            <span className="flex min-w-0 items-center gap-2">
              <span className="grid size-6 shrink-0 place-items-center rounded-lg font-bold text-white" style={{background:colors[i]}}>{i+1}</span>
              <span className="min-w-0"><strong className="block truncate">{titleOf(link)}</strong><span className="text-xs text-slate-600">/{link.shortCode}</span></span>
              <strong className="ml-auto tabular-nums">{n.all.toLocaleString()}</strong>
            </span>
            <span className="min-w-0">
              <span className="mb-1 flex h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                <span className="bg-blue-600" style={{width:n.link/highest*100+'%'}}/>
                <span className="bg-teal-600" style={{width:n.qr/highest*100+'%'}}/>
              </span>
              <span className="flex flex-wrap gap-x-4 text-xs tabular-nums"><span className="text-blue-700">ลิงก์ {n.link}</span><span className="text-teal-800">QR {n.qr}</span></span>
            </span>
          </button>
        })}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
          <button className="compare-tab" aria-pressed={mode==='hourly'} onClick={()=>setMode('hourly')}>รายชั่วโมง</button>
          <button className="compare-tab" aria-pressed={mode==='daily'} onClick={()=>setMode('daily')}>รายวัน</button>
        </div>
        <select className="field" aria-label="ช่องทางในกราฟและเวลาเข้าชม" value={filter} onChange={e=>setFilter(e.target.value as Filter)}>
          {Object.entries(channels).map(([id,label])=><option key={id} value={id}>{label}</option>)}
        </select>
      </div>
      <p className="mt-3 text-xs text-slate-600">{mode==='hourly'?'รวมยอดของชั่วโมงเดียวกันตลอดช่วงที่เลือก':'ยอดเปิดแต่ละวัน'} · {channels[filter]}</p>
      {!counts.some(n=>n[filter])?<p className="py-8 text-center text-slate-500">ยังไม่มียอดเปิดจากช่องทางนี้</p>:
        <div className="mt-2 min-w-0 overflow-x-auto">
          <div className="h-52" style={{minWidth:grouped?points.length*links.length*4+56:0}}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={points} barGap={1} barCategoryGap="8%" margin={{top:8,right:16,left:0,bottom:0}}>
              <CartesianGrid vertical={false} stroke="#e2e8f0"/>
              <XAxis dataKey="label" fontSize={11} minTickGap={20} tickLine={false}/>
              <YAxis width={38} fontSize={11} allowDecimals={false} axisLine={false} tickLine={false}/>
              <Tooltip contentStyle={{borderRadius:12,fontSize:12}}/>
              {links.map((link,i)=>{
                const props={dataKey:'counts.'+i,name:(i+1)+'. '+titleOf(link).slice(0,20),isAnimationActive:false}
                return grouped?<Bar key={link.id} {...props} fill={colors[i]} maxBarSize={26} radius={[2,2,0,0]}/>
                  :<Line key={link.id} {...props} stroke={colors[i]} strokeWidth={2.5} dot={false}/>
              })}
            </ComposedChart>
          </ResponsiveContainer></div>
        </div>}
      <div ref={log} tabIndex={-1}>
        <VisitLog key={detail+'-'+days+'-'+filter} link={links[detail]} days={days} filter={filter} revision={revision+attempt}/>
      </div>
      <p className="mt-3 text-xs leading-5 text-slate-600">QR นับเมื่อเปิดลิงก์จาก QR รุ่นใหม่ ส่วน QR เดิมนับเป็นลิงก์</p>
    </>}
  </>
}

export default function CompareDialog({initial,period,revision,close}:{initial?:Link,period:number,revision:number,close:()=>void}) {
  const ref=useRef<HTMLDialogElement>(null)
  const [links,change]=useState<Link[]>(initial?[initial]:[])
  const [days,setDays]=useState(period)
  const [show,setShow]=useState(false)
  useEffect(()=>{ref.current?.showModal()},[])
  useEffect(()=>{if (ref.current) ref.current.scrollTop=0},[show])
  return <dialog ref={ref} aria-labelledby="compare-title" onClose={close}
    className="m-auto max-h-[92dvh] w-[min(94vw,840px)] rounded-3xl bg-white px-4 pb-5 text-sm text-slate-900 backdrop:bg-slate-950/45 sm:px-7 sm:pb-7">
    <header className="sticky top-0 z-10 mb-4 flex flex-wrap items-center gap-2 border-b border-slate-100 bg-white py-3 sm:gap-3 sm:py-4">
      <span className="grid size-9 place-items-center rounded-xl bg-blue-50 text-blue-600 sm:size-10">
        <ChartNoAxesCombined size={21} aria-hidden="true"/>
      </span>
      <h2 id="compare-title" className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-3">
        {show && links.length===1?'สถิติการเข้าชม':'เปรียบเทียบยอดเข้าชม'}
        {show && <span className="hidden rounded-full bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-700 sm:inline">{links.length} ลิงก์</span>}
      </h2>
      {show && <div className="order-last flex w-full items-center justify-between gap-2 sm:order-none sm:w-auto">
        <span className="text-slate-600 sm:hidden">เลือกไว้ {links.length} ลิงก์</span>
        <button className="flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 font-medium text-slate-700 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
          onClick={()=>setShow(false)}><Pencil size={16} aria-hidden="true"/>แก้ไขรายการ</button>
      </div>}
      <button className="icon" aria-label="ปิดการเปรียบเทียบ" onClick={()=>ref.current?.close()}><X/></button>
    </header>
    {show?<Results links={links} days={days} setDays={setDays} revision={revision}/>
      :<SelectLinks links={links} change={change} revision={revision} show={()=>setShow(true)}/>}
  </dialog>
}
