# ตั้งค่าบัญชี Qurlio และรหัสยืนยันทางอีเมล

## 1. เลือกสภาพแวดล้อม

- **ทดสอบแบบออฟไลน์** หลังดาวน์โหลด Docker images แล้ว ใช้ `sh scripts/verify-auth.sh` จากรากโปรเจกต์ ชุดนี้ใช้ GoTrue และ Mailpit ในเครื่อง ไม่ส่งอีเมลออกอินเทอร์เน็ต
- **พัฒนาในเครื่อง** ใช้ PostgreSQL ของ Compose และโปรเจกต์ Supabase สำหรับทดสอบแยกจาก Production เมื่อละค่า URL และคีย์ทั้งคู่ จะเปิดให้ใช้เฉพาะ Guest
- **Render Free** ใช้ URL Service เดิมเสิร์ฟ React และเปิด Analytics ภายในบน loopback ฐานข้อมูล Qurlio ใช้ schema `qurlio_demo` ใน Supabase ส่วนบัญชีอยู่ใน Supabase Auth โปรเจกต์เดียวกันตาม URL ที่ตั้งค่า
- แยกโปรเจกต์ Auth และฐานข้อมูลระหว่างทดสอบกับระบบจริง การแยก schema อย่างเดียวไม่แยกรายชื่อผู้ใช้ใน Auth หลีกเลี่ยงการสลับโปรเจกต์ Auth บนฐานข้อมูลเดิม เพราะ UUID เป็นตัวระบุเจ้าของ

## 2. เปิด Email Authentication

1. เปิด Supabase Dashboard แล้วตรวจชื่อและ Project Reference ให้ถูกสภาพแวดล้อม
2. ไปที่ Authentication → Sign In / Providers หรือ Providers → Email เปิด Email provider และเปิดอนุญาตให้สมัครสมาชิกใหม่
3. เปิด **Confirm email** แล้วบันทึก ระบบตรวจ `/auth/v1/settings` ก่อนสมัครและล็อกอิน หากเปิด Auto-confirm จะปฏิเสธการทำงาน ตรวจผู้ใช้เก่าที่เคยสมัครในช่วง Auto-confirm แยกต่างหาก เพราะการเปิด Confirm email ไม่ได้ตรวจอีเมลย้อนหลัง
4. ใน Email provider ตั้ง **Email OTP Length = 6** และ **Email OTP Expiration = 600 วินาที** ให้ตรงกับแบบฟอร์มและแม่แบบทั้งสอง หากเปลี่ยนเวลาต้องแก้ข้อความในอีเมลด้วย
5. ตั้งระยะห่างการส่งอีเมลอย่างน้อย 60 วินาที ตรวจ Authentication → Rate Limits ให้ตรงกับโควตา ตั้งรหัสผ่านขั้นต่ำ 8 ตัว เว็บตรวจว่ามีตัวอักษรและตัวเลข หากเพิ่มนโยบายเข้มกว่านี้ให้ทดสอบกับหน้าเปลี่ยนรหัสผ่านด้วย
6. ตรวจ Authentication → Users หลังทดสอบสมัคร ตรวจว่าไม่มีสิทธิ์เข้าใช้บัญชีก่อนยืนยันและมี Email confirmed หลังกรอกรหัส

เอกสาร [Email OTP](https://supabase.com/docs/guides/auth/auth-email-passwordless) · [Password authentication](https://supabase.com/docs/guides/auth/passwords) · [Supabase Auth REST API](https://github.com/supabase/auth/blob/master/openapi.yaml)

## 3. ตั้งค่า URL และแม่แบบอีเมล

หากหน้า Templates แสดง **Set up custom SMTP to edit templates** และปุ่ม Source ถูกปิด ให้ตั้งค่า Custom SMTP ตามข้อ 4 ก่อน แล้วกลับมาบันทึกแม่แบบทั้งสอง การตั้งจำนวนหลักและอายุ OTP อย่างเดียวจะไม่เพิ่มตัวเลขลงในอีเมลที่มีเพียงลิงก์ หลังบันทึกให้ขออีเมลใหม่ หากบัญชียืนยันแล้วให้ทดสอบผ่านเมนูลืมรหัสผ่าน

1. ไปที่ Authentication → URL Configuration ตั้ง Site URL เป็น origin จริงแบบ HTTPS เช่น `https://ชื่อบริการ.onrender.com` โดยไม่มี slash ท้าย URL สำหรับโปรเจกต์ทดสอบใช้ `http://localhost:8080` ตามพอร์ตที่เปิด
2. เพิ่ม Redirect URLs เฉพาะ URL ที่ควบคุม เช่น `http://localhost:8080/` สำหรับทดสอบ หรือ `https://ชื่อบริการ.onrender.com/` สำหรับระบบจริง เลี่ยง wildcard บนระบบจริง ไม่ต้องสร้าง callback เพิ่ม เพราะฟอร์มส่งรหัสตรงไปยัง Supabase ผ่าน URL Service
3. ไปที่ Authentication → Emails → Templates เปิด **Confirm signup** ตั้งหัวข้อ “ยืนยันอีเมลของคุณกับ Qurlio” แล้วคัดลอก HTML ทั้งไฟล์ [confirmation.html](../emails/confirmation.html) ลงใน Source
4. เปิด **Reset password** ตั้งหัวข้อ “รหัสตั้งรหัสผ่านใหม่สำหรับ Qurlio” วาง [recovery.html](../emails/recovery.html) แล้ว Save ทั้งสองรายการ
5. ตรวจว่ามี `{{ .Token }}` และไม่ใช้ `{{ .ConfirmationURL }}` แทนรหัส แม่แบบโหลดโลโก้จาก `{{ .SiteURL }}/qurlio.svg` หากโปรแกรมอีเมลบล็อก SVG หรือเข้าถึง localhost ไม่ได้ ยังอ่านชื่อ Qurlio และ OTP ได้
6. ทดสอบอีเมลทั้งสองชนิดกับกล่องทดสอบที่ได้รับอนุญาต ตรวจรหัสหกหลัก ภาษาไทย เวลาหมดอายุ 10 นาที และโฟลเดอร์สแปม การแก้ไฟล์ใน Git ไม่ได้อัปเดต Dashboard อัตโนมัติ

เอกสาร [Email Templates](https://supabase.com/docs/guides/auth/auth-email-templates) · [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)

## 4. SMTP และข้อจำกัดฟรี

- [Supabase Free](https://supabase.com/pricing) ระบุ 50,000 MAU และฐานข้อมูล 500 MB ต่อโปรเจกต์ ตัวเลข MAU ไม่ใช่โควตาส่งอีเมล
- [SMTP เริ่มต้นของ Supabase](https://supabase.com/docs/guides/auth/auth-smtp) จำกัดผู้รับเป็นอีเมลสมาชิกทีมขององค์กร และรวมการส่งอีเมลยืนยัน/กู้บัญชีได้ 2 ฉบับต่อชั่วโมง ใช้สำหรับทดสอบกับทีม หากต้องส่งให้ผู้ใช้ทั่วไปต้องตั้ง Custom SMTP
- [Resend Free](https://resend.com/docs/knowledge-base/account-quotas-and-limits) จำกัด 100 ฉบับต่อวันและ 3,000 ฉบับต่อเดือน นับทั้งส่งและรับ ตรวจโควตาและราคาใน Dashboard ก่อนใช้งานจริง หากต้องซื้อโดเมนหรืออัปเกรดแพ็กเกจให้ขออนุมัติก่อน
- [Supabase Rate Limits](https://supabase.com/docs/guides/auth/rate-limits) ยังมีผลร่วมกับโควตาของผู้ให้บริการ SMTP เมื่อเปิด Custom SMTP ผ่าน Dashboard ตรวจค่าจำกัดเริ่มต้น 30 ฉบับต่อชั่วโมง หากเปิดผ่าน Management API อาจยังเป็น 2 ฉบับต่อชั่วโมงจนปรับเอง

### ทดสอบด้วย Gmail SMTP โดยไม่ต้องซื้อโดเมน

1. แนะนำให้ใช้บัญชีแยกสำหรับทดสอบ เพราะผู้รับจะเห็นที่อยู่ Gmail ของผู้ส่ง เปิดการยืนยันแบบสองขั้นตอน แล้วเข้า [App Passwords](https://myaccount.google.com/apppasswords) ของบัญชีนั้น หากไม่มีตัวเลือก ให้ตรวจ [เงื่อนไขของ Google](https://support.google.com/accounts/answer/185833)
2. สร้างรหัสสำหรับ `Qurlio SMTP` แล้วกรอกเฉพาะในช่อง Password ของ Supabase → Authentication → Emails → SMTP Settings ห้ามใช้รหัสผ่านหลักหรือบันทึกรหัสในแชต ภาพสไลด์ โค้ด หรือไฟล์โครงการ
3. เปิด Enable Custom SMTP ใส่ Sender name เป็น Qurlio และใช้ Gmail เดียวกันใน Sender email กับ Username ตั้ง [Host และ Port](https://developers.google.com/workspace/gmail/imap/imap-smtp) เป็น `smtp.gmail.com` และ `465` (TLS) ตั้ง Minimum interval 60 วินาที ตรวจโปรเจกต์ก่อนบันทึกเพราะมีผลกับอีเมล Auth ทุกบัญชี
4. บันทึกแม่แบบทั้งสองตามข้อ 3 แล้วขออีเมลใหม่ด้วยบัญชีทดสอบ ตรวจว่ามี OTP 6 หลัก อย่าเผยรหัสในหลักฐานการทดสอบ
5. เมื่อเลิกใช้ ให้เปลี่ยนผู้ส่งใน Supabase และตรวจการส่งจริงก่อนเพิกถอนรหัส Qurlio SMTP ใน Google

### ตัวอย่างการใช้ Resend

1. ใช้โดเมนที่ได้รับอนุญาต ไปที่ Resend → Domains เพิ่มโดเมนหรือ subdomain ตั้ง DNS ตามค่า SPF และ DKIM ที่หน้าจอให้ รอให้ขึ้น Verified
2. สร้าง API key สำหรับส่งอีเมลเฉพาะโดเมน เก็บในที่จัดการความลับ
3. ใน Supabase → Authentication → Emails → SMTP Settings เปิด Enable Custom SMTP ตั้ง Sender name เป็น Qurlio และ Sender email เช่น `no-reply@โดเมนที่ยืนยันแล้ว`
4. ตั้ง Host `smtp.resend.com`, Port `587` สำหรับ STARTTLS หรือ `465` สำหรับ TLS, Username `resend`, Password เป็น API key ของ Resend และตั้ง Minimum interval 60 วินาที
5. บันทึกและทดสอบกับผู้รับที่อนุญาต ตรวจสถานะใน Resend โดยไม่คัดลอกรหัส OTP หรือเนื้อหาอีเมลลง log ไม่ต้องใส่ Resend key ใน Render, Compose หรือ Frontend

อ้างอิง [Resend SMTP](https://resend.com/docs/send-with-smtp)

## 5. Environment และคีย์ลงนาม

1. ใช้ Connect หรือ Project Settings → API Keys คัดลอก Project URL และ **Publishable key** ของโปรเจกต์เดียวกัน ห้ามใช้ Secret key, service_role หรือ JWT signing secret
2. เปิด Project Settings → JWT Keys / Signing Keys ตรวจอัลกอริทึมที่ใช้งานอยู่ ตั้ง `SUPABASE_JWT_ALG` ให้ตรง เลือก ES256 หรือ RS256 สำหรับคีย์ asymmetric ถ้าเป็น legacy HS256 ใช้โหมด HS256 ที่ตรวจลายเซ็นผ่าน Auth API ทุกครั้ง จึงช้ากว่า JWKS ไม่ต้องส่ง secret มาที่แอป
3. โหมด asymmetric ดึง public keys จาก `<SUPABASE_URL>/auth/v1/.well-known/jwks.json` ตรวจ issuer `<SUPABASE_URL>/auth/v1`, audience และ role `authenticated`, exp, sub และ session_id ระหว่างหมุนคีย์ข้ามอัลกอริทึม ผู้ใช้เดิมอาจต้องเข้าสู่ระบบใหม่
4. ห้ามสร้างตัวแปร `VITE_*` สำหรับความลับ ตรวจด้วย `git status --short` ว่าไม่มี .env หรือไฟล์สำรองถูกเพิ่ม

| ตัวแปร | Compose | Render Free |
|---|---|---|
| SUPABASE_URL | ตั้งที่ .env รากโปรเจกต์ เช่น https://PROJECT_REF.supabase.co | Environment ของ Web Service ไม่ใส่ /auth/v1 |
| SUPABASE_PUBLISHABLE_KEY | .env รากโปรเจกต์ | Environment ใช้ sb_publishable_… |
| SUPABASE_JWT_ALG | ES256, RS256 หรือ HS256 | ค่าเริ่มต้น ES256 ปรับตามคีย์จริง |
| SESSION_SECRET | Compose สร้างไฟล์สุ่มใน volume keys | render.yaml สร้างอัตโนมัติ ใช้ค่าเดิมทุกครั้งที่ restart |
| DIRECT_URL | ใช้ค่า PostgreSQL local ที่มีใน Compose | Supabase Session pooler พอร์ต 5432 เก็บเป็นความลับ |
| DATABASE_URL, PUBLIC_BASE_URL | กำหนดใน Compose | render-config.js สร้างจาก DIRECT_URL และ RENDER_EXTERNAL_URL |
| TRUST_PROXY_HOPS | 1 สำหรับ Nginx เดิม | 1 สำหรับ Render เดิม ตรวจอีกครั้งหากเพิ่ม proxy |

สร้างไฟล์ `.env` ที่ราก Qurlio เฉพาะเครื่องทดสอบ ไม่แก้ทับไฟล์ที่มีอยู่

```dotenv
SUPABASE_URL=https://PROJECT_REF.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_REPLACE_ME
SUPABASE_JWT_ALG=ES256
```

รัน `docker compose config --quiet` แล้ว `sh scripts/start-local.sh` เปิด http://localhost:8080 ใช้ hostname เดียวตลอดเพื่อให้ cookie ตรงกัน หากรัน Node โดยตรง ใช้ [backend/.env.example](../backend/.env.example) เป็นตัวอย่าง ตั้ง SESSION_SECRET ด้วยค่าสุ่มจาก `openssl rand -hex 32` หากเว้นว่าง Guest จะหมดอายุเมื่อโปรเซสเริ่มใหม่

อ้างอิง [JWT](https://supabase.com/docs/guides/auth/jwts) · [Signing Keys](https://supabase.com/docs/guides/auth/signing-keys) · [Sessions](https://supabase.com/docs/guides/auth/sessions)

## 6. Migration และการแยกข้อมูล

1. ก่อนอัปเกรดตรวจชื่อ host, database, schema และสิทธิ์ของ role ด้วยช่องทางที่ไม่แสดงรหัสผ่าน สำรอง schema เป้าหมายรวมตารางและประวัติ Prisma ทดสอบกู้ข้อมูลในฐานทดสอบที่แยกไว้
2. ใช้สำเนาฐานข้อมูลทดสอบ ตรวจจำนวน urls และ click_events ก่อนและหลัง ตรวจสถานะด้วย `cd backend && npx prisma migrate status` เมื่อแน่ใจว่า env ทั้งสอง URL เป็นฐานทดสอบ ใช้ `npm run generate` และ `npm run migrate` สำหรับฐานทดสอบดังกล่าวเท่านั้น หลีกเลี่ยง reset, db push และการแก้ไฟล์ Migration เก่าที่ใช้แล้ว
3. Compose รัน migration กับ PostgreSQL local และตั้งสิทธิ์เฉพาะ Docker อัตโนมัติ ห้ามนำ compose-roles.sql หรือข้อมูลรับรองของ Compose ไปใช้บน Supabase
4. Migration `202612160004_ownership` เพิ่ม user_id, guest_id แบบ nullable พร้อม constraint ห้ามมีทั้งคู่, ดัชนีและ auth_sessions แถวเดิมที่ไม่มีเจ้าของต้องมีทั้งคู่เป็น NULL เสมอ ไม่ย้ายข้อมูลเดิมให้ผู้สมัครใหม่ ทดสอบเปิดลิงก์เก่าและนับยอดคลิกต่อได้โดยไม่ปรากฏในประวัติส่วนตัว
5. user_id อ้างถึง sub ที่ตรวจแล้วจาก Supabase Auth โดยไม่มี FK ข้าม schema เพราะ Docker ใช้ฐานข้อมูลคนละตัวกับ Auth เปิด RLS บน urls, click_events และ auth_sessions ไม่เพิ่ม policy สำหรับ anon หรือ authenticated ตรวจว่า schema demo ไม่อยู่ในรายการ Exposed schemas และไม่มี policy เดิมที่เปิดอ่านกว้างเกินไป
6. การเชื่อมต่อ Prisma ของ Render อาจข้าม RLS ในฐานะเจ้าของตาราง จึงต้องคงเงื่อนไขเจ้าของใน Backend ทั้งการอ่าน เขียน และรวมยอด Analytics ของ Compose อ่านได้เฉพาะ id กับคอลัมน์เจ้าของจาก urls เพิ่มจากตาราง click_events
7. Render เดิมรัน migrate deploy ตอน start ผ่าน render-config.js ที่บังคับ schema qurlio_demo อย่ารัน Prisma CLI บน URL ที่ยังชี้ public ขณะเตรียม Render หากพบ migration ผิดปกติ หยุดตรวจสถานะและสำเนาสำรองก่อนแก้ไข ห้ามย้อนกลับไปใช้ API รุ่นที่เปิดอ่านประวัติรวม

## 7. Session และ API

- Browser เริ่มด้วย GET /api/auth/session ก่อนโหลดข้อมูล ใช้ cookie HttpOnly, SameSite=Lax และ Secure กับชื่อขึ้นต้น __Host- บน HTTPS เก็บเฉพาะรหัสสุ่มใน cookie บัญชี ฝั่ง DB เก็บ hash ของรหัสและ JWT/refresh token เข้ารหัสด้วยกุญแจที่สร้างจากรหัสสุ่ม ไม่บันทึกรหัสผ่านหรือ OTP
- เมื่อจดจำการเข้าสู่ระบบ อายุสูงสุด 30 วัน หากไม่เลือก เป็น session cookie สูงสุด 24 ชั่วโมง รีเฟรช access token เมื่อมีคำขอและเหลือเวลาไม่เกิน 60 วินาที Session ที่หมดอายุใช้ต่อไม่ได้และล้างออกเมื่อออก session ใหม่ การออกจากระบบลบ session ปัจจุบัน การตั้งรหัสผ่านใหม่ล้าง session บัญชีนั้นใน Qurlio
- Guest สร้างลิงก์แบบสุ่มและดูยอดคลิกในประวัติได้ การตั้งชื่อ แก้ไข กราฟ เปรียบเทียบและสถิติเชิงลึกตรวจสิทธิ์สมาชิกที่ API
- Guest ใช้ cookie ลงนาม อายุไม่เกิน 24 ชั่วโมง ปิดเบราว์เซอร์หรือล้าง cookie อาจทำให้ประวัติหาย ลิงก์ยังใช้ได้และไม่โอนไปบัญชีใหม่โดยอัตโนมัติ GET /:code และ GET /api/urls/:id/qr เป็นสาธารณะ
- POST JSON ที่ /api/auth/register, /login, /verify, /resend, /forgot, /reset, /profile, /password และ /logout ใช้ชื่อเส้นทางต่อท้าย /api/auth การยืนยันใช้ Supabase /verify โดยระบุ signup หรือ recovery เท่านั้น Recovery cookie ใช้ตั้งรหัสผ่านได้ครั้งเดียวภายใน 10 นาที ไม่เปิด Dashboard ส่วนตัว
- จำกัดต่อ IP ต่อรอบ 60 วินาที แยกสมัคร 5, login 10, verify 10, resend และ forgot รวม 5, reset และเปลี่ยนรหัสผ่านรวม 5 ตัวนับอยู่ในหน่วยความจำของแต่ละ instance อาจเริ่มใหม่เมื่อ restart ผู้ใช้หลัง NAT และคำขอจากเซิร์ฟเวอร์เดียวกันอาจชนโควตา Supabase

## 8. ตรวจสอบก่อน Deploy

1. รัน `npm --prefix backend test`, `npm --prefix frontend test`, `npm --prefix frontend run build` และ `docker compose config --quiet`
2. รัน `sh scripts/verify-history.sh` เพื่อทดสอบ Guest สมัครและยืนยันบัญชีทดสอบ ตรวจประวัติสมาชิก 1,000 แถวและออกจากระบบ ใช้ GoTrue ในเครื่องกับ Mailpit บนพอร์ต 18080 และ 18081
3. รัน `sh scripts/verify-auth.sh` บนเครื่องที่มี Docker และ Node 24 ใช้พอร์ต 18125, 18126 และรอส่งรหัสใหม่ 61 วินาที สคริปต์สร้างโปรเจกต์สุ่มและลบเฉพาะทรัพยากรของโปรเจกต์ทดสอบเมื่อจบ Mailpit เปิดเฉพาะ loopback ชุด GoTrue ใช้ HS256 และคีย์ชั่วคราว ไม่ใช้คีย์ Production
4. ตรวจ JWKS กับโปรเจกต์ทดสอบที่ใช้คีย์จริงและส่งอีเมลปลายทางทดสอบที่ได้รับอนุญาต โดยแยกจากการทดสอบ GoTrue ในเครื่องและ JWKS จำลอง ตรวจชื่อแอป โลโก้ การส่งซ้ำ สแปม การหมดอายุ และระยะเวลารับอีเมล
5. ตรวจ Render มี Web Service เดียว plan free, autoDeployTrigger off, env ครบ, Site URL เป็น HTTPS, migration ตรง schema และมีแผนสำรองข้อมูล จากนั้นรออนุมัติก่อน Deploy และตรวจ /healthz, การแยกสองบัญชี และลิงก์สาธารณะหลังเปิดใช้จริง
