# Qurlio

ใช้ Node.js 24 และ PostgreSQL ในฐานข้อมูลแยกสำหรับโปรเจกต์นี้

```sh
cd backend
npm install
cp .env.example .env
```

ตั้งค่า DATABASE_URL สำหรับ API, DIRECT_URL สำหรับ migration และ PUBLIC_BASE_URL เป็น URL ของ API ในไฟล์ .env ก่อนรันคำสั่งต่อไปนี้

```sh
npm run generate
npm run migrate
npm test
npm start
```

ส่ง POST /api/urls ด้วย JSON `{"originalUrl":"https://example.org/"}` แล้วเปิด shortUrl เพื่อบันทึกคลิก ดูประวัติที่ GET /api/urls และใช้ id ที่ได้กับ GET /api/urls/:id/qr และ GET /api/urls/:id/stats

MVP แสดงประวัติรวมโดยไม่มีระบบบัญชี หลีกเลี่ยงลิงก์ส่วนตัว ก่อนเปิดสาธารณะให้จำกัดอัตราคำขอและปิดการเข้าถึงตารางโดยตรงผ่าน Supabase Data API
