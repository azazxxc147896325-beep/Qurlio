import type { Stats } from './api'

const names:Record<string,string> = {mobile:'มือถือ',tablet:'แท็บเล็ต',desktop:'คอมพิวเตอร์',bot:'บอต',other:'อื่น ๆ',Other:'อื่น ๆ',Bot:'บอต'}

export function Audience({stats}:{stats:Stats}) {
  const total = stats.devices.reduce((sum,row)=>sum+row.count,0)
  return <details className="mt-4 border-t border-slate-200 pt-3 text-sm">
    <summary className="cursor-pointer py-1 font-semibold text-blue-700">อุปกรณ์และเบราว์เซอร์ · ทุกช่วงเวลา</summary>
    {!total ? <p className="mt-2 text-slate-600">ยังไม่มีข้อมูลอุปกรณ์สำหรับลิงก์นี้</p> : <>
      <p className="my-2 text-xs leading-5 text-slate-600">ประมาณจาก {total.toLocaleString()} ครั้งที่เปิดหลังเริ่มเก็บข้อมูล อุปกรณ์บางชนิดอาจระบุคลาดเคลื่อน</p>
      <div className="grid gap-5 @min-[520px]:grid-cols-2">
        {(['devices','browsers'] as const).map(key=><div key={key}>
          <h3 className="font-medium">{key==='devices'?'อุปกรณ์':'เบราว์เซอร์'}</h3>
          {stats[key].map(({name,count})=><div key={name} className="mt-2">
            <div className="flex justify-between gap-2 text-xs text-slate-700"><span>{names[name]??name}</span><span>{count.toLocaleString()} ครั้ง · {Math.round(count/total*100)}%</span></div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={key==='devices'?'h-full bg-teal-600':'h-full bg-blue-600'} style={{width:count/total*100+'%'}}/></div>
          </div>)}
        </div>)}
      </div>
    </>}
  </details>
}
