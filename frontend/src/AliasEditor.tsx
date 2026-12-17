import { useEffect, useRef, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { ApiError, save, type Link } from './api'

export function AliasEditor({link, close, saved}: {link:Link,close:()=>void,saved:(link:Link)=>void}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  useEffect(() => {
    const modal = dialog.current
    modal?.showModal()
    modal?.querySelector('input')?.select()
  }, [])
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const alias = String(new FormData(e.currentTarget).get('alias')).trim()
    if (alias === (link.alias ?? '')) return dialog.current?.close()
    setBusy(true)
    try {
      const result = await save<Pick<Link,'alias'>>('/'+link.id, {alias})
      saved({...link, alias:result.alias})
      dialog.current?.close()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง')
    } finally {setBusy(false)}
  }
  return <dialog ref={dialog} onClose={close} onCancel={e=>{if(busy)e.preventDefault()}}
    aria-labelledby="edit-title" className="m-auto w-[min(92vw,420px)] rounded-3xl p-6 text-slate-900 shadow-xl backdrop:bg-slate-950/45">
    <form onSubmit={submit}>
      <div className="flex items-center justify-between">
        <h2 id="edit-title">แก้ไขชื่อเล่น</h2>
        <button type="button" className="icon" disabled={busy} aria-label="ปิด" onClick={()=>dialog.current?.close()}><X/></button>
      </div>
      <p className="mb-4 truncate text-sm text-blue-700">{link.shortUrl}</p>
      <label>ชื่อเล่นลิงก์
        <input className="field mt-1 w-full" name="alias" maxLength={80} defaultValue={link.alias ?? ''} disabled={busy} placeholder={new URL(link.originalUrl).hostname}/>
      </label>
      <p className="mt-2 text-sm text-slate-600">เว้นว่างเพื่อแสดงโดเมนแทนชื่อเล่น ลิงก์สั้นจะคงเดิม</p>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <button disabled={busy} className="action mt-5 w-full">{busy?'กำลังบันทึก…':'บันทึก'}</button>
    </form>
  </dialog>
}
