# การออกแบบฐานข้อมูล

## 1. ระดับภายนอก (External Level)

| กลุ่มผู้ใช้ | มุมมองข้อมูล | หน้าที่ |
|---|---|---|
| ผู้โดยสาร | เมนูและราคา เที่ยวบินของตนเอง คำสั่งอาหาร ประวัติแบบประเมิน | สมัคร/เข้าสู่ระบบ เลือกเที่ยวบินและสั่งอาหาร ตรวจสอบสถานะ ส่งแบบประเมินและข้อเสนอแนะ |
| ลูกเรือ | คำสั่งอาหารตามเที่ยวบินและที่นั่ง สถานะการจัดเตรียมและการเสิร์ฟ | ตรวจสอบรายการ เปลี่ยนสถานะเป็นกำลังเตรียมหรือเสิร์ฟแล้ว |
| ผู้ดูแลระบบ | ผู้โดยสาร เที่ยวบิน เมนู Supplier, Contract, Audit, รายงาน | จัดการข้อมูลหลักด้วย CRUD จัดการผู้จัดจำหน่ายและสัญญา วิเคราะห์ผล |
| นักวิเคราะห์ | Views ยอดขาย ความนิยมเมนู คะแนนความพึงพอใจและแนวโน้ม | ดูรายงานและถามข้อมูลผ่าน AI Chat โดยใช้ข้อมูลที่มีสิทธิ์อ่าน |

การยืนยันตัวตนใช้ Supabase Auth; ตาราง `passenger`, `cabin_crew` และ `admin`
เก็บ `auth_user_id` เพื่อผูกข้อมูลธุรกิจกับบัญชี Auth โดยไม่เก็บรหัสผ่านในตารางโครงการ

## 2. ระดับแนวคิด (Conceptual Level)

| Entity | Attributes สำคัญ | Primary Key / Foreign Keys |
|---|---|---|
| Passenger | auth_user_id, passenger_name, gender, age_group, dietary_restriction, email, phone | passenger_id (PK), auth_user_id (FK → Auth) |
| Admin | auth_user_id, admin_name, email | admin_id (PK), auth_user_id (FK → Auth) |
| Supplier | supplier_name, contact_phone, email, created_by_admin_id | supplier_id (PK), created_by_admin_id (FK) |
| Contract | supplier_id, approved_by_admin_id, start_date, end_date, terms | contract_id (PK), supplier_id (FK), approved_by_admin_id (FK) |
| Audit | supplier_id, contract_id, audit_date, result, compliance | audit_id (PK), supplier_id (FK), contract_id (FK) |
| Flight | flight_number, departure_time, origin, destination, flight_type | flight_id (PK) |
| Cabin_Crew | auth_user_id, flight_id, crew_name, email | crew_id (PK), auth_user_id (FK → Auth), flight_id (FK) |
| Meal | meal_name, price, calories, dietary_type, is_active, supplier_id | meal_id (PK), supplier_id (FK), created_by_admin_id (FK) |
| Flight_Supplier | flight_id, supplier_id | Composite PK; both are FKs |
| Flight_Meal | flight_id, meal_id | Composite PK; both are FKs |
| Meal_Order | passenger_id, flight_id, seat_number, total_amount, payment_status, order_status | order_id (PK), passenger_id (FK), flight_id (FK), served_by_crew_id (FK) |
| Order_Detail | order_id, meal_id, quantity, unit_price, custom_notes | detail_id (PK), order_id (FK), meal_id (FK) |
| Food_Pre_Order | passenger_id, flight_id, meal_id, quantity, status | pre_order_id (PK), passenger_id/flight_id/meal_id (FK) |
| Survey_Response | passenger_id, flight_id, meal_id, scores, submitted_at | response_id (PK), passenger_id/flight_id/meal_id (FK) |
| Feedback | passenger_id, flight_id, order_id, meal_id, comments | feedback_id (PK), passenger_id/flight_id/order_id/meal_id (FK) |
| Chat_Logs | user_id, user_message, assistant_message, evidence, created_at | chat_log_id (PK), user_id (FK → Auth) |

### ER Diagram

```mermaid
erDiagram
    AUTH_USER ||--o| PASSENGER : profile
    AUTH_USER ||--o| ADMIN : profile
    AUTH_USER ||--o| CABIN_CREW : profile
    ADMIN ||--o{ SUPPLIER : creates
    ADMIN ||--o{ CONTRACT : approves
    ADMIN ||--o{ MEAL : manages
    SUPPLIER ||--o{ CONTRACT : signs
    SUPPLIER ||--o{ AUDIT : receives
    CONTRACT o|--o{ AUDIT : audited_by
    SUPPLIER ||--o{ MEAL : provides
    FLIGHT ||--o{ CABIN_CREW : assigns
    FLIGHT ||--o{ MEAL_ORDER : has
    PASSENGER ||--o{ MEAL_ORDER : places
    CABIN_CREW o|--o{ MEAL_ORDER : serves
    MEAL_ORDER ||--|{ ORDER_DETAIL : contains
    MEAL ||--o{ ORDER_DETAIL : ordered_as
    PASSENGER ||--o{ FOOD_PRE_ORDER : requests
    FLIGHT ||--o{ FOOD_PRE_ORDER : scheduled_for
    MEAL ||--o{ FOOD_PRE_ORDER : selected
    PASSENGER ||--o{ SURVEY_RESPONSE : submits
    FLIGHT ||--o{ SURVEY_RESPONSE : receives
    MEAL o|--o{ SURVEY_RESPONSE : rates
    PASSENGER ||--o{ FEEDBACK : writes
    FLIGHT ||--o{ FEEDBACK : receives
    MEAL_ORDER o|--o{ FEEDBACK : relates_to
    MEAL o|--o{ FEEDBACK : concerns
    FLIGHT ||--o{ FLIGHT_SUPPLIER : has
    SUPPLIER ||--o{ FLIGHT_SUPPLIER : serves
    FLIGHT ||--o{ FLIGHT_MEAL : offers
    MEAL ||--o{ FLIGHT_MEAL : available_on
    AUTH_USER ||--o{ CHAT_LOGS : chats
```

### Relational Schema

`Passenger(passenger_id PK, auth_user_id FK, passenger_name, gender, age_group, occupation, dietary_restriction, email, phone, created_at)`

`Admin(admin_id PK, auth_user_id FK, admin_name, email, created_at)`

`Supplier(supplier_id PK, created_by_admin_id FK, supplier_name, contact_phone, email, created_at)`

`Contract(contract_id PK, supplier_id FK, approved_by_admin_id FK, start_date, end_date, terms)`

`Audit(audit_id PK, supplier_id FK, contract_id FK, audit_date, result, compliance, notes)`

`Flight(flight_id PK, flight_number, departure_time, origin, destination, flight_type, created_at)`

`Cabin_Crew(crew_id PK, auth_user_id FK, flight_id FK, crew_name, email)`

`Meal(meal_id PK, supplier_id FK, created_by_admin_id FK, meal_name, description, price, calories, dietary_type, is_active)`

`Flight_Supplier(flight_id PK/FK, supplier_id PK/FK)`

`Flight_Meal(flight_id PK/FK, meal_id PK/FK)`

`Meal_Order(order_id PK, passenger_id FK, flight_id FK, served_by_crew_id FK, seat_number, order_date, total_amount, payment_status, order_status)`

`Order_Detail(detail_id PK, order_id FK, meal_id FK, quantity, unit_price, custom_notes, UNIQUE(order_id, meal_id))`

`Food_Pre_Order(pre_order_id PK, passenger_id FK, flight_id FK, meal_id FK, quantity, requested_at, status)`

`Survey_Response(response_id PK, passenger_id FK, flight_id FK, meal_id FK, overall_satisfaction, food_taste_score, service_score, value_score, submitted_at)`

`Feedback(feedback_id PK, passenger_id FK, flight_id FK, order_id FK, meal_id FK, comments, feature_suggestions, created_at)`

`Chat_Logs(chat_log_id PK, user_id FK, user_message, assistant_message, evidence, created_at)`

## 3. Normalization

### ตัวอย่างข้อมูลก่อน Normalize (UNF)

| order_id | passenger | flight | meals (repeating group) |
|---|---|---|---|
| 501 | กานต์ / email | DM0001 | เมนู 01 x 1, เมนู 03 x 2 |

ข้อมูลเมนูหลายรายการอยู่ในช่องเดียว ทำให้ค้นหาและแก้ไขรายการอาหารไม่ได้อย่างเป็นระบบ

### First Normal Form (1NF)

แยกแต่ละเมนูเป็นแถวค่าอะตอม: `(order_id, passenger, flight, meal, quantity)`.
จากนั้นกำหนด `Order_Detail` เพื่อเก็บรายการแต่ละรายการของคำสั่งซื้อ

### Second Normal Form (2NF)

แยกข้อมูลผู้โดยสาร เที่ยวบิน และเมนูออกจากรายการสั่งซื้อ เพราะข้อมูลเหล่านี้ขึ้นกับรหัส
ของ entity นั้น ไม่ได้ขึ้นกับรายการ `(order_id, meal_id)` ทั้งหมด:

- `Passenger(passenger_id, passenger_name, email, ...)`
- `Flight(flight_id, flight_number, route, ...)`
- `Meal(meal_id, meal_name, price, ...)`
- `Meal_Order(order_id, passenger_id, flight_id, ...)`
- `Order_Detail(detail_id, order_id, meal_id, quantity, unit_price, ...)`

### Third Normal Form (3NF)

กำจัดการพึ่งพาแบบถ่ายทอด เช่น รายละเอียด Supplier ไม่เก็บซ้ำใน Meal_Order:
เก็บ Supplier, Contract, Audit แยกตาราง และเก็บชื่อ Supplier ในตาราง Supplier เท่านั้น
หลายต่อหลายระหว่าง Flight กับ Meal/Supplier แยกเป็น `Flight_Meal` และ
`Flight_Supplier` ตามลำดับ คะแนนแบบประเมินเก็บใน Survey_Response ส่วนข้อความ
ข้อเสนอแนะเก็บใน Feedback

`unit_price` ถูกเก็บใน Order_Detail เป็นราคาขณะทำรายการ เพื่อรักษาประวัติเมื่อราคาเมนูเปลี่ยน
ส่วน `Meal_Order.total_amount` เป็นยอดรวม ณ เวลาสั่งและช่วยเก็บ snapshot ของรายการซื้อ
