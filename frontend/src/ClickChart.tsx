import { useState } from 'react'
import { Area, ComposedChart, Line, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Stats } from './api'
import { trend } from './trend'

export default function ClickChart({stats, days}: {stats: Stats, days: number}) {
  const [compare, setCompare] = useState(true)
  const { data, total, previous, change, peak, average } = trend(stats.daily, days)
  const comparison = total === previous ? 'คงที่' : change === null
    ? '+' + total.toLocaleString() + ' คลิก'
    : change.toLocaleString('th-TH', {maximumFractionDigits: 1, signDisplay:'always'}) + '%'
  const color = total > previous ? 'bg-teal-50 text-teal-800' : total < previous
    ? 'bg-rose-50 text-rose-800' : 'bg-slate-100 text-slate-700'
  return <figure className="mt-3">
    <figcaption aria-live="polite" className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <strong className="text-xl tabular-nums">{total.toLocaleString()} คลิก</strong>
      {compare && <>
      <span className={'rounded-md px-2 py-1 text-xs font-semibold '+color}>{comparison}</span>
      <span className="text-xs text-slate-600">เทียบกับ {days} วันก่อนหน้า ({previous.toLocaleString()} คลิก)</span>
      </>}
      <label className="ml-auto flex cursor-pointer items-center gap-2 py-1 text-sm text-slate-700">
        <input type="checkbox" className="size-4 accent-blue-600" checked={compare} onChange={e=>setCompare(e.target.checked)}/>
        เทียบช่วงก่อนหน้า
      </label>
    </figcaption>
    <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
      <span className="flex items-center gap-2"><i className="w-5 border-t-[3px] border-blue-600"/>{data[0].date} – {data[days-1].date}</span>
      {compare && <span className="flex items-center gap-2"><i className="w-5 border-t-2 border-dashed border-orange-600"/>{data[0].previousDate} – {data[days-1].previousDate}</span>}
    </div>
    <div className="mt-3 h-44" dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{left:0, right:22, top:12, bottom:0}} accessibilityLayer>
          <defs>
            <linearGradient id="clickFill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#2563eb" stopOpacity={0.32}/>
              <stop offset="100%" stopColor="#2563eb" stopOpacity={0.025}/>
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="4 5" stroke="#dce5f2"/>
          <XAxis dataKey="date" tick={{fontSize:11,fill:'#475569'}} axisLine={false} tickLine={false} minTickGap={15} tickMargin={10} interval="preserveStartEnd"/>
          <YAxis allowDecimals={false} domain={[0, 'auto']} tickCount={4} width={38} tick={{fontSize:11,fill:'#475569'}} axisLine={false} tickLine={false}/>
          <Tooltip isAnimationActive={false} cursor={{stroke:'#7298ed',strokeDasharray:'4 4'}}
            content={({active,payload}) => {
              const row = payload?.[0]?.payload as typeof data[number] | undefined
              if (!active || !row) return null
              return <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-md">
                <p className="font-semibold text-blue-700">{row.date} · {row.clicks.toLocaleString()} คลิก</p>
                {compare && <>
                  <p className="text-orange-800">{row.previousDate} · {row.previousClicks.toLocaleString()} คลิก</p>
                  <p className="mt-1 border-t border-slate-200 pt-1">{row.delta === 0 ? 'เท่าเดิม' : (row.delta > 0 ? 'เพิ่มขึ้น ' : 'ลดลง ') + Math.abs(row.delta).toLocaleString() + ' คลิก'}</p>
                </>}
              </div>
            }}/>
          <Area type="monotone" dataKey="clicks" name="จำนวนคลิก" stroke="#155dfc" strokeWidth={2.5} fill="url(#clickFill)" dot={days === 7 ? {r:3, fill:'white',strokeWidth:2} : false} activeDot={{r:5}} isAnimationActive={false}/>
          {compare && <Line type="monotone" dataKey="previousClicks" stroke="#c65009" strokeDasharray="5 5" strokeWidth={2} dot={false} activeDot={{r:4}} isAnimationActive={false}/>}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
    <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-100 pt-3 text-sm text-slate-600">
      <span>เฉลี่ย <b className="text-slate-900">{average.toLocaleString('th-TH',{maximumFractionDigits:2})}</b> คลิก/วัน</span>
      <span>สูงสุด <b className="text-slate-900">{peak ? peak.clicks.toLocaleString() + ' คลิก · ' + peak.date : '–'}</b></span>
      <span className="text-xs sm:ml-auto">รวมวันนี้ถึงขณะนี้ · เวลาไทย</span>
    </div>
    <ul className="sr-only">{data.map(row => <li key={row.date}>{row.date} {row.clicks} คลิก {compare && row.previousDate + ' ' + row.previousClicks + ' คลิก'}</li>)}</ul>
  </figure>
}
