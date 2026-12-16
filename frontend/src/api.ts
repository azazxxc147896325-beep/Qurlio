export type Link = {
  id: string
  originalUrl: string
  shortUrl: string
  createdAt: string
  clicks: number
}
export type Stats = { total: number, daily: { day: string, clicks: number }[] }

export class ApiError extends Error {}

export async function api<T>(path = '', originalUrl?: string): Promise<T> {
  const response = await fetch('/api/urls' + path, originalUrl ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ originalUrl })
  } : undefined)
  if (response.status === 429) {
    const wait = Number(response.headers.get('Retry-After')) || 60
    throw new ApiError(`ส่งคำขอถี่เกินไป ลองอีกครั้งใน ${wait} วินาที`)
  }
  if (response.status === 400 || response.status === 413) {
    throw new ApiError('ใช้ URL แบบ HTTP หรือ HTTPS ไม่เกิน 4,096 ตัวอักษรหลังเข้ารหัส และไม่มีชื่อผู้ใช้หรือรหัสผ่าน')
  }
  if (!response.ok) throw new ApiError('เชื่อมต่อระบบไม่ได้ กรุณาลองอีกครั้ง')
  return response.json()
}
