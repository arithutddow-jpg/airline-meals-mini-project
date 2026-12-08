USE airline_inflight_meals;

INSERT INTO Passenger (name, gender, age_group, occupation, income_range, email, phone, password)
VALUES
    ('นภัสสรา จันทร์ทอง', 'หญิง', '20 - 35 ปี', 'นักศึกษา', '20,000 - 40,000 บาท', 'naphat1@email.com', '0812345678', 'hashed_pw_1'),
    ('กิตติศักดิ์ รัตนกุล', 'ชาย', '36 - 50 ปี', 'พนักงานบริษัท', '40,001 - 80,000 บาท', 'kittisak@email.com', '0823456789', 'hashed_pw_2'),
    ('สุนีย์ มณีวงศ์', 'LGBTQ+', '51 ปีขึ้นไป', 'Retired', '80,001 บาทขึ้นไป', 'sunee@email.com', '0834567890', 'hashed_pw_3');

INSERT INTO Flight (flight_number, departure_time, time_slot, flight_type, origin, destination)
VALUES
    ('TG101', '2026-11-10 08:30:00', 'เที่ยวบินเช้า (06.00 - 11.59 น.)', 'ระหว่างประเทศระยะสั้น', 'กรุงเทพฯ', 'สิงคโปร์'),
    ('PG204', '2026-11-10 13:45:00', 'เที่ยวบินบ่าย (12.00 - 17.59 น.)', 'ในประเทศ', 'เชียงใหม่', 'กรุงเทพฯ'),
    ('FD503', '2026-11-11 19:20:00', 'เที่ยวบินเย็น-ค่ำ (18.00 - 23.59 น.)', 'ระหว่างประเทศระยะไกล', 'กรุงเทพฯ', 'ลอนดอน');

INSERT INTO Meal (meal_name, description, price, calories, dietary_type, is_online_exclusive, image_url, is_active)
VALUES
    ('สลัดซีซาร์', 'สลัดผักสดพร้อมไก่กรอบและซอสซีซาร์', 280.00, 420, 'Standard', FALSE, 'images/caesar_salad.jpg', TRUE),
    ('ข้าวผัดกะเพรา', 'เมนูไทยยอดนิยมความเข้มข้นของกะเพรา', 220.00, 500, 'Standard', FALSE, 'images/krapow.jpg', TRUE),
    ('มังสวิรัติผัดผัก', 'เมนูมังสวิรัติสำหรับผู้ใช้อาหารเจ', 240.00, 390, 'มังสวิรัติ', FALSE, 'images/veggie_stirfry.jpg', TRUE),
    ('ฮาลาล Chicken Rice', 'เมนูฮาลาลพร้อมข้าวและไก่หอม', 260.00, 470, 'ฮาลาล', TRUE, 'images/halal_chicken_rice.jpg', TRUE),
    ('Set A - Vegetarian', 'ชุดอาหารเจแบบสบายๆ', 300.00, 450, 'เจ', TRUE, 'images/veg_set.jpg', TRUE);

INSERT INTO Meal_Order (passenger_id, flight_id, seat_number, order_date, booking_lead_time, total_amount, payment_status, order_status)
VALUES
    (1, 1, '12A', '2026-11-08 12:00:00', '1 - 3 วันก่อนออกเดินทาง', 500.00, 'Paid', 'Preparing'),
    (2, 2, '7C', '2026-11-09 09:10:00', '24 ชั่วโมงก่อนออกเดินทาง (เดดไลน์)', 220.00, 'Paid', 'Confirmed'),
    (3, 3, '18D', '2026-11-09 15:30:00', '1 - 3 วันก่อนออกเดินทาง', 540.00, 'Pending', 'Confirmed');

INSERT INTO Order_Detail (order_id, meal_id, quantity, custom_notes)
VALUES
    (1, 1, 1, 'ไม่ใส่ถั่วงอก'),
    (1, 3, 1, 'ไม่ใส่กุ้ง'),
    (2, 2, 1, NULL),
    (3, 4, 2, 'เพิ่มน้ำส้ม');

INSERT INTO Cabin_Crew (name, flight_id, email, password)
VALUES
    ('นุชรี วงศ์ไพร', 1, 'crew1.flight1@email.com', 'crew_pw_1'),
    ('อาทิตย์ ทองสุข', 2, 'crew2.flight2@email.com', 'crew_pw_2');

INSERT INTO Feedback (
    passenger_id, order_id, q16_usability_score, q17_clarity_score, q18_payment_var_score,
    q19_accuracy_score, q20_service_speed_score, q21_visual_match_score, q22_taste_freshness_score,
    q23_value_score, q24_seat_check_score, q25_problem_solving_score, q26_overall_satisfaction,
    q27_repeat_intent, q28_recommendation, feature_suggestions, general_comments
)
VALUES
    (
        1, 1,
        5, 4, 5,
        5, 4, 5, 5,
        4, 5, 4, 5,
        4, 5,
        'เพิ่มเมนูอาหารคลายกังวลสำหรับผู้มีภาวะแพ้อาหาร',
        'การสั่งอาหารง่ายและรวดเร็วมาก'
    ),
    (
        2, 2,
        4, 4, 3,
        5, 5, 4, 4,
        4, 4, 3, 4,
        4, 4,
        'ควรมีเมนูสำหรับคนที่รับประทานอาหารแบบเบา',
        'รสชาติพอใช้ได้ แต่ต้องปรับเวลาในสนามบินให้เร็วขึ้น'
    );
