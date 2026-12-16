export type Link = {
  id: string
  originalUrl: string
  shortUrl: string
  createdAt: string
  clicks: number
}
export type Stats = { total: number, daily: { day: string, clicks: number }[] }

export async function api<T>(path = '', originalUrl?: string): Promise<T> {
  const response = await fetch('/api/urls' + path, originalUrl ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ originalUrl })
  } : undefined)
  if (!response.ok) throw new Error(response.status === 400
    ? 'กรุณาใส่ URL ที่ขึ้นต้นด้วย http:// หรือ https://'
    : 'เชื่อมต่อระบบไม่ได้ กรุณาลองอีกครั้ง')
  return response.json()
}
