export type User = {id:string, name:string, email:string}
export type Session = {user:User|null, enabled:boolean}
export type Screen = 'login'|'register'|'verify'|'forgot'|'reset'|'profile'|'password'

const errors: Record<string,string> = {
  expired:'เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง',
  unavailable:'ติดต่อบริการบัญชีหรือส่งอีเมลไม่สำเร็จ กรุณาลองอีกครั้ง',
  not_configured:'ยังไม่ได้เปิดบริการบัญชี ใช้โหมดผู้เยี่ยมชมได้',
  confirm_required:'ต้องเปิดการยืนยันอีเมลใน Supabase ก่อนสมัครสมาชิก',
  limited:'ส่งคำขอถี่เกินไป กรุณารอแล้วลองใหม่',
  over_email_send_rate_limit:'ส่งอีเมลถึงขีดจำกัดแล้ว กรุณาลองภายหลัง',
  email_address_not_authorized:'ไม่สามารถส่งอีเมลไปยังที่อยู่นี้ได้',
  email_not_confirmed:'กรุณายืนยันอีเมลก่อนเข้าใช้งาน',
  otp_expired:'รหัสไม่ถูกต้องหรือหมดอายุ กรุณาตรวจสอบหรือขอรหัสใหม่',
  invalid_otp:'กรอกรหัส 6 หลัก',
  invalid_credentials:'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
  weak_password:'รหัสผ่านไม่ผ่านข้อกำหนด กรุณาใช้รหัสที่แข็งแรงขึ้น',
  same_password:'กรุณาใช้รหัสผ่านใหม่ที่ต่างจากเดิม',
  reauthentication_needed:'กรุณาเข้าสู่ระบบใหม่ก่อนเปลี่ยนรหัสผ่าน'
}

export class AuthError extends Error {
  code: string
  constructor(code:string) {
    super(errors[code] || 'ดำเนินการไม่สำเร็จ กรุณาตรวจสอบข้อมูลแล้วลองใหม่')
    this.code = code
  }
}

export async function auth<T>(action:string, body?:object):Promise<T> {
  const response = await fetch('/api/auth/'+action,body ? {
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  } : {cache:'no-store'})
  const data = await response.json().catch(()=>null)
  if (!response.ok) throw new AuthError(response.status===429 ? 'limited' : data?.code || 'unavailable')
  return data
}

export function masked(email:string) {
  const [name,domain] = email.split('@')
  return name.slice(0,1)+'•••@'+domain
}

export function strength(value:string) {
  if (value.length<8 || !/\p{L}/u.test(value) || !/\d/.test(value)) return 0
  return 1 + Number(value.length>=12) + Number(/[^\p{L}\d\s]/u.test(value))
}

export function validEmail(email:string) {
  return email.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}
