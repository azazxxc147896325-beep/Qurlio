import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowRight, ChartNoAxesColumn, Link2, MousePointerClick, QrCode, RefreshCw, Search } from 'lucide-react'
import { api, type Link } from './api'
import { CopyButton, Details } from './Details'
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
      setError(err instanceof Error && err.message.startsWith('กรุณา') ? err.message : 'สร้างลิงก์ไม่สำเร็จ กรุณาลองอีกครั้ง')
    } finally { setBusy(false) }
  }
  const visible = links.filter(l => [l.shortUrl,l.originalUrl].some(u => u.toLowerCase().includes(query.trim().toLowerCase())))
  const count = (n: number) => state !== 'ready' && !links.length ? '–' : n.toLocaleString()
  return <>
    <header className="border-b border-slate-200 bg-white">
      <div className="wrap flex min-h-18 flex-wrap items-center justify-between gap-3 py-3">
        <div className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <span className="grid size-9 -rotate-12 place-items-center rounded-xl bg-blue-600 text-white"><Link2 size={26} strokeWidth={2.6}/></span>Qurlio
        </div>
        <div className="flex gap-4 text-sm text-slate-600 sm:gap-7">
          <span><Link2/> <b>{count(links.length)}</b> ลิงก์</span>
          <span><MousePointerClick/> <b>{count(links.reduce((n,l) => n+l.clicks,0))}</b> คลิก</span>
        </div>
      </div>
    </header>
    <main className="wrap py-6 sm:py-10">
      <section className="hero">
        <h1 className="text-3xl font-bold sm:text-4xl">ย่อลิงก์ให้แชร์ง่าย</h1>
        <p className="mt-2 text-blue-100">สร้าง QR Code และติดตามยอดคลิกในที่เดียว</p>
        <form onSubmit={create} className="mt-6 flex max-w-2xl flex-col gap-2 rounded-2xl bg-white p-2 text-slate-800 shadow-lg sm:flex-row">
          <label className="flex min-w-0 grow items-center gap-3 pl-3 text-slate-500">
            <Link2/><input name="url" type="url" required pattern="https?://.+" title="ใช้ http:// หรือ https://" placeholder="วาง URL ที่ต้องการย่อ" aria-label="URL ที่ต้องการย่อ" className="h-12 min-w-0 grow text-slate-900" readOnly={busy}/>
          </label>
          <button className="action" disabled={busy}>{busy ? 'กำลังสร้าง…' : 'ย่อลิงก์'}<ArrowRight/></button>
        </form>
        {error && <p role="alert" className="mt-3">{error}</p>}
      </section>
      <section className="mt-9">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h2>ประวัติลิงก์</h2>
          <button className="icon" aria-label="โหลดประวัติใหม่" onClick={refresh} disabled={state==='loading'}><RefreshCw className={state==='loading' ? 'motion-safe:animate-spin' : ''}/></button>
          <label className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-500 sm:ml-auto sm:w-64">
            <Search size={17}/><input type="search" aria-label="ค้นหาลิงก์" placeholder="ค้นหาลิงก์" value={query} onChange={e=>setQuery(e.target.value)} className="min-w-0 grow text-slate-900"/>
          </label>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          {state === 'failed' && <p role="alert" className="p-5 text-center text-red-800">โหลดประวัติไม่สำเร็จ <button className="underline" onClick={refresh}>ลองอีกครั้ง</button></p>}
          {!visible.length && state !== 'failed' && <div role="status" className="px-4 py-14 text-center">
            <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-blue-50 text-blue-600"><Link2 size={30}/></div>
            <strong>{state==='loading' ? 'กำลังโหลดลิงก์…' : query ? 'ไม่พบลิงก์ที่ตรงกัน' : 'ยังไม่มีลิงก์'}</strong>
            <p className="mt-1 text-sm text-slate-600">{query ? 'ลองค้นหาด้วยคำอื่น' : state==='ready' && 'วาง URL ด้านบนเพื่อสร้างลิงก์แรก'}</p>
          </div>}
          {visible.map(link => {
            const open = () => select({link, created:false})
            return <article key={link.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-slate-100 p-4 last:border-0 sm:px-6">
              <div className="min-w-0 grow basis-full sm:basis-0">
                <a href={link.shortUrl} target="_blank" rel="noopener noreferrer" className="block truncate font-semibold text-blue-700 hover:underline">{link.shortUrl}</a>
                <p className="truncate text-sm text-slate-600" title={link.originalUrl}>{link.originalUrl}</p>
              </div>
              <time className="text-xs text-slate-500" dateTime={link.createdAt}>{date.format(new Date(link.createdAt))}</time>
              <button className="flex items-center gap-1 font-semibold text-blue-700" onClick={open}><ChartNoAxesColumn size={18}/>{link.clicks} คลิก</button>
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
