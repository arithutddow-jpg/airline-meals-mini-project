/*
============================================================
                 SUMMARY OF RELATIONSHIPS
============================================================

Airline In-flight Meal Pre-order System
Database: airline_inflight_meals

Passenger
|-- Meal_Order
|   |-- Order_Detail
|   |   `-- Meal
|   `-- Feedback
`-- Feedback

Flight
|-- Meal_Order
`-- Cabin_Crew

Meal
`-- Order_Detail

Relationship details
------------------------------------------------------------
Passenger 1 ---- many Meal_Order
    Meal_Order.passenger_id -> Passenger.passenger_id

Flight 1 ---- many Meal_Order
    Meal_Order.flight_id -> Flight.flight_id

Meal_Order 1 ---- many Order_Detail
    Order_Detail.order_id -> Meal_Order.order_id

Meal 1 ---- many Order_Detail
    Order_Detail.meal_id -> Meal.meal_id

Passenger 1 ---- many Feedback
    Feedback.passenger_id -> Passenger.passenger_id

Meal_Order 1 ---- zero or many Feedback
    Feedback.order_id -> Meal_Order.order_id (optional)

Flight 1 ---- zero or many Cabin_Crew
    Cabin_Crew.flight_id -> Flight.flight_id (optional)

Notes
------------------------------------------------------------
- Order_Detail links Meal_Order and Meal. Therefore, a single
  order can contain multiple meals, and a meal can appear in
  many orders.
- Feedback is connected directly to Passenger and optionally
  to Meal_Order.
- Cabin_Crew can be assigned to a flight; flight_id may be NULL.

============================================================
*/
