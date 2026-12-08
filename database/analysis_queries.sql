/*
============================================================
   BUSINESS ANALYSIS SQL (PostgreSQL / Supabase)
   16 queries: 4 per required analysis group.
   Run after supabase_schema.sql and supabase_seed_data.sql.
============================================================
*/

-- GROUP 1: SELECT / JOIN

-- Q1: Which passenger ordered which meals on which flights?
SELECT p.passenger_name, f.flight_number, m.meal_name, od.quantity,
       mo.order_status, mo.order_date
FROM public.passenger p
INNER JOIN public.meal_order mo ON mo.passenger_id = p.passenger_id
INNER JOIN public.flight f ON f.flight_id = mo.flight_id
INNER JOIN public.order_detail od ON od.order_id = mo.order_id
INNER JOIN public.meal m ON m.meal_id = od.meal_id
ORDER BY mo.order_date DESC
LIMIT 50;

-- Q2: Which suppliers have valid contracts and what meals do they provide?
SELECT s.supplier_name, c.start_date, c.end_date, m.meal_name, m.dietary_type
FROM public.supplier s
INNER JOIN public.contract c ON c.supplier_id = s.supplier_id
INNER JOIN public.meal m ON m.supplier_id = s.supplier_id
ORDER BY s.supplier_name, m.meal_name;

-- Q3: How do satisfaction scores compare with the route and passenger?
SELECT f.flight_number, f.origin, f.destination, p.passenger_name,
       sr.overall_satisfaction, sr.food_taste_score, sr.service_score
FROM public.survey_response sr
INNER JOIN public.flight f ON f.flight_id = sr.flight_id
INNER JOIN public.passenger p ON p.passenger_id = sr.passenger_id
ORDER BY sr.submitted_at DESC
LIMIT 50;

-- Q4: Which crew member is assigned to each flight and its orders?
SELECT f.flight_number, c.crew_name, mo.order_id, mo.seat_number, mo.order_status
FROM public.flight f
INNER JOIN public.cabin_crew c ON c.flight_id = f.flight_id
INNER JOIN public.meal_order mo ON mo.flight_id = f.flight_id
ORDER BY f.flight_number, mo.order_id;


-- GROUP 2: AGGREGATE FUNCTIONS

-- Q5: What is the overall order and value range for the dataset?
SELECT COUNT(*) AS order_rows,
       COUNT(DISTINCT passenger_id) AS unique_passengers,
       SUM(total_amount) AS total_order_value,
       ROUND(AVG(total_amount), 2) AS average_order_value,
       MIN(total_amount) AS smallest_order,
       MAX(total_amount) AS largest_order
FROM public.meal_order;

-- Q6: How many meals were sold and what revenue did they generate by menu?
SELECT m.meal_name, COUNT(DISTINCT mo.order_id) AS orders,
       SUM(od.quantity) AS quantity_sold,
       SUM(od.quantity * od.unit_price) AS revenue
FROM public.meal m
INNER JOIN public.order_detail od ON od.meal_id = m.meal_id
INNER JOIN public.meal_order mo ON mo.order_id = od.order_id
WHERE mo.order_status <> 'Cancelled'
GROUP BY m.meal_id, m.meal_name
ORDER BY revenue DESC;

-- Q7: How many orders are in each status, shown in a single result row?
SELECT COUNT(*) AS all_orders,
       COUNT(*) FILTER (WHERE order_status = 'Confirmed') AS confirmed_orders,
       COUNT(*) FILTER (WHERE order_status = 'Preparing') AS preparing_orders,
       COUNT(*) FILTER (WHERE order_status = 'Served') AS served_orders,
       COUNT(*) FILTER (WHERE order_status = 'Cancelled') AS cancelled_orders,
       SUM(CASE WHEN payment_status = 'Paid' THEN total_amount ELSE 0 END) AS paid_amount
FROM public.meal_order;

-- Q8: Which meal and flight combinations have the best average ratings?
SELECT m.meal_name, f.flight_number, COUNT(sr.response_id) AS response_count,
       ROUND(AVG(sr.food_taste_score)::numeric, 2) AS avg_taste,
       ROUND(AVG(sr.overall_satisfaction)::numeric, 2) AS avg_satisfaction
FROM public.meal m
INNER JOIN public.survey_response sr ON sr.meal_id = m.meal_id
INNER JOIN public.flight f ON f.flight_id = sr.flight_id
GROUP BY m.meal_name, f.flight_number
ORDER BY avg_satisfaction DESC NULLS LAST;


-- GROUP 3: GROUPING FUNCTIONS

-- Q9: What are meal quantities and sales by diet type and route?
SELECT m.dietary_type, f.origin, f.destination,
       SUM(od.quantity) AS meals_sold,
       SUM(od.quantity * od.unit_price) AS sales
FROM public.meal m
INNER JOIN public.order_detail od ON od.meal_id = m.meal_id
INNER JOIN public.meal_order mo ON mo.order_id = od.order_id
INNER JOIN public.flight f ON f.flight_id = mo.flight_id
GROUP BY m.dietary_type, f.origin, f.destination
ORDER BY m.dietary_type, sales DESC;

-- Q10: Which meal categories have generated at least 1,000 baht?
SELECT m.dietary_type, COUNT(DISTINCT mo.order_id) AS order_count,
       SUM(od.quantity * od.unit_price) AS sales
FROM public.meal m
INNER JOIN public.order_detail od ON od.meal_id = m.meal_id
INNER JOIN public.meal_order mo ON mo.order_id = od.order_id
WHERE mo.payment_status = 'Paid'
GROUP BY m.dietary_type
HAVING SUM(od.quantity * od.unit_price) >= 1000
ORDER BY sales DESC;

-- Q11: How do sales totals roll up from diet type and flight to grand total?
SELECT m.dietary_type, f.flight_number,
       SUM(od.quantity * od.unit_price) AS sales
FROM public.meal m
INNER JOIN public.order_detail od ON od.meal_id = m.meal_id
INNER JOIN public.meal_order mo ON mo.order_id = od.order_id
INNER JOIN public.flight f ON f.flight_id = mo.flight_id
GROUP BY ROLLUP (m.dietary_type, f.flight_number)
ORDER BY m.dietary_type NULLS LAST, f.flight_number NULLS LAST;

-- Q12: What ordered menu list is associated with each flight order?
SELECT mo.order_id, f.flight_number,
       string_agg(m.meal_name, ', ' ORDER BY m.meal_name) AS ordered_meals,
       SUM(od.quantity) AS total_items
FROM public.meal_order mo
INNER JOIN public.flight f ON f.flight_id = mo.flight_id
INNER JOIN public.order_detail od ON od.order_id = mo.order_id
INNER JOIN public.meal m ON m.meal_id = od.meal_id
GROUP BY mo.order_id, f.flight_number
ORDER BY mo.order_id;


-- GROUP 4: STATISTICAL / MATHEMATICAL FUNCTIONS

-- Q13: How much does overall passenger satisfaction vary?
SELECT ROUND(AVG(overall_satisfaction)::numeric, 2) AS mean_score,
       ROUND(STDDEV_SAMP(overall_satisfaction)::numeric, 2) AS sample_stddev,
       ROUND(VARIANCE(overall_satisfaction)::numeric, 2) AS score_variance
FROM public.survey_response;

-- Q14: What is the most common score and the median meal taste score?
SELECT MODE() WITHIN GROUP (ORDER BY food_taste_score) AS most_common_taste_score,
       PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY food_taste_score) AS median_taste_score
FROM public.survey_response;

-- Q15: What is the estimated range containing the middle 90% of order values?
SELECT ROUND(MIN(total_amount), 2) AS minimum_value,
       ROUND(PERCENTILE_CONT(0.05) WITHIN GROUP (ORDER BY total_amount)::numeric, 2) AS p05,
       ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY total_amount)::numeric, 2) AS p95,
       ROUND(MAX(total_amount), 2) AS maximum_value
FROM public.meal_order;

-- Q16: How do satisfaction average and variation differ by route?
SELECT f.origin, f.destination,
       COUNT(sr.response_id) AS response_count,
       ROUND(AVG(sr.overall_satisfaction)::numeric, 2) AS average_score,
       ROUND(STDDEV_POP(sr.overall_satisfaction)::numeric, 2) AS population_stddev,
       ROUND(VARIANCE(sr.overall_satisfaction)::numeric, 2) AS score_variance
FROM public.flight f
INNER JOIN public.survey_response sr ON sr.flight_id = f.flight_id
GROUP BY f.origin, f.destination
ORDER BY average_score DESC;
