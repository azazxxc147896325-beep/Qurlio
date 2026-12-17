import { Favicon } from './Favicon'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronDown, Search } from 'lucide-react'
import { titleOf, type Link } from './api'
import { usePage } from './usePage'
import { recentIds } from './recents'

export type Selection = { selected?: Link, choose: (link?:Link)=>void, revision: number }

export function LinkPicker({selected, choose, revision}: Selection) {
  const [open,setOpen] = useState(false)
  const [query,setQuery] = useState('')
  const [page,setPage] = useState(1)
  const [active,setActive] = useState(-1)
  const [recent,setRecent] = useState<string[]>([])
  const [attempt,setAttempt] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const id = useId()
  const {data, loading, error} = usePage({query,page,size:25,revision:revision+attempt,
    enabled:open, append:true, recent:recent.join(',')})
  const searching = !!query.trim()
  const options: (Link | undefined)[] = [...(searching ? [] : [undefined]), ...data?.items ?? []]
  const recentCount = searching ? 0 : data?.items.filter(l => recent.includes(l.id)).length ?? 0
  const more = !!data && !loading && page*25 < data.total

  useEffect(() => {
    if (!open && document.activeElement === input.current) input.current?.select()
  }, [open,selected])

  function show() {
    if (open) return
    setRecent(recentIds())
    setActive(-1)
    setOpen(true)
  }
  function close() {
    setOpen(false)
    setQuery('')
    setActive(-1)
    setPage(1)
  }
  function pick(link?: Link) {
    choose(link)
    close()
    input.current?.focus({preventScroll:true})
  }
  useEffect(() => {
    if (!open) return
    const outside = (e:PointerEvent) => { if (!root.current?.contains(e.target as Node)) close() }
    document.addEventListener('pointerdown',outside)
    return () => document.removeEventListener('pointerdown',outside)
  }, [open])
  useEffect(() => {
    if (open && active >= 0) document.getElementById(id+'-'+active)?.scrollIntoView({block:'nearest'})
  }, [open,active,id,options.length])

  function navigate(e:KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return
    if (!open && e.key==='Enter') {e.preventDefault();show();return}
    if (e.key==='Escape' && open) {e.preventDefault();close();return}
    if (e.key==='Enter' && open) {
      e.preventDefault()
      const index = active < 0 && searching ? 0 : active
      if (index >= 0 && index < options.length) pick(options[index])
      return
    }
    if (!['ArrowDown','ArrowUp'].includes(e.key)) return
    e.preventDefault()
    show()
    if (e.key==='ArrowDown') {
      if (more && active >= options.length-2) setPage(page+1)
      setActive(Math.min(active+1,options.length-1))
    } else setActive(active < 0 ? options.length-1 : Math.max(0,active-1))
  }
  const label = selected ? titleOf(selected) : 'ทุกลิงก์'
  return <div ref={root} className="relative min-w-0 w-full sm:w-64" onBlur={e=>{
    if (!e.currentTarget.contains(e.relatedTarget)) close()
  }}>
    <div className="field flex items-center gap-2 bg-slate-50">
      <Search size={16} className="shrink-0 text-slate-500"/>
      <input ref={input} role="combobox" aria-label="เลือกลิงก์สำหรับกราฟ" name="trendLink" autoComplete="off"
        aria-expanded={open} aria-controls={open?id:undefined} aria-autocomplete="list"
        aria-activedescendant={open && active>=0 && active<options.length ? id+'-'+active : undefined}
        className="min-w-0 flex-1 truncate" placeholder="ค้นหาชื่อ โดเมน หรือรหัส"
        value={open?query:label} onClick={show} onKeyDown={navigate}
        onFocus={e=>e.target.select()}
        onChange={e=>{
          show()
          setQuery(e.target.value.slice(0,4096));setPage(1);setActive(-1)
          if (list.current) list.current.scrollTop=0
        }}/>
      <button type="button" tabIndex={-1} aria-label={open?'ปิดรายการ':'เปิดรายการ'} onMouseDown={e=>e.preventDefault()}
        onClick={()=>{input.current?.focus();open?close():show()}}><ChevronDown size={18}/></button>
    </div>
    {open && <div className="picker-pop panel absolute z-30 mt-2 overflow-hidden text-sm">
      <div ref={list} role="listbox" aria-label="ลิงก์สำหรับกราฟ" id={id} aria-busy={loading}
        className="max-h-[min(45dvh,22rem)] overflow-y-auto overscroll-contain p-1"
        onScroll={e=>{
          const box=e.currentTarget
          if (more && box.scrollHeight-box.scrollTop-box.clientHeight<70) setPage(page+1)
        }}>
        {options.map((link,i)=><div key={link?.id ?? 'all'} role="presentation">
          {!!recentCount && i===1 && <p className="picker-heading">เลือกล่าสุด</p>}
          {!!recentCount && i===1+recentCount && <p className="picker-heading">รายการอื่น</p>}
          <div role="option" id={id+'-'+i} aria-selected={link?.id===selected?.id}
            className={'picker-option '+(i===active?'bg-blue-100':'hover:bg-slate-50')}
            onMouseDown={e=>e.preventDefault()} onClick={()=>pick(link)}>
            {link && <Favicon url={link.originalUrl} size={24}/>}
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{link ? titleOf(link) : 'ทุกลิงก์'}</div>
              {link && <div className="truncate text-xs text-slate-500">{link.shortUrl}</div>}
            </div>
            <span className="shrink-0 text-xs tabular-nums">{(link?.clicks ?? data?.clickCount)?.toLocaleString() ?? '–'} คลิก</span>
          </div>
        </div>)}
      </div>
      <div role="status" className="text-center text-slate-600">
        {loading ? <p className="p-3">กำลังค้นหา…</p> : error ?
          <button className="p-3 underline" onClick={()=>{setPage(1);setAttempt(a=>a+1);input.current?.focus()}}>โหลดไม่ได้ ลองอีกครั้ง</button>
          : !options.length && <p className="p-3">ไม่พบลิงก์ที่ตรงกัน</p>}
      </div>
    </div>}
  </div>
}
