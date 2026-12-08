USE airline_inflight_meals;

-- 1. รายการอาหารที่ขายดีสุด
SELECT
    m.meal_name,
    SUM(od.quantity) AS total_quantity,
    ROUND(AVG(fb.q22_taste_freshness_score), 2) AS avg_taste_score
FROM Meal m
LEFT JOIN Order_Detail od ON od.meal_id = m.meal_id
LEFT JOIN Feedback fb ON fb.order_id IN (
    SELECT order_id
    FROM Order_Detail
    WHERE meal_id = m.meal_id
)
GROUP BY m.meal_id, m.meal_name
ORDER BY total_quantity DESC, avg_taste_score DESC;

-- 2. สรุปความพึงพอใจตามเที่ยวบิน
SELECT
    f.flight_number,
    f.origin,
    f.destination,
    ROUND(AVG(fb.q26_overall_satisfaction), 2) AS avg_overall_satisfaction,
    ROUND(AVG(fb.q22_taste_freshness_score), 2) AS avg_taste_score
FROM Flight f
LEFT JOIN Meal_Order mo ON mo.flight_id = f.flight_id
LEFT JOIN Feedback fb ON fb.order_id = mo.order_id
GROUP BY f.flight_id, f.flight_number, f.origin, f.destination
ORDER BY avg_overall_satisfaction DESC;

-- 3. รายการสั่งอาหารของผู้โดยสารแต่ละคน
SELECT
    p.name,
    p.email,
    f.flight_number,
    mo.seat_number,
    mo.total_amount,
    mo.order_status,
    GROUP_CONCAT(m.meal_name SEPARATOR ', ') AS ordered_meals
FROM Passenger p
JOIN Meal_Order mo ON mo.passenger_id = p.passenger_id
JOIN Flight f ON f.flight_id = mo.flight_id
JOIN Order_Detail od ON od.order_id = mo.order_id
JOIN Meal m ON m.meal_id = od.meal_id
GROUP BY p.passenger_id, p.name, p.email, f.flight_number, mo.seat_number, mo.total_amount, mo.order_status;

-- 4. สรุปยอดขายรวมตามประเภทรายการอาหาร
SELECT
    dietary_type,
    COUNT(*) AS meal_count,
    ROUND(SUM(price), 2) AS total_catalog_value
FROM Meal
GROUP BY dietary_type
ORDER BY total_catalog_value DESC;

-- 5. รายการอาหารที่รอการจัดส่ง/ยังไม่ได้เสิร์ฟ
SELECT
    mo.order_id,
    p.name,
    f.flight_number,
    mo.seat_number,
    mo.order_status,
    m.meal_name,
    od.quantity
FROM Meal_Order mo
JOIN Passenger p ON p.passenger_id = mo.passenger_id
JOIN Flight f ON f.flight_id = mo.flight_id
JOIN Order_Detail od ON od.order_id = mo.order_id
JOIN Meal m ON m.meal_id = od.meal_id
WHERE mo.order_status IN ('Confirmed', 'Preparing');
