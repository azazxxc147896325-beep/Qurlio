# Qurlio

API สำหรับย่อลิงก์ สร้าง QR Code และดูยอดคลิกรายวันตามเวลาไทย พัฒนาด้วย Express 5 และ Prisma 6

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
  U --> L
  A --> C
```

- db เริ่มก่อน migrate ซึ่งสร้างตาราง ตั้งสิทธิ์และสร้าง token ครั้งแรก สถานะ Exited 0 ของ migrate คือทำงานสำเร็จ
- url-service จัดการลิงก์และ QR ส่วน analytics-service บันทึกเหตุการณ์และคำนวณสถิติ ใช้ PostgreSQL ร่วมกัน แต่ละ role อ่านและเพิ่มแถวได้เฉพาะตารางของตัวเอง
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

Migration เปิด Row Level Security บนทั้งสองตารางโดยไม่มี policy สำหรับผู้ใช้ทั่วไป ให้ API เชื่อมต่อด้วย role เจ้าของตารางและเก็บข้อมูลเชื่อมต่อไว้ฝั่ง server

```sh
npm run generate
npm run migrate
npm run check:db
npm test
npm start
```

ส่ง POST /api/urls ด้วย JSON `{"originalUrl":"https://example.org/"}` แล้วเปิด shortUrl เพื่อบันทึกคลิก ดูประวัติที่ GET /api/urls และใช้ id ที่ได้กับ GET /api/urls/:id/qr และ GET /api/urls/:id/stats

## ข้อจำกัดของเดโม

- ทุกคนเห็น URL ต้นฉบับ ลิงก์สั้น และสถิติผ่าน API ได้ ห้ามใส่ข้อมูลลับหรือลิงก์ส่วนตัว ตรวจและนำข้อมูลส่วนตัวออกก่อนเผยแพร่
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
3. ใส่เฉพาะค่า DIRECT_URL จาก backend/.env ในช่องลับของ Render ใช้ Supabase Session pooler พอร์ต 5432
4. ตรวจให้มีเพียง Web Service เดียว แผน Free แล้วเลือก Deploy Blueprint ตรวจ /healthz และสแกน QR ที่สร้างจากโดเมน HTTPS จริง

Express เสิร์ฟไฟล์ React และ URL API บนพอร์ตของ Render ส่วน Analytics รันเป็นอีก process บน loopback ภายในเครื่องเดียวกัน ทั้งคู่ deploy และหยุดพร้อมกัน การตั้งค่านี้ต่างจาก Docker Compose ที่แยกคอนเทนเนอร์

สคริปต์เริ่มระบบสร้าง token ชั่วคราวและกำหนด PUBLIC_BASE_URL จาก RENDER_EXTERNAL_URL ใช้ Prisma migrate deploy บน schema qurlio_demo เท่านั้น ประวัติเดโมเป็นสาธารณะ ห้ามใช้ข้อมูลส่วนตัว ทั้งสอง process ใช้บัญชีฐานข้อมูลเดียวกัน การแยก schema ไม่ได้จำกัดสิทธิ์ของบัญชีดังกล่าว

ปิด auto deploy ไว้ หากต้องการอัปเดตโค้ดให้เลือก Manual Deploy และตรวจการตั้งค่า Blueprint ก่อน sync หาก deploy มีปัญหา ให้ย้อนกลับไปใช้ commit ที่ผ่านการตรวจและตรวจสอบความเข้ากันได้ของ migration ก่อน
