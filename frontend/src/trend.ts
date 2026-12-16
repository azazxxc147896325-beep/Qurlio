import type { Stats } from './api'

const dayKey = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Bangkok'})
const label = new Intl.DateTimeFormat('th-TH', {timeZone:'Asia/Bangkok', day:'numeric', month:'short'})

export function trend(daily: Stats['daily'], days: number, now = Date.now()) {
  const counts = new Map(daily.map(row => [row.day, row.clicks]))
  const series = Array.from({length: days * 2}, (_, i) => {
    const date = new Date(now - (days * 2 - 1 - i) * 86400000)
    return { date: label.format(date), clicks: counts.get(dayKey.format(date)) ?? 0 }
  })
  const sum = (rows: typeof series) => rows.reduce((total, row) => total + row.clicks, 0)
  const data = series.slice(days)
  const previous = sum(series.slice(0, days))
  const total = sum(data)
  const change = previous ? (total - previous) * 100 / previous : null
  return { data, previous, total, change }
}
