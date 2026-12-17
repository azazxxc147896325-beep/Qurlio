import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Eye, EyeOff, LoaderCircle, MailCheck, X } from 'lucide-react'
import { auth, AuthError, masked, strength, validEmail, type Screen, type Session, type User } from './auth'

const titles = {
  login:'เข้าสู่ระบบ',register:'สมัครสมาชิก',forgot:'ลืมรหัสผ่าน',verify:'ยืนยันอีเมล',
  reset:'ตั้งรหัสผ่านใหม่',profile:'แก้ไขชื่อผู้ใช้',password:'เปลี่ยนรหัสผ่าน'
}
const buttons = {
  login:'เข้าสู่ระบบ',register:'สมัครและรับรหัส',forgot:'ส่งรหัสทางอีเมล',verify:'ยืนยันรหัส',
  reset:'บันทึกรหัสผ่านใหม่',profile:'บันทึกชื่อ',password:'เปลี่ยนรหัสผ่าน'
}

function Password({label,name,value,set,error,auto}:{label:string,name:string,value:string,set:(v:string)=>void,error?:string,auto:string}) {
  const [visible,show] = useState(false)
  return <div>
    <label htmlFor={'auth-'+name}>{label}</label>
    <div className="field mt-1 flex items-center gap-2 py-0">
      <input id={'auth-'+name} type={visible?'text':'password'} name={name} required maxLength={128}
        autoComplete={auto} className="h-11 min-w-0 flex-1" value={value} onChange={e=>set(e.target.value)}
        aria-invalid={!!error} aria-describedby={error ? name+'-error':undefined}/>
      <button type="button" className="grid size-10 place-items-center text-slate-600" aria-label={(visible?'ซ่อน':'แสดง')+label}
        onClick={()=>show(!visible)}>{visible?<EyeOff size={19}/>:<Eye size={19}/>}</button>
    </div>
    {error && <p id={name+'-error'} className="mt-1 text-red-700">{error}</p>}
  </div>
}

function Otp({code,set}:{code:string,set:(v:string)=>void}) {
  return <label className="block">
    <span className="sr-only">รหัสยืนยัน 6 หลัก</span>
    <div className="relative grid grid-cols-6 gap-1.5 sm:gap-2">
      {Array.from({length:6},(_,i)=><span aria-hidden="true" key={i}
        className={'otp-cell grid h-13 place-items-center rounded-xl border text-xl font-semibold '+(i===Math.min(code.length,5)?'border-blue-600 bg-blue-50':'border-slate-300')}>{code[i]}</span>)}
      <input name="otp" inputMode="numeric" autoComplete="one-time-code" autoFocus required
        className="absolute inset-0 size-full cursor-text opacity-0" value={code}
        onChange={e=>set(e.target.value.replace(/\D/g,'').slice(0,6))}
        onPaste={e=>{e.preventDefault();set(e.clipboardData.getData('text').replace(/\D/g,'').slice(0,6))}}
        onClick={e=>e.currentTarget.setSelectionRange(code.length,code.length)}/>
    </div>
  </label>
}

type Props = {start:Screen,session:Session,done:(user:User|null,message:string)=>void,close:()=>void}

export function AuthDialog({start,session,done,close}:Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const locked = useRef(false)
  const [page,change] = useState(start)
  const [source,from] = useState<Screen>('register')
  const [email,setEmail] = useState('')
  const [name,setName] = useState(session.user?.name || '')
  const [password,setPassword] = useState('')
  const [confirm,setConfirm] = useState('')
  const [current,setCurrent] = useState('')
  const [remember,setRemember] = useState(false)
  const [code,setCode] = useState('')
  const [until,countdown] = useState(0)
  const [seconds,tick] = useState(0)
  const [busy,setBusy] = useState(false)
  const [error,warn] = useState('')
  const [notice,notify] = useState('')
  const recovery = source==='forgot'
  const newPassword = ['register','password','reset'].includes(page)
  const needName = page==='register' || page==='profile'
  const needEmail = ['login','register','forgot'].includes(page)
  const score = strength(password)
  const validName = name.trim().length>=2 && name.trim().length<=50
  const ready = (!needEmail || validEmail(email.trim())) && (!needName || validName) &&
    (page!=='login' || !!password) && (!newPassword || (!!score && confirm===password)) &&
    (page!=='password' || !!current) && (page!=='verify' || code.length===6)

  useEffect(()=>{dialog.current?.showModal()},[])
  useEffect(()=>{
    dialog.current?.querySelector<HTMLInputElement>('input')?.focus()
  },[page])
  useEffect(()=>{
    if (!until) return
    const timer=setInterval(()=>{
      const left=Math.max(0,Math.ceil((until-Date.now())/1000))
      tick(left)
      if (!left) clearInterval(timer)
    },500)
    return ()=>clearInterval(timer)
  },[until])
  function go(next:Screen) {
    setPassword('');setConfirm('');setCurrent('');setCode('')
    warn('');notify('');change(next)
  }
  function sent() {
    tick(60);countdown(Date.now()+60000)
    notify(recovery || page==='forgot' ? 'หากมีบัญชีนี้ ระบบจะส่งรหัสตั้งรหัสผ่านใหม่ หากไม่ได้รับ ให้ตรวจสแปมหรือขอรหัสอีกครั้ง' : 'ตรวจสอบกล่องจดหมายและโฟลเดอร์สแปม')
  }
  async function submit(e?:FormEvent) {
    e?.preventDefault()
    const resend = !e
    if (locked.current || (resend ? seconds>0 : !ready)) return
    locked.current=true
    setBusy(true);warn('');notify('')
    try {
      if (resend) {
        await auth(recovery?'forgot':'resend',{email})
        setCode('');sent()
        dialog.current?.querySelector('input')?.focus()
      } else if (page==='register' || page==='forgot') {
        await auth(page,page==='register'?{email,name,password}:{email})
        from(page);go('verify');sent()
      } else if (page==='password' || page==='reset') {
        await auth(page,page==='password'?{password,current}:{password})
        done(null,'ตั้งรหัสผ่านใหม่แล้ว กรุณาเข้าสู่ระบบอีกครั้ง')
      } else {
        const body = page==='profile' ? {name} : page==='login' ? {email,password,remember}
          : {email,token:code,type:recovery?'recovery':'signup'}
        const result = await auth<{user:User,recovery?:boolean}>(page,body)
        if (result.recovery) go('reset')
        else done(result.user,page==='profile'?'บันทึกชื่อแล้ว':page==='verify'?'ยืนยันอีเมลสำเร็จ':'เข้าสู่ระบบสำเร็จ')
      }
    } catch (err) {
      if (err instanceof AuthError && err.code==='email_not_confirmed' && page==='login') {
        from('login');go('verify');notify('บัญชีนี้ยังไม่ได้ยืนยันอีเมล กดส่งรหัสอีกครั้งเพื่อรับรหัสใหม่')
      } else if (page==='reset') {
        go('forgot');warn('ตั้งรหัสผ่านไม่สำเร็จ กรุณาขอรหัสใหม่และเลือกรหัสผ่านที่ต่างจากเดิม')
      } else {
        if (page==='verify') setCode('')
        warn(err instanceof AuthError ? err.message : 'เชื่อมต่อไม่ได้ กรุณาลองอีกครั้ง')
      }
    } finally {locked.current=false;setBusy(false)}
  }
  return <dialog ref={dialog} aria-labelledby="auth-title" className="auth-dialog" onCancel={e=>{if(busy)e.preventDefault()}} onClose={close}>
    <div className="flex items-center justify-between">
      {page==='verify'?<MailCheck size={36} className="text-blue-600"/>:<img width={36} height={36} alt="Qurlio" src="/qurlio-icon.png"/>}
      <button type="button" className="icon" aria-label="ปิด" disabled={busy} onClick={close}><X/></button>
    </div>
    <h2 id="auth-title" className="mt-4 text-2xl">{titles[page]}</h2>
    {!session.enabled ? <p role="status" className="mt-3">ยังไม่ได้ตั้งค่า Supabase Auth ใช้โหมดผู้เยี่ยมชมได้ตามปกติ</p> :
    <form onSubmit={submit} className="mt-4 text-sm">
      <fieldset disabled={busy} className="grid min-w-0 gap-4">
        {page==='login' && <p className="text-slate-600">เปิดประวัติและดูสถิติลิงก์ของคุณบนทุกอุปกรณ์</p>}
        {page==='register' && <p className="text-slate-600">ใช้รหัส 6 หลักที่ส่งทางอีเมลเพื่อเปิดบัญชี</p>}
        {page==='forgot' && <p className="text-slate-600">กรอกอีเมลที่ใช้สมัครเพื่อขอรหัสตั้งรหัสผ่านใหม่</p>}
        {page==='verify' && <>
          <p className="break-all text-slate-600">กรอกรหัส 6 หลักสำหรับ {masked(email)}</p>
          <Otp code={code} set={setCode}/>
        </>}
        {needName && <label>ชื่อผู้ใช้
          <input className="field mt-1 block w-full" name="name" autoComplete="nickname" required maxLength={50}
            value={name} onChange={e=>setName(e.target.value)} aria-invalid={!!name && !validName}/>
          {name && !validName && <span className="text-red-700">ใช้ชื่อ 2–50 ตัวอักษร</span>}
        </label>}
        {needEmail && <label>อีเมล
          <input type="email" className="field mt-1 block w-full" name="email" autoComplete="email" maxLength={254}
            placeholder="name@example.com" required value={email} onChange={e=>setEmail(e.target.value)} aria-invalid={!!email && !validEmail(email)}/>
          {email && !validEmail(email) && <span className="text-red-700">กรอกอีเมลให้ครบถ้วน</span>}
        </label>}
        {page==='password' && <Password label="รหัสผ่านปัจจุบัน" name="current" value={current} set={setCurrent} auto="current-password"/>}
        {(page==='login'||newPassword) && <Password key={page} label={page==='reset'||page==='password'?'รหัสผ่านใหม่':'รหัสผ่าน'}
          name="password" value={password} set={setPassword} auto={newPassword?'new-password':'current-password'}/>}
        {newPassword && <>
          <div className="-mt-2 text-xs text-slate-600">
            <div className="mb-1 flex gap-1" aria-hidden="true">{[1,2,3].map(n=><span key={n} className={'h-1 flex-1 rounded '+(score<n?'bg-slate-200':score===1?'bg-amber-500':score===2?'bg-blue-600':'bg-teal-600')}/>)}</div>
            <p aria-live="polite">{['อย่างน้อย 8 ตัว มีตัวอักษรและตัวเลข','พอใช้','ดี','แข็งแรง'][score]}</p>
          </div>
          <Password label="ยืนยันรหัสผ่าน" name="confirm" value={confirm} set={setConfirm} auto="new-password"
            error={confirm && confirm!==password?'รหัสผ่านไม่ตรงกัน':undefined}/>
        </>}
        {page==='login' && <div className="flex flex-wrap justify-between gap-2">
          <label className="flex items-center gap-2"><input type="checkbox" name="remember" className="size-4 accent-blue-600" checked={remember} onChange={e=>setRemember(e.target.checked)}/>จดจำการเข้าสู่ระบบ</label>
          <button type="button" className="auth-link" onClick={()=>go('forgot')}>ลืมรหัสผ่าน</button>
        </div>}
        {notice && <p role="status" className="text-slate-600">{notice}</p>}
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{error}</p>}
        <button type="submit" className="action w-full" disabled={!ready || busy}>
          {busy && <LoaderCircle className="motion-safe:animate-spin" size={18}/>}{busy?'กำลังดำเนินการ…':buttons[page]}
        </button>
        {page==='verify' && <div className="flex flex-wrap justify-between gap-2">
          <button className="auth-link" type="button" onClick={()=>go(source)}>แก้ไขอีเมล</button>
          <button className="auth-link" type="button" disabled={seconds>0} onClick={()=>void submit()}>ส่งรหัสอีกครั้ง{seconds>0?' ('+seconds+' วินาที)':''}</button>
        </div>}
        {page==='login' && <p className="text-center text-slate-600">ยังไม่มีบัญชี? <button type="button" className="auth-link" onClick={()=>go('register')}>สมัครสมาชิก</button></p>}
        {(page==='register'||page==='forgot') && <button className="auth-link" type="button" onClick={()=>go('login')}>กลับไปเข้าสู่ระบบ</button>}
      </fieldset>
    </form>}
  </dialog>
}
