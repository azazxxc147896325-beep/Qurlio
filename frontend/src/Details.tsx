import { Favicon } from './Favicon'
import { Audience } from './Audience'
import { LinkStatus } from './LinkControls'
import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Download, X } from 'lucide-react'
import { api, type Link, type Stats } from './api'

export function CopyButton({ url }: { url: string }) {
  const [status, setStatus] = useState('')
  useEffect(() => {
    if (!status) return
    const timer = setTimeout(() => setStatus(''), 2400)
    return () => clearTimeout(timer)
  }, [status])
  return <span className="relative">
    <button className="icon" aria-label={'คัดลอก ' + url} title="คัดลอกลิงก์" onClick={async () => {
      try {
        await navigator.clipboard.writeText(url)
        setStatus('คัดลอกแล้ว')
      } catch { setStatus('กรุณาคัดลอกด้วยตนเอง') }
    }}>{status === 'คัดลอกแล้ว' ? <Check/> : <Copy/>}</button>
    <span role="status" className="absolute right-0 bottom-full z-10 rounded bg-slate-900 px-2 py-1 text-xs text-white whitespace-nowrap empty:hidden">{status}</span>
  </span>
}

export function Details({ member, link, close, created }: { member:boolean, link: Link, close: () => void, created: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [stats, setStats] = useState<Stats | null>()
  const [failed, setFailed] = useState(false)
  const qr = '/api/urls/' + link.id + '/qr'
  useEffect(() => {
    dialog.current?.showModal()
    if (member) api<Stats>('/' + link.id + '/stats').then(setStats).catch(() => setStats(null))
  }, [link.id,member])
  const days = stats?.daily.slice(-7) ?? []
  const max = Math.max(1, ...days.map(d => d.clicks))
  return <dialog ref={dialog} onClose={close} aria-labelledby="details" className="m-auto max-h-[92dvh] w-[min(92vw,440px)] rounded-3xl p-6 text-slate-900 shadow-xl backdrop:bg-slate-950/45">
    <div className="flex items-center justify-between">
      <h2 id="details">{created ? 'สร้างลิงก์แล้ว' : 'รายละเอียดลิงก์'}</h2>
      <button className="icon" aria-label="ปิด" onClick={() => dialog.current?.close()}><X/></button>
    </div>
    <div className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-blue-50 p-2 pl-4">
      <Favicon url={link.originalUrl} size={32}/>
      <a className="break-all font-semibold text-blue-700" href={link.shortUrl} target="_blank" rel="noopener noreferrer">{link.shortUrl}</a>
      <CopyButton url={link.shortUrl}/>
    </div>
    <p className="mt-2 truncate text-sm text-slate-600" title={link.originalUrl}>{link.originalUrl}</p>
    <LinkStatus link={link}/>
    {failed ? <p role="alert">โหลด QR Code ไม่สำเร็จ</p> : <>
      <img className="mx-auto w-44" src={qr} alt="QR Code ของลิงก์สั้น" onError={() => setFailed(true)}/>
      <a download="qurlio.png" href={qr} className="action mx-auto w-fit"><Download/> ดาวน์โหลด QR</a>
    </>}
    {member && <section className="mt-6 border-t border-slate-200 pt-4">
      {stats === null ? 'โหลดสถิติไม่สำเร็จ' : !stats ? 'กำลังโหลดสถิติ…' : <>
        <strong>ยอดคลิกรวม {stats.total.toLocaleString()}</strong>
        <p className="my-2 text-sm text-slate-600">{days.length ? '7 วันล่าสุดที่มีคลิก · เวลาไทย' : 'ยังไม่มีการเปิดลิงก์'}</p>
        {days.map(d => <div key={d.day} className="flex items-center gap-3 text-sm tabular-nums">
          <time>{d.day}</time><div className="grow"><div className="h-2 rounded bg-blue-600" style={{width: d.clicks/max*100+'%'}}/></div>{d.clicks}
        </div>)}
        <Audience stats={stats}/>
      </>}
    </section>}
  </dialog>
}
