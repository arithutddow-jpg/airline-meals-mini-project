# Airline In-flight Meal Service — AIE313 Mini Project

ระบบจัดการสั่งอาหารล่วงหน้าบนเที่ยวบิน ใช้ Supabase PostgreSQL/Auth/RLS, เว็บ
แอป HTML/CSS/JavaScript และ AI Chat ที่อ่านข้อมูลผ่าน RPC แบบกำหนดรายการไว้
และช่วยเตรียมคำสั่งซื้อที่ลูกค้าต้องตรวจทานและยืนยันเอง

## ลิงก์ส่งงาน

- Web Application: https://web-amber-rho-16.vercel.app
- Source Code: https://github.com/arithutddow-jpg/airline-meals-mini-project
- SQL Schema: [database/supabase_schema.sql](database/supabase_schema.sql)
- SQL Seed Data: [database/supabase_seed_data.sql](database/supabase_seed_data.sql)
- Analysis Queries: [database/analysis_queries.sql](database/analysis_queries.sql)
- Dataset ZIP: [airline_meals_dataset.zip](airline_meals_dataset.zip)

## โครงสร้าง

```text
airline_meals_mini_project/
├── database/
│   ├── supabase_schema.sql       # ตาราง, constraints, RLS, 8 views, RPC
│   ├── supabase_seed_data.sql    # ข้อมูลตัวอย่าง 30+ แถวต่อ operational table
│   ├── analysis_queries.sql      # 16 คำสั่งวิเคราะห์ PostgreSQL
│   ├── schema.sql                # schema ทางเลือก MySQL เดิม
│   └── ...
├── docs/
│   ├── database_design.md        # external/conceptual, ERD, relational schema, 3NF
│   ├── system_analysis.md        # workflow, Chat architecture, test cases
│   ├── query_analysis.md         # 16 questions, exact SQL, interpretation, screenshot slots
│   ├── project_report.md         # ต้นฉบับรายงานตามหัวข้อโจทย์
│   ├── project_report_draft.pdf  # PDF รายงานและภาคผนวก SQL 16 ข้อฉบับร่าง
│   ├── presentation.html         # ต้นฉบับสไลด์
│   ├── presentation_draft.pdf    # PDF สไลด์ฉบับร่าง
│   └── presentation_outline.md   # โครงร่างนำเสนอ 10–15 นาทีและรายบุคคล
├── web/                          # Responsive Premium Dark web app สำหรับ Vercel
├── supabase/functions/airline-chat/
│   └── index.ts                  # Edge Function + Gemini function calling
├── tools/build_dataset.py        # สร้าง CSV และ ZIP dataset ซ้ำได้
└── airline_meals_dataset.zip     # CSV demo 15 ตาราง × 30 แถว
```

## ตั้งค่า Supabase

1. สร้าง Supabase project ใหม่ หรือสำรองข้อมูลก่อนนำ schema ไปใช้กับ project เดิม
2. เปิด SQL Editor และรัน `database/supabase_schema.sql`
3. รัน `database/supabase_seed_data.sql` แล้วตรวจ row counts ที่ผลลัพธ์ท้ายไฟล์
4. เปิด Authentication → Users เพื่อสมัครผู้ใช้ Admin แล้วผูก Auth UUID:

   ```sql
   INSERT INTO public.admin (auth_user_id, admin_name, email)
   VALUES ('<AUTH_USER_UUID>', 'ผู้ดูแลระบบ', '<ADMIN_EMAIL>');
   ```

   จากนั้นรัน `database/super_admin.sql` เพื่อกำหนด Super Admin (arithut.ddow@bumail.net)
   ซึ่งเป็นบัญชีเดียวที่เพิ่ม/ถอดสิทธิ์ Admin ได้ผ่านเมนู “จัดการผู้ดูแลระบบ” บนเว็บ
   (บัญชีนั้นต้องสมัครและยืนยันอีเมลก่อนรันไฟล์นี้)
5. บัญชีลูกเรือให้สมัครผ่าน Auth แล้วผูกกับแถวใน `cabin_crew` โดยตั้ง
   `auth_user_id` และ `flight_id` ของเที่ยวบินที่ดูแล
6. ตั้งค่า Edge Function secret และ Deploy:

   ```powershell
   supabase login
   supabase link --project-ref <PROJECT_REF>
   supabase secrets set GEMINI_API_KEY=<YOUR_GOOGLE_AI_STUDIO_API_KEY>
   supabase secrets set GEMINI_MODEL=gemini-3.8-flash GEMINI_FALLBACK_MODELS=gemini-3.6-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite
   supabase functions deploy airline-chat
   ```

   สร้าง API key ใน Google AI Studio แล้วตั้งเป็น Supabase Edge Function secret
   เท่านั้น ห้ามใส่ key ในหน้าเว็บหรือ commit ลง source code; ตั้ง `GEMINI_MODEL`
   เพิ่มได้หากต้องการเลือกโมเดลอื่น ค่าเริ่มต้นคือ `gemini-3.8-flash`
   ระบบจะลองโมเดลสำรองสูงสุด 3 รุ่นเมื่อโมเดลตอบ error หรือ timeout
   `SUPABASE_URL` และ `SUPABASE_ANON_KEY` เป็นค่า environment ของ Edge Functions
   บน Supabase โดยปกติพร้อมใช้อยู่แล้ว; ห้ามใช้ service-role key ใน browser
   หลังเปลี่ยน RPC หรือ Edge Function ให้รัน `database/supabase_schema.sql`
   รุ่นล่าสุดอีกครั้ง แล้ว deploy `airline-chat` ใหม่
7. Deploy โฟลเดอร์ `web/` ไป Vercel โดยตั้ง Root Directory เป็น `web`
   จากนั้นเปิด URL และใส่ Supabase Project URL กับ anon/publishable key ในหน้า Setup

### แก้ปัญหา schema ไม่ครบ (เช่น `column admin.auth_user_id does not exist`)

อาการนี้หมายถึงฐานข้อมูลยังใช้ schema รุ่นเก่า ให้เปิด Supabase Dashboard →
SQL Editor → New query แล้วรัน `database/supabase_schema.sql` ทั้งไฟล์
จากนั้นรัน `database/supabase_seed_data.sql` เพื่อใส่ข้อมูลตัวอย่าง และรีเฟรชเว็บ
Schema จะเพิ่มตาราง/คอลัมน์/Views ที่ขาดโดยไม่ลบข้อมูลเดิม
ยกเว้นคอลัมน์รหัสผ่านเดิมซึ่งย้ายไปใช้ Supabase Auth

หลังอัปเดตเว็บรุ่นที่มีเวลาให้บริการอาหาร ให้รัน `database/supabase_schema.sql`
รุ่นล่าสุดอีกครั้งเพื่อเพิ่มคอลัมน์และ RPC สำหรับเวลารับอาหารพร้อม timezone

## คุณสมบัติ

- Premium Dark โทน midnight navy–brass พร้อม sidebar, dashboard cards และ mobile navigation
- สมัครสมาชิก/เข้าสู่ระบบด้วย Supabase Auth; Trigger สร้าง Passenger profile อัตโนมัติ
- ลูกค้าทั่วไปเห็นเฉพาะหน้าคำสั่งอาหารของตน; Admin เห็น dashboard, รายงาน และหน้าจัดการทั้งหมด
- สั่งอาหารพร้อมเลือกเวลารับอาหารและ IANA timezone; บันทึกเวลาเป็น `TIMESTAMPTZ`
  เลือกได้หลายเมนู/จำนวนต่อเมนูในคำสั่งซื้อเดียว ผ่าน
  `create_order_with_items_scheduled` แบบ atomic; ทุกเที่ยวบินมีเมนู active ทั้งหมด
- CRUD เมนู เที่ยวบิน Supplier สำหรับ Admin; RLS ปฏิเสธ write สำหรับ Passenger
- Cabin Service อ่านรายการเฉพาะเที่ยวบินที่ผูกกับลูกเรือ และเปลี่ยนสถานะผ่าน RPC
- Dashboard และหน้า Views อ่านจาก 8 PostgreSQL Views
- Chat ช่วยลูกค้าแนะนำหรือจัดชุดเมนูจากรายการที่เปิดขาย/ค้นหาเที่ยวบิน/
  ตรวจสอบคำสั่งของตน และเตรียมคำสั่งซื้อหลายเมนูพร้อมคำนวณยอดรวม;
  ลูกค้าต้องตรวจทานและกดยืนยันก่อนสร้างคำสั่งซื้อจริง
  Admin ใช้คำถามวิเคราะห์เพิ่มเติมได้
  โดยใช้ Google AI Studio Gemini
  เรียก RPC ตาม role:
  `chat_search_meals`, `chat_search_flights`, `chat_orders_lookup`, `chat_sales_summary`,
  `chat_satisfaction_summary`
- แสดงหลักฐาน tool/query template/parameters/raw rows และบันทึก chat ลง `chat_logs`

## การวิเคราะห์และส่งงาน

- SQL วิเคราะห์ 16 ข้อ: `database/analysis_queries.sql`
- คำถามธุรกิจ + SQL เต็ม + แนวทางแปลผล + ช่องแทรกภาพ: `docs/query_analysis.md`
- ออกแบบฐานข้อมูล: `docs/database_design.md`
- System flow, Chat architecture และ test plan: `docs/system_analysis.md`
- ต้นฉบับรายงาน: `docs/project_report.md` (เติมภาพหน้าจอ, ผล Query จริง, ชื่อสมาชิก, URL แล้ว export PDF)
- PDF ฉบับร่าง: `docs/project_report_draft.pdf` (รวมภาคผนวก SQL 16 ข้อ) และ `docs/presentation_draft.pdf`
- โครงนำเสนอ: `docs/presentation_outline.md`
- Dataset ZIP: `airline_meals_dataset.zip`; สร้างใหม่ด้วย `python tools/build_dataset.py`

สคริปต์ CSV แสดง ID 1–30 เพื่อให้เข้าใจความสัมพันธ์ใน dataset; SQL seed สำหรับ
Supabase ใช้รหัสที่ได้จากฐานข้อมูลจริงและค้นด้วย demo labels จึงรันซ้ำได้โดยไม่
พึ่งพา ID ที่สร้างไว้ล่วงหน้า

## ข้อควรทราบ

- RLS เปิดใช้งาน; ผู้ใช้ทั่วไปอ่านเมนู/เที่ยวบินได้และเข้าถึงคำสั่งของตน ส่วนข้อมูล
  จัดการสงวนไว้สำหรับ Admin และลูกเรือถูกจำกัดตามเที่ยวบิน
- การแสดงเมนูตาม role เป็นการควบคุมหน้าใช้งานเพิ่มเติม; RLS ใน Supabase เป็นตัวบังคับ
  สิทธิ์ข้อมูลจริง บัญชีผู้ดูแลต้องผูก Auth UUID ไว้ในตาราง `admin`
- SQL Schema เป็น additive/idempotent สำหรับการเพิ่มตาราง/คอลัมน์; มีการลบคอลัมน์
  `password`/`password_hash` เดิมจาก Passenger/Admin/Cabin Crew เพราะต้องใช้ Supabase Auth
- การเปลี่ยนไปใช้ Gemini ต้องตั้ง `GEMINI_API_KEY` และ deploy Edge Function รุ่นล่าสุด
  ก่อนทดสอบ Chat จริง; อย่าถือว่าการ deploy รุ่น Groq ก่อนหน้าได้ deploy รุ่น Gemini แล้ว
- ต้องเติมภาพผลลัพธ์ ผลทดสอบ URL เว็บ และ PDF ขั้นสุดท้ายหลังทดสอบระบบจริง
- ไฟล์ PDF ที่แนบเป็น draft มีช่องว่างสำหรับชื่อสมาชิก ภาพหน้าจอ URL และผลทดสอบจริง
  ต้องเติมหลัง deploy ก่อนส่งเป็นฉบับสมบูรณ์
- ห้าม commit API key, service-role key หรือ credentials ลง GitHub
