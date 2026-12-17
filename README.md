# Qurlio

[เปิด Qurlio บน Render](https://qurlio.onrender.com/) เพื่อย่อลิงก์ ดาวน์โหลด QR Code และดูยอดคลิกรายวันตามเวลาไทย

### ทดลองใช้งาน

1. วาง URL ที่ขึ้นต้นด้วย `https://` ตั้งชื่อเล่นได้ตามต้องการ แล้วกด **ย่อลิงก์** ใช้โหมดผู้เยี่ยมชมได้ทันที
2. เปิดลิงก์สั้นหรือสแกน QR จากอีกอุปกรณ์ โดยไม่ต้องเข้าสู่ระบบ จากนั้นกลับมากดรีเฟรชข้อมูลและตรวจยอดคลิกในประวัติ
3. เลือกลิงก์ในกราฟเพื่อเทียบยอดย้อนหลัง 7, 30 หรือ 90 วัน ผู้ประเมินที่ได้รับบัญชีสาธิตให้กด **เข้าสู่ระบบ** ด้วยข้อมูลที่ส่งแยกไว้

Render Free อาจใช้เวลาเริ่มระบบหลังไม่มีผู้ใช้งาน หากเห็นหน้ารอ ให้รอจนหน้า Qurlio แสดงขึ้นก่อนทดสอบ หลีกเลี่ยงการใส่ลิงก์ที่มีข้อมูลส่วนตัวหรือโทเคน เพราะผู้ที่มีลิงก์สั้นหรือ QR สามารถเปิดปลายทางได้

### เปรียบเทียบยอดเข้าชม

ภาพรวมแสดงยอดเปิดผ่าน QR ของทุกลิงก์ในบัญชี ยอดนี้รวมอยู่ในคลิกรวมทุกลิงก์แล้ว

กด **เปรียบเทียบยอดเข้าชม** ข้างช่องค้นหาประวัติลิงก์ ค้นหาและเลือก 1–5 รายการ เลือก 7, 30 หรือ 90 วันรวมวันนี้ตามเวลาไทย กราฟรายชั่วโมงรวมเหตุการณ์ที่เกิดชั่วโมงเดียวกันทุกวัน กราฟรายวันแยกยอดตามวันที่ กดชื่อลิงก์เพื่อดูเวลาของแต่ละรายการล่าสุดก่อน และเลือกช่องทางเพื่อกรองกราฟกับตารางเวลา

| ช่องทาง | วิธีนับ |
|---|---|
| ลิงก์ | เปิด `/:code` รวม QR ที่เคยดาวน์โหลดก่อนเปลี่ยนระบบ |
| QR | เปิด `/qr/:code` จาก QR รุ่นใหม่ หรือเปิด URL นี้ที่ถูกคัดลอกไป |

หน้าเปรียบเทียบนับเฉพาะยอดตั้งแต่เริ่มแยกช่องทาง ประวัติและสถิติเดิมยังอยู่ครบ

ดาวน์โหลด QR ใหม่จากประวัติก่อนพิมพ์สื่อเพื่อแยกช่องทางได้ การสร้างหรือสแกนโดยไม่เปิด URL ไม่เพิ่มยอด การนับรวมการเปิดซ้ำและอาจรวมบอต ไม่ใช่จำนวนผู้ใช้ไม่ซ้ำ

- `GET /api/urls/compare?ids=<uuid>,<uuid>&days=7` รับ UUID ของเจ้าของปัจจุบันเท่านั้น ตอบ 400 หากข้อมูลผิดหรือซ้ำ และ 404 หากมีลิงก์ที่ไม่มีสิทธิ์ กราฟเติมศูนย์เมื่อไม่มีข้อมูลในช่วงนั้น
- `GET /api/urls/:id/times?days=7&source=qr` คืนเวลา UTC และช่องทางครั้งละ 20 รายการ ส่ง `next` กลับใน `before` เพื่อดูรายการเก่า ละ `source` เพื่อดูทั้งหมด หรือใช้ `link` หรือ `qr`
- ใช้ migration `202612170005_click_source` ก่อนเริ่มบริการทั้งสอง การเปลี่ยนนี้เพิ่มคอลัมน์เดียว ไม่เก็บ IP หรือตัวระบุผู้เข้าชมเพิ่ม

### เทคโนโลยี

| ส่วน | เครื่องมือ |
|---|---|
| หน้าเว็บ | React 19, TypeScript, Vite, Tailwind CSS, Recharts |
| API และสถิติ | Node.js 24, Express 5, Prisma 6, qrcode |
| ฐานข้อมูลและบัญชี | PostgreSQL, Supabase Auth, Email OTP, JWT |
| สภาพแวดล้อม | Docker Compose และ Nginx ในเครื่อง, Render Free และ Supabase สำหรับเดโม |

[ดู DFD Level 0, ER Diagram, Microservices และฟังก์ชันเสริมข้อ 6](docs/assignment-th.md)

## บัญชีและการยืนยันอีเมล

อ่าน [คู่มือ Supabase Auth, OTP, SMTP และ Migration ภาษาไทย](docs/auth-th.md) ก่อนเชื่อมต่อโปรเจกต์จริง

- เปิดเว็บโดยไม่ตั้งค่า Auth ได้ในโหมด Guest ประวัติแยกตาม cookie ที่ลงนามและมีอายุสูงสุด 24 ชั่วโมง สมาชิกต้องยืนยันอีเมลก่อนดูข้อมูลส่วนตัว
- ตั้งค่า `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` และ `SUPABASE_JWT_ALG` สำหรับ URL Service เท่านั้น เปิด Confirm email และตั้ง OTP หกหลัก 600 วินาที ใช้ [อีเมลสมัครสมาชิก](emails/confirmation.html) และ [อีเมลกู้บัญชี](emails/recovery.html)
- ทดสอบระบบบัญชีแยกจากฐานข้อมูลจริงด้วย `sh scripts/verify-auth.sh` ใช้ GoTrue และ Mailpit ชั่วคราวใน Docker ลิงก์เดิมไม่มีเจ้าของและไม่ถูกโอนให้บัญชีใหม่
- เมื่อเรียก API ด้วยเครื่องมืออื่น เริ่มจาก GET /api/auth/session และเก็บ cookie เพื่อใช้กับคำขอถัดไป

## เปิดด้วย Docker Compose

เปิด Docker Desktop แล้วรันจากโฟลเดอร์ Qurlio

```sh
./scripts/start-local.sh
```

เปิด [Dashboard](http://localhost:8080) ใช้ PostgreSQL ใน Docker แยกจาก Supabase และไม่ต้องตั้งไฟล์ .env ข้อมูลเดิมใน Supabase จะไม่ปรากฏบนเว็บนี้ หากพอร์ตซ้ำใช้ `QURLIO_PORT=8081 ./scripts/start-local.sh` และเปิดพอร์ต 8081

```mermaid
flowchart LR
  B[Browser] -->|localhost 8080| F[React + Nginx]
  F -->|API และลิงก์สั้น| U[URL Service]
  U -->|HTTP พร้อม Bearer token| A[Analytics Service]
  subgraph PostgreSQL
    L[(urls)]
    C[(click_events)]
  end
  U -->|HTTPS| S[Supabase Auth]
  U --> L
  A --> C
```

- db เริ่มก่อน migrate ซึ่งสร้างตาราง ตั้งสิทธิ์และสร้าง token ครั้งแรก สถานะ Exited 0 ของ migrate คือทำงานสำเร็จ
- url-service จัดการลิงก์และ QR ส่วน analytics-service บันทึกเหตุการณ์และคำนวณสถิติ ใช้ PostgreSQL ร่วมกัน URL Service จัดการ urls และ auth_sessions ส่วน Analytics อ่านเฉพาะ id, user_id, guest_id ของ urls เพื่อกรองยอดคลิกตามเจ้าของ
- หาก Analytics ไม่ตอบภายใน 3 วินาที URL Service ยังส่ง 302 ได้ แต่อาจขาดยอดคลิก ไม่มีคิวส่งซ้ำ การอ่านสถิติที่ล้มเหลวตอบ 503
- เปิดเฉพาะ frontend ที่ loopback ของเครื่องนี้ ใช้รหัสฐานข้อมูลและ scripts/compose-roles.sql เฉพาะเดโมใน Docker ห้ามใช้กับ Supabase หรือ production
- `docker compose logs -f url-service analytics-service` ดูบันทึกการทำงาน และ `docker compose down` หยุดระบบโดยเก็บข้อมูลใน volume
- `node scripts/check-compose.mjs` ใช้ Node.js 24 ทดสอบทั้งระบบ โดยเพิ่มลิงก์ example.org และหนึ่งคลิกในฐานข้อมูลเดโม หากเปลี่ยนพอร์ตให้กำหนด QURLIO_PORT ค่าเดียวกัน

## รันแบบเดิมโดยไม่ใช้ Docker

ใช้ Node.js 24 และ PostgreSQL ในฐานข้อมูลแยกสำหรับโปรเจกต์นี้ ถ้าไม่ได้ตั้ง ANALYTICS_URL จะใช้โมดูลสถิติใน process เดียวตามเดิม

```sh
cd backend
npm install
cp -n .env.example .env
```

ทดสอบด้วย `npm test` ได้หลังติดตั้งแพ็กเกจ ชุดทดสอบใช้ PGlite ในหน่วยความจำและไม่เขียนข้อมูลลง Supabase

ตั้งค่า DATABASE_URL สำหรับ API, DIRECT_URL สำหรับ migration และ PUBLIC_BASE_URL เป็น URL ของ API ในไฟล์ .env ก่อนรันคำสั่งต่อไปนี้

สำหรับ Supabase ให้ใช้ PostgreSQL connection string จากหน้า Connect ของโปรเจกต์ทั้งสองค่า โดยใช้การเชื่อมต่อแบบ Direct หรือ Session สำหรับ migration เก็บรหัสผ่านไว้ใน .env เท่านั้น คีย์ของ Supabase API ใช้แทน connection string ไม่ได้

Migration เปิด Row Level Security บน urls, click_events และ auth_sessionsโดยไม่มี policy สำหรับผู้ใช้ทั่วไป ให้ API เชื่อมต่อด้วย role เจ้าของตารางและเก็บข้อมูลเชื่อมต่อไว้ฝั่ง server

```sh
npm run generate
npm run migrate
npm run check:db
npm test
npm start
```

### ไอคอนเว็บไซต์

- เมื่อไอคอนอยู่ในจอ 120 ms เบราว์เซอร์จะโหลดรายการ suffix จากไฟล์ของแอป แล้วขอรูปจาก `https://icons.bitwarden.net/<domain>/icon.png` โดยไม่ส่ง referrer, path, query หรือ subdomain ของลิงก์ ผู้ให้บริการเห็น IP ของผู้ชมและโดเมนหลัก
- ใช้ `tldts` ตรวจ Public Suffix List และข้าม IP, ชื่อภายในที่ตรวจพบ, private suffix และโดเมนที่ไม่รู้จัก ไม่มีการตรวจ DNS จึงระบุโดเมนสาธารณะที่ใช้เฉพาะภายในองค์กรไม่ได้ทั้งหมด
- ใช้รูปเดียวต่อโดเมนหลักในหน้าเว็บที่เปิดอยู่ หากรูปเสียหรือใช้เวลาเกิน 8 วินาทีจะแสดงอักษรแรกจนโหลดหน้าใหม่ ไม่มี proxy หรือการเก็บรูปในฐานข้อมูล

### ประวัติลิงก์และชื่อเล่น

- POST รับ `alias` เพิ่มได้ไม่เกิน 80 ตัวอักษร ใช้ `PATCH /api/urls/:id` กับ `{"alias":"แคมเปญ"}` หรือส่งค่าว่างเพื่อล้างชื่อ แก้ได้เฉพาะเจ้าของบัญชีหรือ Guest ที่สร้างลิงก์
- `GET /api/urls?q=demo&page=1&size=10&sort=newest` ค้นทั้งฐานข้อมูล เลือก size 10, 25, 50 และ sort newest, oldest, most, least ได้ ส่ง recent เป็น UUID คั่นด้วยจุลภาคสูงสุด 5 ค่าเพื่อจัดลิงก์ล่าสุดไว้ก่อน
- `items` และ `total` อิงผลค้นหา ส่วน `linkCount` และ `clickCount` นับทุกลิงก์ เมื่อไม่มีพารามิเตอร์ API ยังตอบเป็นอาร์เรย์แบบเดิม
- รัน `sh scripts/verify-history.sh` ด้วย Docker Compose, Node และ agent-browser เพื่อทดสอบผ่านพอร์ต 18080 สคริปต์สร้างโปรเจกต์แยก เพิ่มข้อมูลจำลอง 1,000 ลิงก์ และลบเฉพาะโปรเจกต์ทดสอบพร้อม volume หลังจบ ตรวจผล errors, console และ HTTP 400–599 ที่ท้ายคำสั่ง
- Migration `202612160003_link_alias` เพิ่มคอลัมน์ nullable ให้ตรวจว่ารัน migrate และตั้งสิทธิ์ Compose เวอร์ชันใหม่แล้วก่อนเปิดใช้ API

ส่ง POST /api/urls ด้วย JSON `{"originalUrl":"https://example.org/"}` แล้วเปิด shortUrl เพื่อบันทึกคลิก ดูประวัติที่ GET /api/urls และใช้ id ที่ได้กับ GET /api/urls/:id/qr และ GET /api/urls/:id/stats

## ข้อจำกัดของเดโม

- ประวัติและสถิติเป็นข้อมูลเฉพาะเจ้าของ ผู้มีลิงก์สั้นหรือ QR เปิดปลายทางได้โดยไม่ต้องเข้าสู่ระบบ ห้ามใส่ข้อมูลลับใน URL
- รับเฉพาะ HTTP และ HTTPS ไม่มีข้อมูลเข้าสู่ระบบ ความยาวไม่เกิน 4,096 ตัวอักษรทั้งก่อนและหลังแปลงเป็น URL มาตรฐาน ระบบไม่ได้ตรวจความน่าเชื่อถือของเว็บไซต์ปลายทาง
- โควตาต่อ IP ในแต่ละรอบ 60 วินาที แยกเป็นสร้างลิงก์ 10 ครั้ง อ่าน API 120 ครั้ง และเรียกลิงก์สั้น 240 ครั้ง รวมคำขอที่ไม่ผ่านการตรวจสอบ เมื่อเกินจะตอบ 429 พร้อม Retry-After เป็นวินาที
- ตัวนับอยู่ในหน่วยความจำของแต่ละ process และเริ่มใหม่เมื่อรีสตาร์ต หากขยายหลาย instance ต้องใช้ตัวนับร่วม
- ค่าเริ่มต้น TRUST_PROXY_HOPS=0 ใช้ IP ที่เชื่อมต่อโดยตรง หากอยู่หลัง reverse proxy ตรวจจำนวน proxy ที่เชื่อถือได้ทุกเส้นทางก่อนปรับค่า มิฉะนั้นผู้ใช้หลายคนอาจแชร์โควตาเดียวกัน
- ใช้เว็บและ API บน origin เดียวกัน ทดสอบด้วย HTTPS และตรวจสิทธิ์ของ Supabase Data API ก่อนเปิดให้บุคคลอื่นใช้

## Dashboard

ใช้ Node.js 24 เปิด Terminal ที่โฟลเดอร์โปรเจกต์

```sh
cd frontend
npm install
npm run build
cd ../backend
npm start
```

เปิด http://localhost:3000 หลัง build แล้ว Express จะให้บริการทั้งหน้าเว็บและ API หากต้องการแก้หน้าเว็บระหว่างพัฒนา ให้เปิดอีก Terminal ใน frontend แล้วรัน `npm run dev` โดย Vite จะส่งคำขอ /api ไปยังพอร์ต 3000

เมื่อนำขึ้นออนไลน์ ให้ build frontend ก่อนเริ่ม backend และตั้ง PUBLIC_BASE_URL เป็น URL สาธารณะของเซิร์ฟเวอร์ เพื่อให้ลิงก์และ QR ใช้งานจากอุปกรณ์อื่นได้

## เดโมบน Render Free

1. ตรวจว่า Render ไม่มีวิธีชำระเงินที่ผูกอยู่และ Supabase อยู่ในแผน Free หากหน้าสรุปมีค่าใช้จ่ายให้หยุดก่อนยืนยัน
2. ใน Render Dashboard เลือก New → Blueprint เชื่อม GitHub เลือก Qurlio สาขา main และใช้ render.yaml ที่รากโปรเจกต์
3. ตั้ง DIRECT_URL จาก Supabase Session pooler พอร์ต 5432 และตัวแปร Auth ตาม [คู่มือ](docs/auth-th.md) ตรวจว่า SESSION_SECRET ถูกสร้างและเก็บเป็นความลับ
4. ตรวจให้มีเพียง Web Service เดียว แผน Free แล้วเลือก Deploy Blueprint ตรวจ /healthz และสแกน QR ที่สร้างจากโดเมน HTTPS จริง

Express เสิร์ฟไฟล์ React และ URL API บนพอร์ตของ Render ส่วน Analytics รันเป็นอีก process บน loopback ภายในเครื่องเดียวกัน ทั้งคู่ deploy และหยุดพร้อมกัน การตั้งค่านี้ต่างจาก Docker Compose ที่แยกคอนเทนเนอร์

สคริปต์เริ่มระบบสร้าง token ชั่วคราวและกำหนด PUBLIC_BASE_URL จาก RENDER_EXTERNAL_URL ใช้ Prisma migrate deploy บน schema qurlio_demo เท่านั้น ประวัติและสถิติกรองตามเจ้าของที่ตรวจสอบแล้ว ทั้งสอง process ใช้บัญชีฐานข้อมูลเดียวกัน การแยก schema ไม่ได้จำกัดสิทธิ์ของบัญชีดังกล่าว

ปิด auto deploy ไว้ หากต้องการอัปเดตโค้ดให้เลือก Manual Deploy และตรวจการตั้งค่า Blueprint ก่อน sync หาก deploy มีปัญหา ตรวจความเข้ากันได้ของ migration และใช้เฉพาะรุ่นที่บังคับแยกข้อมูลเจ้าของแล้ว
