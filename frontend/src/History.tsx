import { Favicon } from './Favicon'
import { useState } from 'react'
import { ChartNoAxesColumn, ChevronLeft, ChevronRight, Link2, Pencil, QrCode, Search } from 'lucide-react'
import { titleOf, type Link, type Page } from './api'
import { CopyButton } from './Details'
import { AliasEditor } from './AliasEditor'

const date = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeZone: 'Asia/Bangkok' })
export const initialFilter = { query:'', sort:'newest', page:1, size:10 }

type Props = {
  filter:typeof initialFilter
  update:(filter:typeof initialFilter)=>void
  data?:Page
  error?:boolean
  refresh:()=>void
  chart:(link:Link)=>void
  details:(link:Link)=>void
  saved:(link:Link)=>void
}

export function History({filter,update,data,error,refresh,chart,details,saved}:Props) {
  const [editing, edit] = useState<Link>()
  const {page,size,query,sort} = filter
  const pages = Math.ceil((data?.total ?? 0)/size)
  function change(values:Partial<typeof filter>) {
    update({...filter, page:1, ...values})
  }
  return <section className="mt-7" aria-labelledby="history-title">
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <h2 id="history-title">ประวัติลิงก์</h2>
      <span role="status" className="text-sm text-slate-600">{data && data.total.toLocaleString()+' รายการ'}</span>
      <label className="field flex w-full items-center gap-2 bg-white text-slate-500 sm:ml-auto sm:w-64">
        <Search size={17}/><input name="search" type="search" maxLength={4096} aria-label="ค้นหาประวัติลิงก์" placeholder="ค้นหาชื่อ URL หรือรหัส" value={query}
          onChange={e=>change({query:e.target.value})} className="min-w-0 grow text-slate-900"/>
      </label>
      <select name="sort" aria-label="เรียงลำดับลิงก์" value={sort} onChange={e=>change({sort:e.target.value})} className="field bg-white">
        <option value="newest">ใหม่ที่สุด</option><option value="oldest">เก่าที่สุด</option>
        <option value="most">ยอดคลิกมากที่สุด</option><option value="least">ยอดคลิกน้อยที่สุด</option>
      </select>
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
              <button className="icon shrink-0" title="แก้ไขชื่อเล่น" aria-label={'แก้ไขชื่อเล่น '+titleOf(link)} onClick={()=>edit(link)}><Pencil/></button>
            </div>
            <a href={link.shortUrl} target="_blank" rel="noopener noreferrer" className="block truncate font-medium text-blue-700 hover:underline">{link.shortUrl}</a>
            <p className="mt-1 truncate text-sm text-slate-600" title={link.originalUrl}>{link.originalUrl}</p>
          </div>
          <time className="text-sm text-slate-600" dateTime={link.createdAt}>{date.format(new Date(link.createdAt))}</time>
          <button className="flex min-h-10 w-fit items-center gap-1 rounded-lg bg-blue-50 px-2 py-1 text-sm font-semibold text-blue-700 hover:bg-blue-100"
            aria-label={'ดูกราฟ '+titleOf(link)+' '+link.clicks+' คลิก'} title="ดูกราฟ" onClick={()=>chart(link)}><ChartNoAxesColumn size={18}/>{link.clicks.toLocaleString()} คลิก</button>
          <div className="ml-auto flex gap-1">
            <CopyButton url={link.shortUrl}/>
            <button className="icon" title="QR และสถิติ" aria-label={'QR และสถิติ '+link.shortUrl} onClick={()=>details(link)}><QrCode/></button>
          </div>
        </article>)}
      </>}
      <nav aria-label="แบ่งหน้าประวัติ" className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-slate-600">
        <label className="flex items-center gap-2">
          <select name="pageSize" aria-label="จำนวนรายการต่อหน้า" className="field bg-white" value={size} onChange={e=>change({size:Number(e.target.value)})}>
            {[10,25,50].map(n=><option key={n}>{n}</option>)}
          </select> รายการต่อหน้า
        </label>
        <div className="flex items-center gap-2">
          <button className="icon disabled:cursor-default" aria-label="หน้าก่อนหน้า" disabled={!data || page<=1} onClick={()=>change({page:page-1})}><ChevronLeft/></button>
          <label>หน้า <input key={page} name="page" aria-label="ไปหน้าที่" type="number" className="w-16 rounded-lg border border-slate-200 py-2 text-center" min={1} max={pages||1} defaultValue={page} disabled={!pages}
            onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}
            onBlur={e=>{
              const n=e.currentTarget.valueAsNumber
              if (Number.isInteger(n) && n>=1 && n<=pages && n!==page) change({page:n})
              else e.currentTarget.value=String(page)
            }}/> / {data?Math.max(1,pages):'–'}</label>
          <button className="icon disabled:cursor-default" aria-label="หน้าถัดไป" disabled={page>=pages} onClick={()=>change({page:page+1})}><ChevronRight/></button>
        </div>
      </nav>
    </div>
    {editing && <AliasEditor link={editing} saved={saved} close={()=>edit(undefined)}/>}
  </section>
}
