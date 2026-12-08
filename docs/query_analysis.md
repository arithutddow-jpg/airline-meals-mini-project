# SQL Analysis — Business Questions, Queries, and Interpretation

ผลจริงและภาพหน้าจอต้องเติมจาก Supabase project หลัง deploy; ห้ามใช้ผลจำลองแทนผลระบบจริง

## Q1: SELECT / JOIN

**คำถามทางธุรกิจ:** ผู้โดยสารแต่ละคนสั่งอาหารอะไร บนเที่ยวบินใด และมีสถานะอย่างไร?

**SQL:**

```sql
SELECT p.passenger_name, f.flight_number, m.meal_name, od.quantity,
       mo.order_status, mo.order_date
FROM public.passenger p
INNER JOIN public.meal_order mo ON mo.passenger_id = p.passenger_id
INNER JOIN public.flight f ON f.flight_id = mo.flight_id
INNER JOIN public.order_detail od ON od.order_id = mo.order_id
INNER JOIN public.meal m ON m.meal_id = od.meal_id
ORDER BY mo.order_date DESC
LIMIT 50;
```

**ภาพผลลัพธ์จาก Supabase:** `[แทรก Screenshot ของผล Query นี้]`

**การแปลความหมาย:** ใช้ตรวจสอบความเชื่อมโยงระหว่างผู้โดยสาร เที่ยวบิน เมนู และรายการสั่งซื้อ แต่ละแถวคือหนึ่งรายการอาหาร

**ผลลัพธ์จริง:** `[บันทึกค่าที่เห็นจาก Supabase หลังรันคำสั่ง]`

## Q2: SELECT / JOIN

**คำถามทางธุรกิจ:** Supplier รายใดมีสัญญาและจัดหาเมนูใด?

**SQL:**

```sql
SELECT s.supplier_name, c.start_date, c.end_date, m.meal_name, m.dietary_type
FROM public.supplier s
INNER JOIN public.contract c ON c.supplier_id = s.supplier_id
INNER JOIN public.meal m ON m.supplier_id = s.supplier_id
ORDER BY s.supplier_name, m.meal_name;
```

**ภาพผลลัพธ์จาก Supabase:** `[แทรก Screenshot ของผล Query นี้]`

**การแปลความหมาย:** ใช้ตรวจสอบความสัมพันธ์ Supplier–Contract–Meal และค้นหาผู้จัดจำหน่ายที่ยังมีเมนูเชื่อมอยู่

**ผลลัพธ์จริง:** `[บันทึกค่าที่เห็นจาก Supabase หลังรันคำสั่ง]`

## Q3: SELECT / JOIN

**คำถามทางธุรกิจ:** คะแนนประเมินของผู้โดยสารสัมพันธ์กับเส้นทางเที่ยวบินอย่างไร?

**SQL:**

```sql
SELECT f.flight_number, f.origin, f.destination, p.passenger_name,
       sr.overall_satisfaction, sr.food_taste_score, sr.service_score
FROM public.survey_response sr
INNER JOIN public.flight f ON f.flight_id = sr.flight_id
INNER JOIN public.passenger p ON p.passenger_id = sr.passenger_id
ORDER BY sr.submitted_at DESC
LIMIT 50;
```

**ภาพผลลัพธ์จาก Supabase:** `[แทรก Screenshot ของผล Query นี้]`

**การแปลความหมาย:** เปรียบเทียบคะแนนรสชาติ บริการ และความพึงพอใจรายผู้ตอบกับเที่ยวบินจริง

**ผลลัพธ์จริง:** `[บันทึกค่าที่เห็นจาก Supabase หลังรันคำสั่ง]`

## Q4: SELECT / JOIN

**คำถามทางธุรกิจ:** ลูกเรือเที่ยวบินใดดูแลคำสั่งซื้อรายการใด?

**SQL:**

```sql
SELECT f.flight_number, c.crew_name, mo.order_id, mo.seat_number, mo.order_status
FROM public.flight f
INNER JOIN public.cabin_crew c ON c.flight_id = f.flight_id
INNER JOIN public.meal_order mo ON mo.flight_id = f.flight_id
ORDER BY f.flight_number, mo.order_id;
```

**ภาพผลลัพธ์จาก Supabase:** `[แทรก Screenshot ของผล Query นี้]`

**การแปลความหมาย:** ใช้วางแผนการเสิร์ฟและตรวจว่าคำสั่งใดอยู่ในเที่ยวบินที่ลูกเรือรับผิดชอบ

**ผลลัพธ์จริง:** `[บันทึกค่าที่เห็นจาก Supabase หลังรันคำสั่ง]`

## Q5: Aggregate Functions

**คำถามทางธุรกิจ:** จำนวนคำสั่งและมูลค่าคำสั่งซื้อมีภาพรวมอย่างไร?

**SQL:**

```sql
SELECT COUNT(*) AS order_rows,
       COUNT(DISTINCT passenger_id) AS unique_passengers,
       SUM(total_amount) AS total_order_value,
       ROUND(AVG(total_amount), 2) AS average_order_value,
       MIN(total_amount) AS smallest_order,
       MAX(total_amount) AS largest_order
FROM public.meal_order;
```

**ภาพผลลัพธ์จาก Supabase:** `[แทรก Screenshot ของผล Query นี้]`

**การแปลความหมาย:** COUNT(*) คือจำนวนแถวคำสั่ง, DISTINCT คือจำนวนผู้โดยสารไม่ซ้ำ; SUM/AVG/MIN/MAX อธิบายมูลค่ารวมและช่วงราคา

**ผลลัพธ์จริง:** `[บันทึกค่าที่เห็นจาก Supabase หลังรันคำสั่ง]`

## Q6: Aggregate Functions

**คำถามทางธุรกิจ:** เมนูใดขายได้มากและสร้างรายได้เท่าใด?

**SQL:**

```sql
SELECT m.meal_name, COUNT(DISTINCT mo.order_id) AS orders,
       SUM(od.quantity) AS quantity_sold,
       SUM(od.quantity * od.unit_price) AS revenue
FROM public.meal m
INNER JOIN public.order_detail od ON od.meal_id = m.meal_id
INNER JOIN public.meal_order mo ON mo.order_id = od.order_id
WHERE mo.order_status <> 'Cancelled'
GROUP BY m.meal_id, m.meal_name
ORDER BY revenue DESC;
```

**ภาพผลลัพธ์จาก Supabase:** `[แทรก Screenshot ของผล Query นี้]`

**การแปลความหมาย:** เรียงยอดขายลดหลั่นเพื่อหาทั้งเมนูทำรายได้สูงและจำนวนหน่วยที่ขายได้

**ผลลัพธ์จริง:** `[บันทึกค่าที่เห็นจาก Supabase หลังรันคำสั่ง]`

## Q7: Aggregate Functions

**คำถามทางธุรกิจ:** คำสั่งซื้อกระจายตามสถานะและชำระแล้วเท่าใด?

**SQL:**

```sql
SELECT COUNT(*) AS all_orders,
       COUNT(*) FILTER (WHERE order_status = 'Confirmed') AS confirmed_orders,
       COUNT(*) FILTER (WHERE order_status = 'Preparing') AS preparing_orders,
       COUNT(*) FILTER (WHERE order_status = 'Served') AS served_orders,
       COUNT(*) FILTER (WHERE order_status = 'Cancelled') AS cancelled_orders,
       SUM(CASE WHEN payment_status = 'Paid' THEN total_amount ELSE 0 END) AS paid_amount
FROM public.meal_order;
```

**ภาพผลลัพธ์จาก Supabase:** `[แทรก Screenshot ของผล Query นี้]`

**การแปลความหมาย:** คอลัมน์ FILTER แสดงจำนวนแต่ละสถานะในแถวเดียว ส่วน CASE รวมเฉพาะยอดที่ชำระแล้ว

**ผลลัพธ์จริง:** `[บันทึกค่าที่เห็นจาก Supabase หลังรันคำสั่ง]`

## Q8: Aggregate Functions

**คำถามทางธุรกิจ:** เมนูและเที่ยวบินใดได้คะแนนประเมินเฉลี่ยสูง?

**SQL:**

```sql
SELECT m.meal_name, f.flight_number, COUNT(sr.response_id) AS response_count,
       ROUND(AVG(sr.food_taste_score)::numeric, 2) AS avg_taste,
       ROUND(AVG(sr.overall_satisfaction)::numeric, 2) AS avg_satisfaction
FROM public.meal m
INNER JOIN public.survey_response sr ON sr.meal_id = m.meal_id
INNER JOIN public.flight f ON f.flight_id = sr.flight_id
GROUP BY m.meal_name, f.flight_number
ORDER BY avg_satisfaction DESC NULLS LAST;
```

**ภาพผลลัพธ์จาก Supabase:** `[แทรก Screenshot ของผล Query นี้]`

**การแปลความหมาย:** ใช้ค่าเฉลี่ยคะแนนรสชาติ/ความพึงพอใจและจำนวนผู้ตอบประกอบการพิจารณา; จำนวนผู้ตอบน้อยควรระวัง

**ผลลัพธ์จริง:** `[บันทึกค่าที่เห็นจาก Supabase หลังรันคำสั่ง]`

## Q9: Grouping Functions

**คำถามทางธุรกิจ:** ยอดขายและจำนวนเมนูแตกต่างตามประเภทอาหารและเส้นทางอย่างไร?

**SQL:**

```sql
SELECT m.dietary_type, f.origin, f.destination,
       SUM(od.quantity) AS meals_sold,
       SUM(od.quantity * od.unit_price) AS sales
FROM public.meal m
INNER JOIN public.order_detail od ON od.meal_id = m.meal_id
INNER JOIN public.meal_order mo ON mo.order_id = od.order_id
INNER JOIN public.flight f ON f.flight_id = mo.flight_id
GROUP BY m.dietary_type, f.origin, f.destination
ORDER BY m.dietary_type, sales DESC;
```

**ภาพผลลัพธ์จาก Supabase:** `[แทรก Screenshot ของผล Query นี้]`

**การแปลความหมาย:** เปรียบเทียบกลุ่มหลายมิติ เพื่อดูว่าประเภทอาหารใดเหมาะกับเส้นทางใด

**ผลลัพธ์จริง:** `[บันทึกค่าที่เห็นจาก Supabase หลังรันคำสั่ง]`

## Q10: Grouping Functions

**คำถามทางธุรกิจ:** ประเภทอาหารใดมียอดขายที่ชำระแล้วอย่างน้อย 1,000 บาท?

**SQL:**

```sql
SELECT m.dietary_type, COUNT(DISTINCT mo.order_id) AS order_count,
       SUM(od.quantity * od.unit_price) AS sales
FROM public.meal m
INNER JOIN public.order_detail od ON od.meal_id = m.meal_id
INNER JOIN public.meal_order mo ON mo.order_id = od.order_id
WHERE mo.payment_status = 'Paid'
GROUP BY m.dietary_type
HAVING SUM(od.quantity * od.unit_price) >= 1000
ORDER BY sales DESC;
```

**ภาพผลลัพธ์จาก Supabase:** `[แทรก Screenshot ของผล Query นี้]`

**การแปลความหมาย:** HAVING กรองผลรวมหลังจัดกลุ่ม จึงแสดงเฉพาะประเภทที่ผ่านเกณฑ์

**ผลลัพธ์จริง:** `[บันทึกค่าที่เห็นจาก Supabase หลังรันคำสั่ง]`

## Q11: Grouping Functions

**คำถามทางธุรกิจ:** ยอดขายย่อยและยอดรวมตามประเภทอาหาร/เที่ยวบินเป็นอย่างไร?

**SQL:**

```sql
SELECT m.dietary_type, f.flight_number,
       SUM(od.quantity * od.unit_price) AS sales
FROM public.meal m
INNER JOIN public.order_detail od ON od.meal_id = m.meal_id
INNER JOIN public.meal_order mo ON mo.order_id = od.order_id
INNER JOIN public.flight f ON f.flight_id = mo.flight_id
GROUP BY ROLLUP (m.dietary_type, f.flight_number)
ORDER BY m.dietary_type NULLS LAST, f.flight_number NULLS LAST;
```

**ภาพผลลัพธ์จาก Supabase:** `[แทรก Screenshot ของผล Query นี้]`

**การแปลความหมาย:** ROLLUP สร้างผลรวมย่อยตามประเภทและเที่ยวบิน รวมถึง grand total ที่ค่ากลุ่มเป็น NULL

**ผลลัพธ์จริง:** `[บันทึกค่าที่เห็นจาก Supabase หลังรันคำสั่ง]`

## Q12: Grouping Functions

**คำถามทางธุรกิจ:** คำสั่งซื้อหนึ่งรายการประกอบด้วยเมนูอะไรบ้าง?

**SQL:**

```sql
SELECT mo.order_id, f.flight_number,
       string_agg(m.meal_name, ', ' ORDER BY m.meal_name) AS ordered_meals,
       SUM(od.quantity) AS total_items
FROM public.meal_order mo
INNER JOIN public.flight f ON f.flight_id = mo.flight_id
INNER JOIN public.order_detail od ON od.order_id = mo.order_id
INNER JOIN public.meal m ON m.meal_id = od.meal_id
GROUP BY mo.order_id, f.flight_number
ORDER BY mo.order_id;
```

**ภาพผลลัพธ์จาก Supabase:** `[แทรก Screenshot ของผล Query นี้]`

**การแปลความหมาย:** string_agg รวมชื่อเมนูตามลำดับตัวอักษร และ SUM(quantity) แสดงจำนวนอาหารรวม

**ผลลัพธ์จริง:** `[บันทึกค่าที่เห็นจาก Supabase หลังรันคำสั่ง]`

## Q13: Statistical / Mathematical

**คำถามทางธุรกิจ:** คะแนนความพึงพอใจโดยรวมกระจายมากน้อยเพียงใด?

**SQL:**

```sql
SELECT ROUND(AVG(overall_satisfaction)::numeric, 2) AS mean_score,
       ROUND(STDDEV_SAMP(overall_satisfaction)::numeric, 2) AS sample_stddev,
       ROUND(VARIANCE(overall_satisfaction)::numeric, 2) AS score_variance
FROM public.survey_response;
```

**ภาพผลลัพธ์จาก Supabase:** `[แทรก Screenshot ของผล Query นี้]`

**การแปลความหมาย:** ค่าเฉลี่ยเป็นระดับกลาง; ส่วนเบี่ยงเบนมาตรฐานและ variance สูงหมายถึงคะแนนแตกต่างกันมากขึ้น

**ผลลัพธ์จริง:** `[บันทึกค่าที่เห็นจาก Supabase หลังรันคำสั่ง]`

## Q14: Statistical / Mathematical

**คำถามทางธุรกิจ:** คะแนนรสชาติที่พบมากที่สุดและค่ามัธยฐานคือเท่าใด?

**SQL:**

```sql
SELECT MODE() WITHIN GROUP (ORDER BY food_taste_score) AS most_common_taste_score,
       PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY food_taste_score) AS median_taste_score
FROM public.survey_response;
```

**ภาพผลลัพธ์จาก Supabase:** `[แทรก Screenshot ของผล Query นี้]`

**การแปลความหมาย:** MODE แสดงคะแนนที่ปรากฏบ่อยที่สุด; median แบ่งข้อมูลคะแนนเป็นครึ่งล่างและครึ่งบน

**ผลลัพธ์จริง:** `[บันทึกค่าที่เห็นจาก Supabase หลังรันคำสั่ง]`

## Q15: Statistical / Mathematical

**คำถามทางธุรกิจ:** ช่วงราคา order ตั้งแต่ percentile 5 ถึง 95 เป็นเท่าใด?

**SQL:**

```sql
SELECT ROUND(MIN(total_amount), 2) AS minimum_value,
       ROUND(PERCENTILE_CONT(0.05) WITHIN GROUP (ORDER BY total_amount)::numeric, 2) AS p05,
       ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY total_amount)::numeric, 2) AS p95,
       ROUND(MAX(total_amount), 2) AS maximum_value
FROM public.meal_order;
```

**ภาพผลลัพธ์จาก Supabase:** `[แทรก Screenshot ของผล Query นี้]`

**การแปลความหมาย:** ช่วง p05–p95 ช่วยดูช่วงมูลค่าปกติ โดยลดอิทธิพลจากค่าต่ำ/สูงสุดที่ผิดปกติ

**ผลลัพธ์จริง:** `[บันทึกค่าที่เห็นจาก Supabase หลังรันคำสั่ง]`

## Q16: Statistical / Mathematical

**คำถามทางธุรกิจ:** คะแนนความพึงพอใจและความแปรปรวนต่างกันตามเส้นทางหรือไม่?

**SQL:**

```sql
SELECT f.origin, f.destination,
       COUNT(sr.response_id) AS response_count,
       ROUND(AVG(sr.overall_satisfaction)::numeric, 2) AS average_score,
       ROUND(STDDEV_POP(sr.overall_satisfaction)::numeric, 2) AS population_stddev,
       ROUND(VARIANCE(sr.overall_satisfaction)::numeric, 2) AS score_variance
FROM public.flight f
INNER JOIN public.survey_response sr ON sr.flight_id = f.flight_id
GROUP BY f.origin, f.destination
ORDER BY average_score DESC;
```

**ภาพผลลัพธ์จาก Supabase:** `[แทรก Screenshot ของผล Query นี้]`

**การแปลความหมาย:** เทียบค่าเฉลี่ยและส่วนเบี่ยงเบนมาตรฐานรายเส้นทาง พร้อมจำนวนผู้ตอบเป็นบริบท

**ผลลัพธ์จริง:** `[บันทึกค่าที่เห็นจาก Supabase หลังรันคำสั่ง]`
