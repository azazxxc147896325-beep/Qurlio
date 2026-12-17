export type Source = 'link'|'qr'|'unknown'
export type Filter = Source|'all'
export type Bucket = Record<Source,number> & {index:number}
export type Series = {id:string, hourly:Bucket[], daily:Bucket[]}
export type Report = {today:string, items:Series[]}
export const channels = {all:'ทั้งหมด',link:'ลิงก์',qr:'QR',unknown:'ไม่ทราบที่มา'}
export const colors = ['#1d4ed8','#0f8877','#9333ea','#c2410c','#be185d']

export function totals(rows:Bucket[]) {
  return rows.reduce((n,x)=>({
    link:n.link+x.link, qr:n.qr+x.qr, unknown:n.unknown+x.unknown,
    all:n.all+x.link+x.qr+x.unknown
  }),{link:0,qr:0,unknown:0,all:0})
}
export function chartData(report:Report,days:number,mode:'hourly'|'daily',source:Filter) {
  const length=mode==='hourly'?24:days
  const format=new Intl.DateTimeFormat('th-TH',{day:'numeric',month:'short',timeZone:'UTC'})
  const end=Date.parse(report.today+'T00:00:00Z')
  const points=Array.from({length},(_,i)=>{
    const label=mode==='hourly'?String(i).padStart(2,'0')+':00':format.format(end-(days-1-i)*86400000)
    return {label,counts:report.items.map(()=>0)}
  })
  report.items.forEach((item,i)=>{
    for(const row of item[mode]) points[row.index].counts[i]=source==='all'?row.link+row.qr+row.unknown:row[source]
  })
  return points
}
