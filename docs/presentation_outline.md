# โครงร่างการนำเสนอ Mini Project

## ส่วนกลุ่ม (10–15 นาที)

| เวลา | สไลด์ | เนื้อหา / สาธิต |
|---:|---|---|
| 0:00–1:00 | ชื่อโครงงานและสมาชิก | ชื่อกลุ่ม รายวิชา AIE313 และบทบาทสมาชิก |
| 1:00–2:00 | ปัญหาและวัตถุประสงค์ | ปัญหาการจัดการ Pre-order และเป้าหมายของระบบ |
| 2:00–3:30 | ขอบเขตและผู้ใช้ | Passenger, Cabin Crew, Admin/Analyst |
| 3:30–5:00 | System flow | Auth → เลือกเที่ยวบิน/เมนู → Order → เสิร์ฟ → Feedback → Analytics |
| 5:00–7:00 | ER Diagram และ Relational Schema | 16 tables, PK/FK, ตารางเชื่อม M:N, 3NF |
| 7:00–8:00 | Views และ SQL | สาธิต 8 Views และตัวอย่าง JOIN/Aggregate/ROLLUP/Statistics |
| 8:00–10:00 | Web Application | สมัคร/Login, CRUD ในบทบาท Admin, สั่งอาหารและตรวจ RLS |
| 10:00–12:30 | Chat demo | ถาม 3 ประเภท: search, join/order lookup, aggregate; แสดง Tool และ raw result |
| 12:30–14:00 | Testing / Security | Test cases, RLS, ไม่มี arbitrary SQL, key เก็บใน Edge Function |
| 14:00–15:00 | สรุปและข้อเสนอแนะ | สิ่งที่ได้ ปัญหา และงานต่อยอด |

## Live demo checklist

- [ ] สมัคร/เข้าสู่ระบบ Passenger
- [ ] แสดงเมนูและเที่ยวบินจาก Supabase
- [ ] สร้างคำสั่งอาหารและตรวจแถวใน `meal_order` / `order_detail`
- [ ] แสดงการปฏิเสธ CRUD เมื่อใช้ Passenger
- [ ] เข้าระบบ Admin แล้วเพิ่ม/แก้ไข/ลบเมนู
- [ ] เปิดอย่างน้อย 3 Views บนหน้า Dashboard
- [ ] Chat: ค้นหาเมนูราคาไม่เกิน 300 บาท
- [ ] Chat: ค้นหาคำสั่งเที่ยวบิน DM0001
- [ ] Chat: สรุปยอดขายตามประเภท
- [ ] เปิดหลักฐาน Tool/SQL template/raw rows และแสดงแถว `chat_logs`

## ส่วนบุคคล (ประมาณ 5 นาทีต่อคน)

### สมาชิก 1 — การออกแบบฐานข้อมูล

- อธิบาย external/conceptual level และ entity ที่รับผิดชอบ
- อธิบาย ERD, PK/FK, ความสัมพันธ์ และการทำ Normalization ถึง 3NF
- อธิบาย SQL script หรือ View ที่ตนออกแบบอย่างน้อย 1 ตัว

### สมาชิก 2 — Supabase และ Web Application

- อธิบาย Schema, Auth trigger, RLS และการผูก role
- สาธิต CRUD และการสร้าง Order ผ่าน RPC
- อธิบายข้อจำกัดการเข้าถึงข้อมูลระหว่าง Passenger/Admin/Crew

### สมาชิก 3 — Analytics และ Chat

- อธิบาย Views และคำสั่ง SQL วิเคราะห์ที่ตนเขียน
- อธิบาย Edge Function → LLM → allowlisted RPC → PostgreSQL
- สาธิต Chat 3 รูปแบบ พร้อมหลักฐานและผลข้อมูลจริง

> หากสมาชิกน้อยกว่า 3 คน ให้รวมหน้าที่ตามเวลาที่เหมาะสม และให้สมาชิกทุกคนเตรียม
> อธิบายส่วนของตนพร้อมตอบคำถาม SQL/โค้ดได้

## หลักฐานที่ต้องนำเข้า Presentation

- ภาพ ER Diagram และหน้า Database Table Editor
- ภาพ Login, CRUD, Dashboard/Views และ Chat จากระบบที่ deploy จริง
- ภาพผลลัพธ์ SQL อย่างน้อย 3 รายการสำคัญ และผลทดสอบ Chat อย่างน้อย 5 คำถาม
- URL Web Application และ repository ที่ไม่มี API key
