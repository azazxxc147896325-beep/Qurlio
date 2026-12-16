import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Stats } from './api'
import { trend } from './trend'

export default function ClickChart({stats, days}: {stats: Stats, days: number}) {
  const { data, total, previous, change } = trend(stats.daily, days)
  const comparison = total === previous ? 'คงที่' : change === null
    ? '+' + total.toLocaleString() + ' คลิก'
    : change.toLocaleString('th-TH', {maximumFractionDigits: 1, signDisplay:'always'}) + '%'
  const color = total > previous ? 'bg-teal-50 text-teal-800' : total < previous
    ? 'bg-rose-50 text-rose-800' : 'bg-slate-100 text-slate-700'
  return <figure className="mt-3">
    <figcaption aria-live="polite" className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <strong className="text-xl tabular-nums">{total.toLocaleString()} คลิก</strong>
      <span className={'rounded-md px-2 py-1 text-xs font-semibold '+color}>{comparison}</span>
      <span className="text-xs text-slate-600">เทียบกับ {days} วันก่อนหน้า ({previous.toLocaleString()} คลิก)</span>
    </figcaption>
    <div className="mt-3 h-44" dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{left:0, right:22, top:12, bottom:0}} accessibilityLayer>
          <defs>
            <linearGradient id="clickFill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#2563eb" stopOpacity={0.32}/>
              <stop offset="100%" stopColor="#2563eb" stopOpacity={0.025}/>
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="4 5" stroke="#dce5f2"/>
          <XAxis dataKey="date" tick={{fontSize:11,fill:'#475569'}} axisLine={false} tickLine={false} minTickGap={15} tickMargin={10} interval="preserveStartEnd"/>
          <YAxis allowDecimals={false} domain={[0, 'auto']} tickCount={4} width={38} tick={{fontSize:11,fill:'#475569'}} axisLine={false} tickLine={false}/>
          <Tooltip isAnimationActive={false} cursor={{stroke:'#7298ed',strokeDasharray:'4 4'}} contentStyle={{borderRadius:12,fontSize:13}}/>
          <Area type="monotone" dataKey="clicks" name="จำนวนคลิก" stroke="#155dfc" strokeWidth={2.5} fill="url(#clickFill)" dot={days === 7 ? {r:3, fill:'white',strokeWidth:2} : false} activeDot={{r:5}} isAnimationActive={false}/>
        </AreaChart>
      </ResponsiveContainer>
    </div>
    <ul className="sr-only">{data.map(row => <li key={row.date}>{row.date} {row.clicks} คลิก</li>)}</ul>
  </figure>
}
