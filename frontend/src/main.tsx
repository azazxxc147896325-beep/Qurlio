import { lazy, Suspense, useEffect, useCallback, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowRight, Link2, RefreshCw, Tag } from 'lucide-react'
import { save, ApiError, type Link, type Summary } from './api'
import { History, initialFilter } from './History'
import { remember } from './recents'
import { usePage } from './usePage'
import { Details } from './Details'
import { Overview } from './Overview'
import { Account, SessionGate, type AccountProps } from './Account'
import { ControlFields, controls } from './LinkControls'
import './style.css'

const CompareDialog = lazy(() => import('./CompareDialog'))

function App(props:AccountProps) {
  const [days, setDays] = useState(7)
  const [compare,setCompare] = useState(false)
  const [filter, update] = useState(initialFilter)
  const [revision, reload] = useState(0)
  const [edits, bumpEdits] = useState(0)
  const [selected, setSelected] = useState<Link>()
  const [summary, setSummary] = useState<Summary>()
  const { data, loading, error:failed } = usePage({...filter, revision:revision+edits})
  const refresh = useCallback(() => reload(value=>value+1), [])
  useEffect(() => {
    if (!data) return
    if (data.qrCount !== undefined) setSummary({linkCount:data.linkCount,clickCount:data.clickCount,qrCount:data.qrCount})
    if (filter.page>1 && !data.items.length) {
      update(prev=>({...prev,page:Math.max(1,Math.ceil(data.total/prev.size))}))
    }
  }, [data,filter.page])
  function choose(link?:Link) {
    setSelected(link)
    if (link) remember(link.id)
  }
  function showChart(link:Link) {
    choose(link)
    const chart = document.getElementById('overview')
    chart?.focus({preventScroll:true})
    chart?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'})
  }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [selection, select] = useState<{link: Link, created: boolean}>()
  useEffect(() => {
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [refresh])

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const originalUrl = String(fields.get('url')).trim()
    const alias = String(fields.get('alias') ?? '').trim()
    setBusy(true)
    setError('')
    try {
      const link = await save<Link>('', { originalUrl, alias, ...controls(fields) })
      form.reset()
      form.querySelector('details')?.removeAttribute('open')
      update(initialFilter)
      select({link, created: true})
      refresh()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'สร้างลิงก์ไม่สำเร็จ กรุณาลองอีกครั้ง')
    } finally { setBusy(false) }
  }
  return <>
    <header className="border-b border-slate-200 bg-white">
      <div className="wrap flex min-h-18 flex-wrap items-center justify-between gap-3 py-3">
        <img src="/qurlio-logo.png" alt="Qurlio" width="144" height="48" className="w-28 sm:w-36"/>
        <div className="ml-auto flex items-center gap-2">
          <button aria-label="รีเฟรชข้อมูล" className="flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-2 py-2 text-sm text-slate-700 hover:bg-blue-50 sm:px-3" onClick={refresh} disabled={loading}>
          <RefreshCw size={16} className={loading ? 'motion-safe:animate-spin' : ''}/> <span className="hidden sm:inline">รีเฟรชข้อมูล</span>
          </button>
          <Account {...props}/>
        </div>
      </div>
    </header>
    <main className="wrap py-6 sm:py-7">
      <section className="hero">
        <h1 className="text-3xl font-bold sm:text-4xl">ย่อลิงก์ให้แชร์ง่าย</h1>
        <p className="mt-2 text-blue-100">สร้าง QR Code และติดตามยอดคลิกในที่เดียว</p>
        <form onSubmit={create} className="mt-5 max-w-2xl">
          <div className="flex flex-col gap-2 rounded-2xl bg-white p-2 text-slate-800 shadow-lg sm:flex-row">
          <label className="flex min-w-0 grow items-center gap-3 pl-3 text-slate-500">
            <Link2/><input name="url" type="url" required maxLength={4096} aria-describedby="privacy-note" pattern="[Hh][Tt][Tt][Pp][Ss]?://.+" title="ใช้ http:// หรือ https://" placeholder="วาง URL ที่ต้องการย่อ" aria-label="URL ที่ต้องการย่อ" className="h-12 min-w-0 grow text-slate-900" readOnly={busy}/>
          </label>
          {props.user && <label className="flex min-w-0 items-center gap-2 border-t border-slate-200 px-3 text-slate-500 sm:w-48 sm:border-t-0 sm:border-l">
            <Tag size={17} className="shrink-0"/><input name="alias" maxLength={80} aria-label="ชื่อเล่นลิงก์ (ไม่บังคับ)" placeholder="ชื่อเล่น (ไม่บังคับ)" className="h-11 min-w-0 grow text-slate-900" readOnly={busy}/>
          </label>}
          <button className="action shrink-0" disabled={busy}>{busy ? 'กำลังสร้าง…' : 'ย่อลิงก์'}<ArrowRight/></button>
          </div>
          {props.user && <details className="mt-3">
            <summary className="w-fit cursor-pointer rounded-lg py-1 text-sm font-medium text-white underline-offset-4 hover:underline">ตัวเลือกขั้นสูง</summary>
            <div className="mt-2 rounded-2xl bg-white p-4"><ControlFields/></div>
          </details>}
        </form>
        <p id="privacy-note" className="mt-3 max-w-2xl text-sm text-white">{props.user ? 'ประวัติเป็นของคุณเท่านั้น ผู้ที่มีลิงก์สั้นเปิดปลายทางได้' :
          <>ประวัติผู้เยี่ยมชมอยู่ในเบราว์เซอร์นี้สูงสุด 24 ชม. <button className="font-semibold underline underline-offset-2" onClick={()=>props.open('register')}>สมัครสมาชิก</button> เพื่อเก็บลิงก์ใหม่ ตั้งชื่อ และดูสถิติเชิงลึก</>}</p>
        {error && <p role="alert" className="mt-3">{error}</p>}
      </section>
      {props.user && <Overview days={days} setDays={setDays} summary={summary} selected={selected} choose={choose} revision={revision} edits={edits}/>}
      <History member={!!props.user} compare={()=>setCompare(true)} filter={filter} update={update} data={data} error={failed} refresh={refresh}
        chart={showChart} details={link=>select({link,created:false})}
        saved={link=>{
          if (link.id===selected?.id) setSelected(link)
          bumpEdits(n=>n+1)
        }}/>
      {props.user && compare && <Suspense fallback={<p role="status">กำลังเปิดหน้าเปรียบเทียบ…</p>}>
        <CompareDialog initial={selected} period={days} revision={revision+edits} close={()=>setCompare(false)}/>
      </Suspense>}
      {selection && <Details member={!!props.user} {...selection} close={()=>select(undefined)}/>}
    </main>
  </>
}
createRoot(document.getElementById('root')!).render(
  <SessionGate dashboard={props=><App key={props.user?.id ?? 'guest'} {...props}/>}/>
)
