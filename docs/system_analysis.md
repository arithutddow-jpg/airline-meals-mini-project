# System Analysis and Test Plan

## 1. Problem and purpose

ระบบช่วยจัดการการสั่งอาหารล่วงหน้าบนเที่ยวบิน เชื่อมข้อมูลผู้โดยสาร เที่ยวบิน
เมนูอาหาร ผู้จัดจำหน่าย และแบบประเมินไว้ในฐานข้อมูลเดียวกัน เป้าหมายคือช่วยลด
ความผิดพลาดในการจัดอาหาร และทำให้ผู้ดูแลเห็นแนวโน้มยอดขายและความพึงพอใจ

## 2. Objectives

1. จัดเก็บข้อมูลใน PostgreSQL บน Supabase โดยมี Primary/Foreign Key และข้อกำหนดข้อมูล
2. ให้ผู้ใช้สมัคร/เข้าสู่ระบบและจำกัดการเห็นข้อมูลตาม Row Level Security
3. รองรับการดูและจัดการเมนู เที่ยวบิน และผู้จัดจำหน่าย
4. ให้ผู้โดยสารสั่งอาหารและติดตามสถานะได้
5. สรุปผลจาก Views และตอบคำถามภาษาธรรมชาติด้วยข้อมูลจริง

## 3. Scope

- ผู้โดยสาร: สมัคร/เข้าสู่ระบบ ดูเมนูและเที่ยวบิน สั่งหลายเมนูใน order เดียว ดูรายงานที่ RLS อนุญาต และถาม AI Chat
- ลูกเรือ: บัญชีที่ผูกกับเที่ยวบินอ่านรายการบนเที่ยวบินที่ได้รับมอบหมาย และอัปเดตสถานะผ่าน RPC แบบจำกัด
- ผู้ดูแล: ดู/เพิ่ม/แก้ไข/ลบเมนู เที่ยวบิน Supplier และจัดการข้อมูลฐานข้อมูล
- นักวิเคราะห์: อ่าน 7 Views และ SQL วิเคราะห์ 16 ข้อ
- Chat: ใช้เครื่องมืออ่านข้อมูลแบบ allowlist และไม่ให้ LLM สร้าง SQL; การสั่งซื้อจะเรียก RPC เขียนข้อมูลได้หลังลูกค้ายืนยันรายการในเว็บเท่านั้น

## 4. Workflow

```mermaid
flowchart TD
    U[ผู้ใช้] --> A[สมัคร / เข้าสู่ระบบผ่าน Supabase Auth]
    A --> R[Trigger สร้าง Passenger Profile]
    R --> M[ดูเมนูและเที่ยวบิน]
    M --> O[สร้าง order หลายเมนูผ่าน create_order_with_items_scheduled]
    O --> D[(Supabase PostgreSQL)]
    D --> V[Views สำหรับ Dashboard และรายงาน]
    U --> C[ถามคำถามใน Chat UI]
    C --> E[Supabase Edge Function ตรวจ JWT]
    E --> L[LLM เลือกหนึ่งใน Read-only Tools]
    L --> F[RPC / Views พร้อม RLS ของผู้ใช้]
    F --> E
    E --> C
    C --> H[บันทึกประวัติใน chat_logs]
    C --> P[เตรียม order และแสดงรายการให้ตรวจ]
    P --> X{ลูกค้ายืนยัน?}
    X -->|ใช่| O[create_order_with_items_scheduled]
    X -->|ไม่| C
    O --> D
```

## 5. Chat design

- **Architecture:** Web UI → Supabase Edge Function → Google AI Studio Gemini → allowlisted Supabase RPC → PostgreSQL Views/tables
- **Method:** Function/Tool Calling (แนวทาง A)
- **Authentication:** Edge Function อ่าน JWT ของผู้ใช้และเรียก RPC โดยส่ง JWT เดิมต่อไป ฐานข้อมูลจึงบังคับ RLS
- **Allowed tools:** `chat_search_meals`, `chat_search_flights`, `chat_orders_lookup`, `prepare_order` (ลูกค้า; ต้องยืนยันรายการในเว็บก่อนสร้าง order), `chat_sales_summary`, `chat_satisfaction_summary` (เครื่องมือวิเคราะห์มีให้เฉพาะ Admin)
- ทุกเที่ยวบินมีเมนู active ทั้งหมด; trigger เติมความสัมพันธ์ใหม่เมื่อเพิ่มเที่ยวบินหรือเปิดขายเมนู
- ลูกค้าเลือกหลายเมนูพร้อมจำนวนแยกบรรทัดใน order เดียว ระบบตรวจราคาและรวมยอดก่อนยืนยัน
- **Safety:** ไม่มี arbitrary Text-to-SQL; ไม่ส่ง service-role key ไป browser; จำกัดความยาวคำถามและจำนวนผลลัพธ์; เก็บ tool, query template, arguments และ raw rows ไว้เป็นหลักฐาน

### System prompt

> You are the Airline Meal Service database assistant. Reply in the user's language. Use provided read-only tools before giving factual answers about current data. Never invent counts, prices, orders, or ratings. For an explicit order request, collect all required details, prepare an order for review, and do not claim it was placed until the customer confirms in the app. Never generate or execute SQL.

## 6. Test cases

| ID | Test | Steps / input | Expected result | Actual |
|---|---|---|---|---|
| AUTH-01 | สมัครสมาชิก | สมัครด้วยอีเมลและรหัสผ่านที่ถูกต้อง | Auth account ถูกสร้างและ trigger สร้าง Passenger profile โดยไม่มี password ใน public table | รันทดสอบหลังเชื่อม Supabase |
| AUTH-02 | Login ผิด | ใช้รหัสผ่านไม่ถูกต้อง | แสดงข้อความ error และไม่เข้าสู่หน้าหลัก | รันทดสอบหลังเชื่อม Supabase |
| AUTH-03 | สมัครด้วยอีเมลที่อยู่ในชุด demo | ใช้อีเมล `demo.passenger.01@example.com` สมัครบัญชีใหม่ | ไม่ผูกบัญชีใหม่เข้ากับแถวข้อมูล demo เดิม; สร้าง profile แยกโดยไม่รับช่วงคำสั่งเก่า | รันทดสอบหลังเชื่อม Supabase |
| CRUD-01 | เพิ่มเมนูโดย Passenger | กดเพิ่มเมนู | RLS ปฏิเสธและ UI แสดง error | รันทดสอบหลังเชื่อม Supabase |
| CRUD-02 | CRUD เมนูโดย Admin | เพิ่ม/แก้ไข/ลบเมนู | รายการเปลี่ยนแปลงใน meal; ผู้ใช้ทั่วไปไม่มีสิทธิ์เขียน | รันทดสอบหลังเชื่อม Supabase |
| CRUD-03 | สั่งเมนู active บนทุกเที่ยวบิน | เลือกเมนู active ที่ไม่มีแถวเชื่อมใน `flight_meal` แล้วสั่งบนเที่ยวบินที่มีอยู่ | RPC สร้าง order/detail ได้; เมนู inactive หรือเที่ยวบินที่ไม่มีอยู่ต้องถูกปฏิเสธ | รันทดสอบหลังเชื่อม Supabase |
| VIEW-01 | แสดง Views | เปิดรายงานยอดขาย/คะแนน | อ่านผลจาก 7 Views ตาม RLS | รันทดสอบหลังเชื่อม Supabase |

### Chat test cases (minimum 5)

| ID | คำถาม | Tool / View ที่คาดว่าจะเรียก | ผลที่คาดหวัง | Actual |
|---|---|---|---|---|
| CHAT-01 | มีเมนูอะไรบ้าง ราคาไม่เกิน 300 บาท | `chat_search_meals` | แสดงเฉพาะ active meals ที่ราคาไม่เกิน 300 พร้อม raw rows | รันทดสอบหลังตั้ง GEMINI_API_KEY |
| CHAT-02 | มีเมนูฮาลาลไหม | `chat_search_meals` | แสดงเมนูที่ประเภทตรงคำค้น ถ้าไม่มีต้องบอกไม่พบ | รันทดสอบหลังตั้ง GEMINI_API_KEY |
| CHAT-03 | สรุปยอดขายแยกตามประเภทอาหาร | `chat_sales_summary` / `v_sales_by_dietary_type` | สรุปจำนวน order, จำนวนอาหาร และยอดขายจาก View | รันทดสอบหลังตั้ง GEMINI_API_KEY |
| CHAT-04 | เที่ยวบินไหนได้คะแนนความพึงพอใจสูง | `chat_satisfaction_summary` / `v_flight_satisfaction` | เรียงคะแนนเฉลี่ยจากข้อมูลประเมินจริง | รันทดสอบหลังตั้ง GEMINI_API_KEY |
| CHAT-05 | แสดงคำสั่งซื้อเที่ยวบิน DM0001 | `chat_orders_lookup` / `v_order_details` | แสดงรายการที่ผู้ใช้มีสิทธิ์อ่านเท่านั้น | รันทดสอบหลังตั้ง GEMINI_API_KEY |
| CHAT-06 | สั่งอาหารผ่าน Chat | `prepare_order` → ลูกค้าตรวจรายการ → `create_order_with_items_scheduled` | ก่อนกดยืนยันต้องไม่มี order ใหม่; หลังยืนยันมี order เดียวหลายเมนูของผู้ใช้และเวลาตาม timezone ที่เลือก | รันทดสอบหลังตั้ง GEMINI_API_KEY และ deploy รุ่นล่าสุด |

## 7. Deployment checklist

1. สร้าง Supabase project และรัน `database/supabase_schema.sql`
2. รัน `database/supabase_seed_data.sql` และตรวจผล row counts ท้ายไฟล์
3. ใน SQL Editor ผูกบัญชีผู้ดูแลโดยแทน UUID จริง:
   `UPDATE public.admin SET auth_user_id = '<AUTH_USER_UUID>' WHERE email = '<ADMIN_EMAIL>';`
4. ตั้ง secret `GEMINI_API_KEY` ใน Supabase Edge Functions แล้ว deploy `airline-chat`
5. เปิด `web/` ใน Static Hosting (เช่น Vercel) แล้วกรอก Project URL และ anon/publishable key ผ่านหน้า Setup
6. ทดสอบ Login, CRUD, RLS, Views และ Chat จาก URL ที่ deploy จริง

ห้าม commit Gemini API key หรือ Supabase service-role key ลงใน source code หรือส่งไป browser
