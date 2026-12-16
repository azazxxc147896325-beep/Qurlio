# Qurlio

API สำหรับย่อลิงก์ สร้าง QR Code และดูยอดคลิกรายวันตามเวลาไทย พัฒนาด้วย Express 5 และ Prisma 6

ใช้ Node.js 24 และ PostgreSQL ในฐานข้อมูลแยกสำหรับโปรเจกต์นี้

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

MVP แสดงประวัติรวมโดยไม่มีระบบบัญชี หลีกเลี่ยงลิงก์ส่วนตัว ก่อนเปิดสาธารณะให้จำกัดอัตราคำขอและปิดการเข้าถึงตารางโดยตรงผ่าน Supabase Data API
