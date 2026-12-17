import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CalendarClock, Gauge, X } from 'lucide-react'
import { api, ApiError, type Link } from './api'

const thaiTime = new Intl.DateTimeFormat('th-TH',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Bangkok'})

export function controls(fields:FormData) {
  const expiry = fields.get('expiresAt')
  const maximum = fields.get('maxVisits')
  const code = String(fields.get('customCode') ?? '').trim()
  return {
    ...(code ? {customCode:code} : {}),
    expiresAt:expiry ? new Date(expiry+':00+07:00').toISOString() : null,
    maxVisits:maximum ? Number(maximum) : null
  }
}

export function ControlFields({link}:{link?:Link}) {
  const local = link?.expiresAt ? new Date(Date.parse(link.expiresAt)+7*3600000).toISOString().slice(0,16) : ''
  return <div className={'grid min-w-0 gap-3 text-sm text-slate-800 '+(link?'':'sm:grid-cols-3')}>
    {!link && <label className="min-w-0">รหัสลิงก์สั้น
      <input className="field mt-1 w-full" name="customCode" maxLength={32} minLength={4}
        pattern="[A-Za-z0-9_\-]{4,32}" autoCapitalize="none" spellCheck={false} placeholder="สุ่มอัตโนมัติ"/>
      <span className="text-xs text-slate-600">A–Z a–z 0–9 _ - รวม 4–32 ตัว</span>
    </label>}
    <label className="min-w-0"><span className="flex items-center gap-1.5"><CalendarClock size={16}/>หมดอายุ (เวลาไทย)</span>
      <input className="field mt-1 w-full min-w-0" name="expiresAt" type="datetime-local" defaultValue={local}/>
    </label>
    <label className="min-w-0"><span className="flex items-center gap-1.5"><Gauge size={16}/>จำนวนครั้งสูงสุด</span>
      <input className="field mt-1 w-full" name="maxVisits" type="number" min="1" max="1000000" step="1" inputMode="numeric"
        defaultValue={link?.maxVisits ?? ''} placeholder="ไม่จำกัด"/>
    </label>
    <p className="col-span-full text-xs leading-5 text-slate-600">เว้นว่างเพื่อไม่จำกัด ลิงก์และ QR ใช้โควตาร่วมกัน รวมการเปิดซ้ำและบอต
      {link && <> · ใช้ไป {link.quotaUsed} ครั้งระหว่างเปิดใช้โควตา การแก้ไขไม่รีเซ็ตยอดนี้</>}</p>
  </div>
}

export function LinkStatus({link}:{link:Link}) {
  const expired = link.expiresAt && Date.parse(link.expiresAt)<=Date.now()
  const full = link.maxVisits && link.quotaUsed>=link.maxVisits
  if (!link.expiresAt && !link.maxVisits) return null
  return <div className={'mt-1 flex flex-wrap gap-x-3 text-xs font-medium '+(expired||full?'text-rose-700':'text-blue-700')}>
    {link.expiresAt && <span>{expired?'หมดอายุแล้ว':'หมดอายุ'} {thaiTime.format(new Date(link.expiresAt))} น. (ไทย)</span>}
    {link.maxVisits && <span>{full?'ครบโควตา':'ใช้ไป'} {link.quotaUsed}/{link.maxVisits} ครั้ง</span>}
  </div>
}

export function LinkSettings({link,close,saved}:{link:Link,close:()=>void,saved:(link:Link)=>void}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  useEffect(()=>{ref.current?.showModal()},[])
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    try {
      const changes = await api<Partial<Link>>('/'+link.id+'/settings',{
        method:'PATCH',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({originalUrl:fields.get('originalUrl'),...controls(fields)})
      })
      saved({...link,...changes})
      ref.current?.close()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'ตรวจสอบวันหมดอายุและลองอีกครั้ง')
    } finally {setBusy(false)}
  }
  return <dialog className="auth-dialog" ref={ref} onClose={close} onCancel={e=>{if(busy)e.preventDefault()}} aria-labelledby="settings-title">
    <form onSubmit={submit} className="grid min-w-0 gap-4">
      <div className="flex items-center justify-between">
        <h2 id="settings-title">ตั้งค่าลิงก์และ QR</h2>
        <button className="icon" type="button" aria-label="ปิด" disabled={busy} onClick={()=>ref.current?.close()}><X/></button>
      </div>
      <p className="break-all rounded-xl bg-blue-50 p-3 text-sm font-medium text-blue-800">{link.shortUrl}</p>
      <label className="min-w-0 text-sm">URL ปลายทาง
        <input name="originalUrl" className="field mt-1 w-full" type="url" required maxLength={4096} defaultValue={link.originalUrl}/>
      </label>
      <p className="text-xs text-slate-600">เมื่อบันทึก ลิงก์สั้นและ QR เดิมจะเปิดปลายทางใหม่ทันที สถิติเดิมยังอยู่</p>
      <ControlFields link={link}/>
      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
      <button className="action" disabled={busy}>{busy?'กำลังบันทึก…':'บันทึกการตั้งค่า'}</button>
    </form>
  </dialog>
}
