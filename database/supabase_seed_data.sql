/*
============================================================
   DEMONSTRATION DATA FOR SUPABASE
   Safe to re-run: deterministic demo rows are not duplicated.
   Creates 30+ rows in each operational table.
============================================================
*/

INSERT INTO public.admin (admin_name, email)
SELECT 'ผู้ดูแลระบบตัวอย่าง ' || lpad(g::text, 2, '0'),
       'demo.admin.' || lpad(g::text, 2, '0') || '@example.com'
FROM generate_series(1, 30) AS g
WHERE NOT EXISTS (
    SELECT 1 FROM public.admin a
    WHERE a.email = 'demo.admin.' || lpad(g::text, 2, '0') || '@example.com'
);

INSERT INTO public.passenger (passenger_name, gender, age_group, occupation, dietary_restriction, email, phone)
SELECT
    'ผู้โดยสารตัวอย่าง ' || lpad(g::text, 2, '0'),
    CASE g % 4 WHEN 0 THEN 'ไม่ประสงค์ระบุ' WHEN 1 THEN 'หญิง' WHEN 2 THEN 'ชาย' ELSE 'LGBTQ+' END,
    CASE g % 4 WHEN 0 THEN 'ต่ำกว่า 20 ปี' WHEN 1 THEN '20 - 35 ปี'
        WHEN 2 THEN '36 - 50 ปี' ELSE '51 ปีขึ้นไป' END,
    CASE g % 3 WHEN 0 THEN 'นักศึกษา' WHEN 1 THEN 'พนักงานบริษัท' ELSE 'ธุรกิจส่วนตัว' END,
    CASE g % 4 WHEN 0 THEN 'ไม่มี' WHEN 1 THEN 'ฮาลาล' WHEN 2 THEN 'มังสวิรัติ' ELSE 'ไม่รับประทานถั่ว' END,
    'demo.passenger.' || lpad(g::text, 2, '0') || '@example.com',
    '080000' || lpad(g::text, 4, '0')
FROM generate_series(1, 30) AS g
WHERE NOT EXISTS (
    SELECT 1 FROM public.passenger p
    WHERE p.email = 'demo.passenger.' || lpad(g::text, 2, '0') || '@example.com'
);

INSERT INTO public.supplier (supplier_name, contact_phone, email)
SELECT
    'ผู้จัดจำหน่ายตัวอย่าง ' || lpad(g::text, 2, '0'),
    '02000' || lpad(g::text, 5, '0'),
    'demo.supplier.' || lpad(g::text, 2, '0') || '@example.com'
FROM generate_series(1, 30) AS g
WHERE NOT EXISTS (
    SELECT 1 FROM public.supplier s
    WHERE s.supplier_name = 'ผู้จัดจำหน่ายตัวอย่าง ' || lpad(g::text, 2, '0')
);

INSERT INTO public.flight (flight_number, departure_time, origin, destination, flight_type)
SELECT
    'DM' || lpad(g::text, 4, '0'),
    now() + (g || ' days')::interval,
    CASE g % 3 WHEN 0 THEN 'กรุงเทพฯ' WHEN 1 THEN 'เชียงใหม่' ELSE 'ภูเก็ต' END,
    CASE g % 3 WHEN 0 THEN 'สิงคโปร์' WHEN 1 THEN 'กรุงเทพฯ' ELSE 'เชียงใหม่' END,
    CASE g % 2 WHEN 0 THEN 'ในประเทศ' ELSE 'ระหว่างประเทศระยะสั้น' END
FROM generate_series(1, 30) AS g
WHERE NOT EXISTS (
    SELECT 1 FROM public.flight f
    WHERE f.flight_number = 'DM' || lpad(g::text, 4, '0')
);

INSERT INTO public.meal (
    supplier_id, created_by_admin_id, meal_name, description, price, calories, dietary_type, is_active
)
SELECT
    s.supplier_id,
    a.admin_id,
    'เมนูทดลอง ' || lpad(g::text, 2, '0'),
    'อาหารตัวอย่างสำหรับทดสอบระบบและรายงาน',
    150 + (g % 12) * 25,
    300 + (g % 8) * 45,
    CASE g % 5 WHEN 0 THEN 'Standard' WHEN 1 THEN 'มังสวิรัติ'
        WHEN 2 THEN 'ฮาลาล' WHEN 3 THEN 'เจ' ELSE 'Low-carb' END,
    TRUE
FROM generate_series(1, 30) AS g
JOIN public.supplier s
  ON s.supplier_name = 'ผู้จัดจำหน่ายตัวอย่าง ' || lpad(g::text, 2, '0')
JOIN public.admin a
  ON a.email = 'demo.admin.' || lpad(g::text, 2, '0') || '@example.com'
WHERE NOT EXISTS (
    SELECT 1 FROM public.meal m
    WHERE m.meal_name = 'เมนูทดลอง ' || lpad(g::text, 2, '0')
);

INSERT INTO public.contract (supplier_id, approved_by_admin_id, start_date, end_date, terms)
SELECT s.supplier_id, a.admin_id, CURRENT_DATE - 30, CURRENT_DATE + 335,
       'สัญญาจำลองสำหรับผู้จัดจำหน่ายรายที่ ' || lpad(g::text, 2, '0')
FROM generate_series(1, 30) AS g
JOIN public.supplier s
  ON s.supplier_name = 'ผู้จัดจำหน่ายตัวอย่าง ' || lpad(g::text, 2, '0')
JOIN public.admin a
  ON a.email = 'demo.admin.' || lpad(g::text, 2, '0') || '@example.com'
WHERE NOT EXISTS (
    SELECT 1 FROM public.contract c WHERE c.supplier_id = s.supplier_id
);

INSERT INTO public.audit (supplier_id, contract_id, audit_date, result, compliance, notes)
SELECT s.supplier_id, c.contract_id, CURRENT_DATE - (g % 30),
       CASE g % 4 WHEN 0 THEN 'ต้องปรับปรุง' ELSE 'ผ่าน' END,
       g % 4 <> 0,
       'บันทึกผลตรวจจำลอง'
FROM generate_series(1, 30) AS g
JOIN public.supplier s
  ON s.supplier_name = 'ผู้จัดจำหน่ายตัวอย่าง ' || lpad(g::text, 2, '0')
JOIN public.contract c ON c.supplier_id = s.supplier_id
WHERE NOT EXISTS (
    SELECT 1 FROM public.audit au WHERE au.supplier_id = s.supplier_id
);

INSERT INTO public.cabin_crew (flight_id, crew_name, email)
SELECT f.flight_id,
       'ลูกเรือตัวอย่าง ' || lpad(g::text, 2, '0'),
       'demo.crew.' || lpad(g::text, 2, '0') || '@example.com'
FROM generate_series(1, 30) AS g
JOIN public.flight f ON f.flight_number = 'DM' || lpad(g::text, 4, '0')
WHERE NOT EXISTS (
    SELECT 1 FROM public.cabin_crew c
    WHERE c.email = 'demo.crew.' || lpad(g::text, 2, '0') || '@example.com'
);

INSERT INTO public.flight_supplier (flight_id, supplier_id)
SELECT f.flight_id, s.supplier_id
FROM generate_series(1, 30) AS g
JOIN public.flight f ON f.flight_number = 'DM' || lpad(g::text, 4, '0')
JOIN public.supplier s
  ON s.supplier_name = 'ผู้จัดจำหน่ายตัวอย่าง ' || lpad(g::text, 2, '0')
ON CONFLICT DO NOTHING;

INSERT INTO public.flight_meal (flight_id, meal_id)
SELECT f.flight_id, m.meal_id
FROM public.flight f
CROSS JOIN public.meal m
WHERE m.is_active
ON CONFLICT DO NOTHING;

INSERT INTO public.meal_order (
    passenger_id, flight_id, seat_number, order_date, total_amount, payment_status, order_status
)
SELECT
    p.passenger_id, f.flight_id, g::text || 'A',
    now() - (g || ' days')::interval,
    m.price * (1 + g % 2),
    CASE g % 5 WHEN 0 THEN 'Pending' ELSE 'Paid' END,
    CASE g % 6 WHEN 0 THEN 'Preparing' WHEN 1 THEN 'Served' ELSE 'Confirmed' END
FROM generate_series(1, 30) AS g
JOIN public.passenger p
  ON p.email = 'demo.passenger.' || lpad(g::text, 2, '0') || '@example.com'
JOIN public.flight f ON f.flight_number = 'DM' || lpad(g::text, 4, '0')
JOIN public.meal m ON m.meal_name = 'เมนูทดลอง ' || lpad(g::text, 2, '0')
WHERE NOT EXISTS (
    SELECT 1 FROM public.meal_order mo
    WHERE mo.passenger_id = p.passenger_id
      AND mo.flight_id = f.flight_id
      AND mo.seat_number = g::text || 'A'
);

INSERT INTO public.order_detail (order_id, meal_id, quantity, unit_price, custom_notes)
SELECT mo.order_id, m.meal_id, 1 + (g % 2), m.price,
       CASE g % 3 WHEN 0 THEN 'ไม่ใส่พริก' ELSE NULL END
FROM generate_series(1, 30) AS g
JOIN public.passenger p
  ON p.email = 'demo.passenger.' || lpad(g::text, 2, '0') || '@example.com'
JOIN public.flight f ON f.flight_number = 'DM' || lpad(g::text, 4, '0')
JOIN public.meal m ON m.meal_name = 'เมนูทดลอง ' || lpad(g::text, 2, '0')
JOIN public.meal_order mo
  ON mo.passenger_id = p.passenger_id AND mo.flight_id = f.flight_id
WHERE NOT EXISTS (
    SELECT 1 FROM public.order_detail od
    WHERE od.order_id = mo.order_id AND od.meal_id = m.meal_id
);

INSERT INTO public.food_pre_order (passenger_id, flight_id, meal_id, quantity, status)
SELECT p.passenger_id, f.flight_id, m.meal_id, 1 + g % 2,
       CASE g % 3 WHEN 0 THEN 'Pending' ELSE 'Confirmed' END
FROM generate_series(1, 30) AS g
JOIN public.passenger p
  ON p.email = 'demo.passenger.' || lpad(g::text, 2, '0') || '@example.com'
JOIN public.flight f ON f.flight_number = 'DM' || lpad(g::text, 4, '0')
JOIN public.meal m ON m.meal_name = 'เมนูทดลอง ' || lpad(g::text, 2, '0')
WHERE NOT EXISTS (
    SELECT 1 FROM public.food_pre_order po
    WHERE po.passenger_id = p.passenger_id
      AND po.flight_id = f.flight_id
      AND po.meal_id = m.meal_id
);

INSERT INTO public.survey_response (
    passenger_id, flight_id, meal_id, overall_satisfaction,
    food_taste_score, service_score, value_score, submitted_at
)
SELECT p.passenger_id, f.flight_id, m.meal_id,
       1 + g % 5, 1 + (g + 1) % 5, 1 + (g + 2) % 5, 1 + (g + 3) % 5,
       now() - (g || ' days')::interval
FROM generate_series(1, 30) AS g
JOIN public.passenger p
  ON p.email = 'demo.passenger.' || lpad(g::text, 2, '0') || '@example.com'
JOIN public.flight f ON f.flight_number = 'DM' || lpad(g::text, 4, '0')
JOIN public.meal m ON m.meal_name = 'เมนูทดลอง ' || lpad(g::text, 2, '0')
WHERE NOT EXISTS (
    SELECT 1 FROM public.survey_response sr
    WHERE sr.passenger_id = p.passenger_id AND sr.flight_id = f.flight_id
);

INSERT INTO public.feedback (passenger_id, flight_id, order_id, meal_id, comments, feature_suggestions)
SELECT p.passenger_id, f.flight_id, mo.order_id, m.meal_id,
       CASE g % 3 WHEN 0 THEN 'รสชาติดีและได้รับอาหารตรงเวลา'
           WHEN 1 THEN 'อาหารปริมาณเหมาะสม' ELSE 'อยากให้เพิ่มตัวเลือกอาหาร' END,
       CASE g % 2 WHEN 0 THEN 'เพิ่มเมนูเพื่อสุขภาพ' ELSE NULL END
FROM generate_series(1, 30) AS g
JOIN public.passenger p
  ON p.email = 'demo.passenger.' || lpad(g::text, 2, '0') || '@example.com'
JOIN public.flight f ON f.flight_number = 'DM' || lpad(g::text, 4, '0')
JOIN public.meal m ON m.meal_name = 'เมนูทดลอง ' || lpad(g::text, 2, '0')
JOIN public.meal_order mo
  ON mo.passenger_id = p.passenger_id AND mo.flight_id = f.flight_id
WHERE NOT EXISTS (
    SELECT 1 FROM public.feedback fb
    WHERE fb.passenger_id = p.passenger_id AND fb.flight_id = f.flight_id
);

-- Confirm coverage after seeding. Each operational table should report at least 30.
SELECT 'admin' AS table_name, COUNT(*) AS row_count FROM public.admin
UNION ALL SELECT 'passenger', COUNT(*) FROM public.passenger
UNION ALL SELECT 'supplier', COUNT(*) FROM public.supplier
UNION ALL SELECT 'contract', COUNT(*) FROM public.contract
UNION ALL SELECT 'audit', COUNT(*) FROM public.audit
UNION ALL SELECT 'flight', COUNT(*) FROM public.flight
UNION ALL SELECT 'cabin_crew', COUNT(*) FROM public.cabin_crew
UNION ALL SELECT 'meal', COUNT(*) FROM public.meal
UNION ALL SELECT 'flight_supplier', COUNT(*) FROM public.flight_supplier
UNION ALL SELECT 'flight_meal', COUNT(*) FROM public.flight_meal
UNION ALL SELECT 'meal_order', COUNT(*) FROM public.meal_order
UNION ALL SELECT 'order_detail', COUNT(*) FROM public.order_detail
UNION ALL SELECT 'food_pre_order', COUNT(*) FROM public.food_pre_order
UNION ALL SELECT 'survey_response', COUNT(*) FROM public.survey_response
UNION ALL SELECT 'feedback', COUNT(*) FROM public.feedback
ORDER BY table_name;
