import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowRight, ChartNoAxesColumn, Link2, QrCode, RefreshCw, Search } from 'lucide-react'
import { api, ApiError, type Link } from './api'
import { CopyButton, Details } from './Details'
import { Overview } from './Overview'
import './style.css'

const date = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeZone: 'Asia/Bangkok' })

function App() {
  const [links, setLinks] = useState<Link[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [selection, select] = useState<{link: Link, created: boolean}>()
  const version = useRef(0)
  async function refresh() {
    const id = ++version.current
    setState('loading')
    try {
      const items = await api<Link[]>()
      if (id !== version.current) return
      setLinks(items)
      setState('ready')
    } catch { if (id === version.current) setState('failed') }
  }
  useEffect(() => {
    refresh()
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [])

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const url = String(new FormData(form).get('url')).trim()
    setBusy(true)
    setError('')
    try {
      const link = await api<Link>('', url)
      form.reset()
      setQuery('')
      select({link, created: true})
      refresh()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'สร้างลิงก์ไม่สำเร็จ กรุณาลองอีกครั้ง')
    } finally { setBusy(false) }
  }
  const visible = links.filter(l => [l.shortUrl,l.originalUrl].some(u => u.toLowerCase().includes(query.trim().toLowerCase())))
  return <>
    <header className="border-b border-slate-200 bg-white">
      <div className="wrap flex min-h-18 flex-wrap items-center justify-between gap-3 py-3">
        <div className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <span className="grid size-9 -rotate-12 place-items-center rounded-xl bg-blue-600 text-white"><Link2 size={26} strokeWidth={2.6}/></span>Qurlio
        </div>
        <button className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:bg-blue-50" onClick={refresh} disabled={state==='loading'}>
          <RefreshCw size={16} className={state==='loading' ? 'motion-safe:animate-spin' : ''}/> รีเฟรชข้อมูล
        </button>
      </div>
    </header>
    <main className="wrap py-6 sm:py-7">
      <section className="hero">
        <h1 className="text-3xl font-bold sm:text-4xl">ย่อลิงก์ให้แชร์ง่าย</h1>
        <p className="mt-2 text-blue-100">สร้าง QR Code และติดตามยอดคลิกในที่เดียว</p>
        <form onSubmit={create} className="mt-5 flex max-w-2xl flex-col gap-2 rounded-2xl bg-white p-2 text-slate-800 shadow-lg sm:flex-row">
          <label className="flex min-w-0 grow items-center gap-3 pl-3 text-slate-500">
            <Link2/><input name="url" type="url" required maxLength={4096} aria-describedby="privacy-note" pattern="[Hh][Tt][Tt][Pp][Ss]?://.+" title="ใช้ http:// หรือ https://" placeholder="วาง URL ที่ต้องการย่อ" aria-label="URL ที่ต้องการย่อ" className="h-12 min-w-0 grow text-slate-900" readOnly={busy}/>
          </label>
          <button className="action" disabled={busy}>{busy ? 'กำลังสร้าง…' : 'ย่อลิงก์'}<ArrowRight/></button>
        </form>
        <p id="privacy-note" className="mt-3 max-w-2xl text-sm text-white">ทุกคนดูประวัติลิงก์ได้ โปรดอย่าใส่ลิงก์ส่วนตัวหรือลิงก์ที่มีรหัสเข้าถึง</p>
        {error && <p role="alert" className="mt-3">{error}</p>}
      </section>
      <Overview links={links} ready={state==='ready'}/>
      <section className="mt-7">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h2>ประวัติลิงก์</h2>
          <label className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-500 sm:ml-auto sm:w-64">
            <Search size={17}/><input name="search" type="search" aria-label="ค้นหาลิงก์" placeholder="ค้นหาลิงก์" value={query} onChange={e=>setQuery(e.target.value)} className="min-w-0 grow text-slate-900"/>
          </label>
        </div>
        <div className="panel">
          {!!visible.length && <div className="history-row hidden rounded-t-2xl border-b border-slate-200 bg-slate-50 text-sm font-medium text-slate-600 md:grid">
            <span>ลิงก์สั้นและปลายทาง</span><span>วันที่สร้าง</span><span>ยอดคลิก</span><span className="text-center">จัดการ</span>
          </div>}
          {state === 'failed' && <p role="alert" className="p-5 text-center text-red-800">โหลดประวัติไม่สำเร็จ <button className="underline" onClick={refresh}>ลองอีกครั้ง</button></p>}
          {!visible.length && state !== 'failed' && <div role="status" className="px-4 py-14 text-center">
            <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-blue-50 text-blue-600"><Link2 size={30}/></div>
            <strong>{state==='loading' ? 'กำลังโหลดลิงก์…' : query ? 'ไม่พบลิงก์ที่ตรงกัน' : 'ยังไม่มีลิงก์'}</strong>
            <p className="mt-1 text-sm text-slate-600">{query ? 'ลองค้นหาด้วยคำอื่น' : state==='ready' && 'วาง URL ด้านบนเพื่อสร้างลิงก์แรก'}</p>
          </div>}
          {visible.map(link => {
            const open = () => select({link, created:false})
            return <article key={link.id} className="history-row flex flex-wrap border-b border-slate-100 last:border-0 md:grid">
              <div className="min-w-0 grow basis-full">
                <a href={link.shortUrl} target="_blank" rel="noopener noreferrer" className="block truncate font-semibold text-blue-700 hover:underline">{link.shortUrl}</a>
                <p className="mt-1 truncate text-sm text-slate-600" title={link.originalUrl}>{link.originalUrl}</p>
              </div>
              <time className="text-sm text-slate-600" dateTime={link.createdAt}>{date.format(new Date(link.createdAt))}</time>
              <button className="flex w-fit items-center gap-1 rounded-lg bg-blue-50 px-2 py-1 text-sm font-semibold text-blue-700 hover:bg-blue-100" onClick={open}><ChartNoAxesColumn size={18}/>{link.clicks} คลิก</button>
              <div className="ml-auto flex gap-1"><CopyButton url={link.shortUrl}/><button className="icon" title="QR และสถิติ" aria-label={'QR และสถิติ ' + link.shortUrl} onClick={open}><QrCode/></button></div>
            </article>
          })}
        </div>
      </section>
      {selection && <Details {...selection} close={()=>{select(undefined); refresh()}}/>}
    </main>
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
