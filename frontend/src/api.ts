export type Link = {
  id: string
  alias: string | null
  shortCode: string
  originalUrl: string
  shortUrl: string
  createdAt: string
  expiresAt: string | null
  maxVisits: number | null
  quotaUsed: number
  clicks: number
}
export type Summary = { linkCount: number, clickCount: number, qrCount: number }
export type Page = Omit<Summary, 'qrCount'> & { qrCount?:number } & { items: Link[], total: number }
export const titleOf = (link: Link) => link.alias || new URL(link.originalUrl).hostname

type Distribution = {name:string,count:number}[]
export type Stats = { devices:Distribution, browsers:Distribution, total: number, daily: { day: string, clicks: number }[] }

export class ApiError extends Error {}

let expectedAccount = 'guest'

export function expectAccount(id?:string) {
  expectedAccount = id ?? 'guest'
}

export async function api<T>(path = '', options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options?.headers)
  headers.set('X-Qurlio-Account',expectedAccount)
  const response = await fetch('/api/urls' + path, {...options,headers})
  if (response.status === 401) {
    window.dispatchEvent(new Event('qurlio-expired'))
    throw new ApiError('เซสชันหมดอายุ')
  }
  if (response.status === 429) {
    const wait = Number(response.headers.get('Retry-After')) || 60
    throw new ApiError(`ส่งคำขอถี่เกินไป ลองอีกครั้งใน ${wait} วินาที`)
  }
  if (response.status === 409) throw new ApiError('รหัสลิงก์นี้ถูกใช้แล้ว กรุณาเลือกรหัสอื่น')
  if (response.status === 403) throw new ApiError('กรุณาเข้าสู่ระบบเพื่อใช้ฟังก์ชันนี้')
  if (response.status === 400 && response.headers.get('content-type')?.includes('application/json')) {
    throw new ApiError('ตรวจสอบรหัสลิงก์ คำสงวน โควตา และวันหมดอายุที่ต้องอยู่ในอนาคต')
  }
  if (options.method === 'PATCH' && !path.endsWith('/settings') && response.status === 400) throw new ApiError('ชื่อเล่นต้องไม่เกิน 80 ตัวอักษร')
  if (response.status === 400 || response.status === 413) {
    throw new ApiError('ใช้ URL แบบ HTTP หรือ HTTPS ไม่เกิน 4,096 ตัวอักษรหลังเข้ารหัส และไม่มีชื่อผู้ใช้หรือรหัสผ่าน')
  }
  if (!response.ok) throw new ApiError('เชื่อมต่อระบบไม่ได้ กรุณาลองอีกครั้ง')
  return response.json()
}

export function save<T>(path: string, body: { alias: string, originalUrl?: string }) {
  return api<T>(path, {
    method: path ? 'PATCH' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
}
