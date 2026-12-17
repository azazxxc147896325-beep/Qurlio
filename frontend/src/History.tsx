import { LinkSettings, LinkStatus } from './LinkControls'
import { Favicon } from './Favicon'
import { useState } from 'react'
import { ChartNoAxesCombined, ChartNoAxesColumn, ChevronLeft, ChevronRight, Link2, Pencil, QrCode, Search, Settings2 } from 'lucide-react'
import { titleOf, type Link, type Page } from './api'
import { CopyButton } from './Details'
import { AliasEditor } from './AliasEditor'

const date = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeZone: 'Asia/Bangkok' })
export const initialFilter = { query:'', sort:'newest', page:1, size:10 }

type Props = {
  member:boolean
  filter:typeof initialFilter
  update:(filter:typeof initialFilter)=>void
  data?:Page
  error?:boolean
  compare:()=>void
  refresh:()=>void
  chart:(link:Link)=>void
  details:(link:Link)=>void
  saved:(link:Link)=>void
}

export function History({member,compare,filter,update,data,error,refresh,chart,details,saved}:Props) {
  const [settings, configure] = useState<Link>()
  const [editing, edit] = useState<Link>()
  const {page,size,query,sort} = filter
  const pages = Math.ceil((data?.total ?? 0)/size)
  const firstPage = Math.max(1, Math.min(page - 1, pages - 2))
  function change(values:Partial<typeof filter>) {
    update({...filter, page:1, ...values})
  }
  return <section className="mt-7" aria-labelledby="history-title">
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <h2 id="history-title">ประวัติลิงก์</h2>
      <span role="status" className="text-sm text-slate-600">{data && data.total.toLocaleString()+' รายการ'}</span>
      <div className="flex w-full flex-wrap items-center gap-2 lg:ml-auto lg:w-auto">
        <label className="field flex min-w-0 flex-1 items-center gap-2 bg-white text-slate-500 lg:w-64 lg:flex-none">
          <Search size={17}/><input name="search" type="search" maxLength={4096} aria-label="ค้นหาประวัติลิงก์" placeholder="ค้นหาชื่อ URL หรือรหัส" value={query}
            onChange={e=>change({query:e.target.value})} className="min-w-0 grow text-slate-900"/>
        </label>
        {member && <button className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 text-sm font-semibold text-blue-700 hover:bg-blue-100"
          aria-haspopup="dialog" aria-label="เปรียบเทียบยอดเข้าชม" onClick={compare}><ChartNoAxesCombined size={18}/><span>เปรียบเทียบ<span className="hidden sm:inline">ยอดเข้าชม</span></span></button>}
        <select name="sort" aria-label="เรียงลำดับลิงก์" value={sort} onChange={e=>change({sort:e.target.value})} className="field w-full bg-white sm:w-auto">
          <option value="newest">ใหม่ที่สุด</option><option value="oldest">เก่าที่สุด</option>
          <option value="most">ยอดคลิกมากที่สุด</option><option value="least">ยอดคลิกน้อยที่สุด</option>
        </select>
      </div>
    </div>
    <div className="panel">
      {error ? <p role="alert" className="p-5 text-center text-red-800">โหลดประวัติไม่สำเร็จ <button className="underline" onClick={refresh}>ลองอีกครั้ง</button></p>
        : !data ? <p role="status" className="py-12 text-center text-slate-600">กำลังโหลดลิงก์…</p>
        : !data.total ? <div role="status" className="px-4 py-12 text-center">
          <Link2 className="mx-auto mb-3 text-blue-600"/>
          <strong>{query?'ไม่พบลิงก์ที่ตรงกัน':'ยังไม่มีลิงก์'}</strong>
          <p className="mt-1 text-sm text-slate-600">{query?'ลองค้นหาด้วยคำอื่น':'วาง URL ด้านบนเพื่อสร้างลิงก์แรก'}</p>
        </div> : <>
        <div className="history-row hidden rounded-t-2xl border-b border-slate-200 bg-slate-50 text-sm font-medium text-slate-600 md:grid">
          <span>ลิงก์สั้นและปลายทาง</span><span>วันที่สร้าง</span><span>ยอดคลิก</span><span className="text-center">จัดการ</span>
        </div>
        {data.items.map(link => <article key={link.id} className="history-row flex flex-wrap border-b border-slate-100 md:grid">
          <div className="min-w-0 grow basis-full">
            <div className="flex items-center gap-2">
              <Favicon url={link.originalUrl} size={28}/>
              <strong className="truncate" title={titleOf(link)}>{titleOf(link)}</strong>
              {member && <button className="icon shrink-0" title="แก้ไขชื่อเล่น" aria-label={'แก้ไขชื่อเล่น '+titleOf(link)} onClick={()=>edit(link)}><Pencil/></button>}
              {member && <button className="icon shrink-0" title="ตั้งค่าลิงก์และ QR" aria-label={'ตั้งค่าลิงก์และ QR '+titleOf(link)} onClick={()=>configure(link)}><Settings2/></button>}
            </div>
            <a href={link.shortUrl} target="_blank" rel="noopener noreferrer" className="block truncate font-medium text-blue-700 hover:underline">{link.shortUrl}</a>
            <p className="mt-1 truncate text-sm text-slate-600" title={link.originalUrl}>{link.originalUrl}</p>
            <LinkStatus link={link}/>
          </div>
          <time className="text-sm text-slate-600" dateTime={link.createdAt}>{date.format(new Date(link.createdAt))}</time>
          {member ? <button className="flex min-h-10 w-fit items-center gap-1 rounded-lg bg-blue-50 px-2 py-1 text-sm font-semibold text-blue-700 hover:bg-blue-100"
            aria-label={'ดูกราฟ '+titleOf(link)+' '+link.clicks+' คลิก'} title="ดูกราฟ" onClick={()=>chart(link)}><ChartNoAxesColumn size={18}/>{link.clicks.toLocaleString()} คลิก</button> : <span className="text-sm font-medium tabular-nums text-slate-700">{link.clicks.toLocaleString()} คลิก</span>}
          <div className="ml-auto flex gap-1">
            <CopyButton url={link.shortUrl}/>
            <button className="icon" title={member?'QR และสถิติ':'ดาวน์โหลด QR'} aria-label={(member?'QR และสถิติ ':'ดาวน์โหลด QR ')+link.shortUrl} onClick={()=>details(link)}><QrCode/></button>
          </div>
        </article>)}
      </>}
      <nav aria-label="แบ่งหน้าประวัติ" className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-slate-600">
        <label className="flex items-center gap-2">
          <select name="pageSize" aria-label="จำนวนรายการต่อหน้า" className="field bg-white" value={size} onChange={e=>change({size:Number(e.target.value)})}>
            {[10,25,50].map(n=><option key={n}>{n}</option>)}
          </select> รายการต่อหน้า
        </label>
        <div className="flex w-full flex-wrap items-center justify-center gap-3 tabular-nums sm:w-auto">
          <div className="flex items-center gap-1.5">
            <button className="page-button" aria-label="หน้าก่อนหน้า" disabled={!data || page<=1} onClick={()=>change({page:page-1})}><ChevronLeft size={18}/></button>
            {Array.from({length:Math.min(3,pages)}, (_,i)=>firstPage+i).map(n=>
              <button key={n} className="page-button" aria-label={`หน้า ${n}`} aria-current={page===n?'page':undefined}
                onClick={()=>change({page:n})}>{n}</button>
            )}
            <button className="page-button" aria-label="หน้าถัดไป" disabled={page>=pages} onClick={()=>change({page:page+1})}><ChevronRight size={18}/></button>
          </div>
          {pages>3 && <label className="flex items-center gap-2">ไปหน้า
            <input key={page} name="page" aria-label="ไปหน้าที่" type="number" inputMode="numeric" className="page-input h-10 w-16 rounded-xl border border-slate-200 text-center" min={1} max={pages} defaultValue={page}
              onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}
              onBlur={e=>{
                const n=e.currentTarget.valueAsNumber
                if (Number.isInteger(n) && n>=1 && n<=pages && n!==page) change({page:n})
                else e.currentTarget.value=String(page)
              }}/> จาก {pages}
          </label>}
        </div>
      </nav>
    </div>
    {member && settings && <LinkSettings link={settings} saved={saved} close={()=>configure(undefined)}/>}
    {member && editing && <AliasEditor link={editing} saved={saved} close={()=>edit(undefined)}/>}
  </section>
}
