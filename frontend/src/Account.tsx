import { useEffect, useRef, useState } from 'react'
import { BadgeCheck, ChevronDown, KeyRound, LogOut, UserRound } from 'lucide-react'
import { auth, AuthError, type Session, type Screen, type User } from './auth'
import { expectAccount } from './api'
import { AuthDialog } from './AuthDialog'

export type AccountProps = {
  user:User|null
  open:(screen:Screen)=>void
  logout:()=>void
}

export function Account({user,open,logout}:AccountProps) {
  const menu = useRef<HTMLDetailsElement>(null)
  useEffect(()=>{
    const close = (e:PointerEvent) => {
      if (menu.current && !menu.current.contains(e.target as Node)) menu.current.open=false
    }
    document.addEventListener('pointerdown',close)
    return ()=>document.removeEventListener('pointerdown',close)
  },[])
  if (!user) return <button className="action min-h-10 px-3 text-sm" onClick={()=>open('login')}>เข้าสู่ระบบ</button>
  return <details ref={menu} className="relative" onKeyDown={e=>{
    if (e.key==='Escape' && menu.current) {
      menu.current.open=false
      menu.current.querySelector('summary')?.focus()
    }
  }}>
    <summary aria-label="บัญชีของฉัน" className="flex cursor-pointer list-none items-center gap-1 rounded-xl">
      <span className="grid size-10 place-items-center rounded-full bg-blue-100 font-bold text-blue-800">{Array.from(user.name)[0]?.toUpperCase()}</span>
      <ChevronDown size={16}/>
    </summary>
    <div className="panel absolute right-0 z-40 mt-2 w-[min(17rem,90vw)] p-2 text-sm shadow-lg" onClick={e=>{
      if ((e.target as Element).closest('button') && menu.current) menu.current.open=false
    }}>
      <div className="mb-1 border-b border-slate-100 p-3 break-all">
        <strong className="block text-base">{user.name}</strong>
        <p className="text-slate-600">{user.email}</p>
        <p className="mt-2 flex items-center gap-1 text-teal-700"><BadgeCheck size={16}/>ยืนยันอีเมลแล้ว</p>
      </div>
      <button className="account-row" onClick={()=>open('profile')}><UserRound/>แก้ไขชื่อผู้ใช้</button>
      <button className="account-row" onClick={()=>open('password')}><KeyRound/>เปลี่ยนรหัสผ่าน</button>
      <button className="account-row text-red-700" onClick={logout}><LogOut/>ออกจากระบบ</button>
    </div>
  </details>
}

export function SessionGate({dashboard}:{dashboard:(props:AccountProps)=>React.ReactNode}) {
  const [session,setSession] = useState<Session>()
  const [screen,setScreen] = useState<Screen>()
  const [message,setMessage] = useState('')
  const [retry,retryLoad] = useState(0)
  const busy = useRef(false)
  const version = useRef(0)
  const channel = useRef<BroadcastChannel|null>(null)

  useEffect(()=>{
    let active=true
    async function load() {
      const request=++version.current
      try {
        const next = await auth<Session>('session')
        if (!active || version.current!==request) return
        expectAccount(next.user?.id)
        setSession(next)
      } catch (e) {
        if (!active || version.current!==request) return
        if (e instanceof AuthError && e.code==='expired') {
          expectAccount()
          await auth<Session>('session').catch(()=>null)
          if (!active || version.current!==request) return
          setSession({user:null,enabled:true})
          setMessage(e.message)
          setScreen('login')
        } else setMessage('ตรวจสอบเซสชันไม่สำเร็จ')
      }
    }
    function expired() {
      setSession(undefined)
      setMessage('เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง')
      setScreen('login')
      void load()
    }
    void load()
    if ('BroadcastChannel' in window) {
      channel.current = new BroadcastChannel('qurlio-account')
      channel.current.onmessage=()=>{setScreen(undefined);setSession(undefined);void load()}
    }
    window.addEventListener('qurlio-expired',expired)
    window.addEventListener('focus',load)
    return ()=>{
      active=false
      channel.current?.close()
      window.removeEventListener('qurlio-expired',expired)
      window.removeEventListener('focus',load)
    }
  },[retry])

  function changed(user:User|null,notice:string) {
    version.current++
    expectAccount(user?.id)
    setSession({user,enabled:true})
    setScreen(undefined)
    setMessage(notice)
    channel.current?.postMessage('changed')
  }
  async function logout() {
    if (busy.current) return
    busy.current=true
    try { await auth('logout',{});changed(null,'ออกจากระบบแล้ว') }
    catch { setMessage('ออกจากระบบไม่สำเร็จ กรุณาลองอีกครั้ง') }
    finally { busy.current=false }
  }
  if (!session) return <main className="m-auto grid min-h-80 place-content-center gap-4 text-center">
    <p role="status">{message || 'กำลังเปิด Qurlio…'}</p>
    {message && <button className="action" onClick={()=>{setMessage('');retryLoad(n=>n+1)}}>ลองอีกครั้ง</button>}
  </main>
  const open = (value:Screen)=>{setMessage('');setScreen(value)}
  return <>
    {message && <div role="status" className="bg-blue-50 p-2 text-center text-sm text-blue-900">{message}
      <button className="ml-3 underline" onClick={()=>setMessage('')}>ปิด</button></div>}
    {dashboard({user:session.user,open,logout})}
    {screen && <AuthDialog start={screen} session={session} done={changed} close={()=>setScreen(undefined)}/>}
  </>
}
