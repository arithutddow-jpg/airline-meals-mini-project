/*
============================================================
   AIRLINE FOOD SERVICE MANAGEMENT SYSTEM
   PostgreSQL Version

   This is a standalone schema based on the supplied example.
   It does not drop existing tables or databases.
============================================================

Create a database first, if needed:
    CREATE DATABASE airline_inflight_meals;

Then connect to airline_inflight_meals and run this file.
*/


/* ==========================================================
   PASSENGER
   ผู้โดยสาร
========================================================== */

CREATE TABLE passenger (
    passenger_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    passenger_name VARCHAR(100) NOT NULL,
    gender VARCHAR(30),
    age_group VARCHAR(30),
    occupation VARCHAR(100),
    dietary_restriction VARCHAR(255),
    email VARCHAR(100) UNIQUE NOT NULL,
    phone VARCHAR(20),
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

/*
Relationship

Passenger 1 ----- M Meal_Order
Passenger 1 ----- M Food_Pre_Order
Passenger 1 ----- M Survey_Response
Passenger 1 ----- M Feedback
*/


/* ==========================================================
   ADMIN
   ผู้ดูแลระบบ
========================================================== */

CREATE TABLE admin (
    admin_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    admin_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

/*
Relationship

Admin 1 ----- M Supplier
Admin 1 ----- M Contract
Admin 1 ----- M Meal
*/


/* ==========================================================
   SUPPLIER
   ผู้ผลิตหรือจัดส่งอาหาร
========================================================== */

CREATE TABLE supplier (
    supplier_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_by_admin_id INTEGER,
    supplier_name VARCHAR(100) NOT NULL,
    contact_phone VARCHAR(20),
    email VARCHAR(100),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_supplier_admin
        FOREIGN KEY (created_by_admin_id)
        REFERENCES admin(admin_id)
        ON DELETE SET NULL
);

/*
Relationship

Admin 1 ----- M Supplier
Supplier 1 ----- M Contract
Supplier 1 ----- M Audit
Supplier 1 ----- M Meal
Supplier M ----- N Flight through Flight_Supplier
*/


/* ==========================================================
   CONTRACT
   สัญญาระหว่างสายการบินกับ Supplier
========================================================== */

CREATE TABLE contract (
    contract_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    supplier_id INTEGER NOT NULL,
    approved_by_admin_id INTEGER,
    start_date DATE,
    end_date DATE,
    terms TEXT,

    CONSTRAINT chk_contract_dates
        CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
    CONSTRAINT fk_contract_supplier
        FOREIGN KEY (supplier_id)
        REFERENCES supplier(supplier_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_contract_admin
        FOREIGN KEY (approved_by_admin_id)
        REFERENCES admin(admin_id)
        ON DELETE SET NULL
);

/*
Relationship

Supplier 1 ----- M Contract
Admin 1 ----- M Contract
Contract 1 ----- M Audit
*/


/* ==========================================================
   AUDIT
   การตรวจสอบ Supplier
========================================================== */

CREATE TABLE audit (
    audit_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    supplier_id INTEGER NOT NULL,
    contract_id INTEGER,
    audit_date DATE NOT NULL DEFAULT CURRENT_DATE,
    result VARCHAR(100),
    compliance BOOLEAN,
    notes TEXT,

    CONSTRAINT fk_audit_supplier
        FOREIGN KEY (supplier_id)
        REFERENCES supplier(supplier_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_audit_contract
        FOREIGN KEY (contract_id)
        REFERENCES contract(contract_id)
        ON DELETE SET NULL
);

/*
Relationship

Supplier 1 ----- M Audit
Contract 1 ----- M Audit (optional contract per audit)
*/


/* ==========================================================
   FLIGHT
   เที่ยวบิน
========================================================== */

CREATE TABLE flight (
    flight_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    flight_number VARCHAR(20) NOT NULL,
    departure_time TIMESTAMP NOT NULL,
    origin VARCHAR(100) NOT NULL,
    destination VARCHAR(100) NOT NULL,
    flight_type VARCHAR(50),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

/*
Relationship

Flight 1 ----- M Cabin_Crew
Flight 1 ----- M Meal_Order
Flight 1 ----- M Food_Pre_Order
Flight 1 ----- M Survey_Response
Flight 1 ----- M Feedback
Flight M ----- N Supplier through Flight_Supplier
Flight M ----- N Meal through Flight_Meal
*/


/* ==========================================================
   CABIN CREW
   ลูกเรือ
========================================================== */

CREATE TABLE cabin_crew (
    crew_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    flight_id INTEGER,
    crew_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE,
    password_hash VARCHAR(255),

    CONSTRAINT fk_cabin_crew_flight
        FOREIGN KEY (flight_id)
        REFERENCES flight(flight_id)
        ON DELETE SET NULL
);

/*
Relationship

Flight 1 ----- M Cabin_Crew
Cabin_Crew 1 ----- M Meal_Order (orders served by this crew member)
*/


/* ==========================================================
   MEAL
   เมนูอาหาร
========================================================== */

CREATE TABLE meal (
    meal_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    supplier_id INTEGER,
    created_by_admin_id INTEGER,
    meal_name VARCHAR(150) NOT NULL,
    description TEXT,
    price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
    calories INTEGER CHECK (calories IS NULL OR calories >= 0),
    dietary_type VARCHAR(50) NOT NULL DEFAULT 'Standard',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    CONSTRAINT fk_meal_supplier
        FOREIGN KEY (supplier_id)
        REFERENCES supplier(supplier_id)
        ON DELETE SET NULL,
    CONSTRAINT fk_meal_admin
        FOREIGN KEY (created_by_admin_id)
        REFERENCES admin(admin_id)
        ON DELETE SET NULL
);

/*
Relationship

Admin 1 ----- M Meal
Supplier 1 ----- M Meal
Meal 1 ----- M Order_Detail
Meal 1 ----- M Food_Pre_Order
Meal 1 ----- M Survey_Response
Meal 1 ----- M Feedback
Meal M ----- N Flight through Flight_Meal
*/


/* ==========================================================
   FLIGHT_SUPPLIER
   ตารางกลางเชื่อมเที่ยวบินกับ Supplier
========================================================== */

CREATE TABLE flight_supplier (
    flight_id INTEGER NOT NULL,
    supplier_id INTEGER NOT NULL,

    CONSTRAINT pk_flight_supplier PRIMARY KEY (flight_id, supplier_id),
    CONSTRAINT fk_fs_flight
        FOREIGN KEY (flight_id)
        REFERENCES flight(flight_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_fs_supplier
        FOREIGN KEY (supplier_id)
        REFERENCES supplier(supplier_id)
        ON DELETE CASCADE
);

/*
Relationship

Flight M ----- N Supplier
*/


/* ==========================================================
   FLIGHT_MEAL
   ตารางกลางเชื่อมเที่ยวบินกับเมนูอาหาร
========================================================== */

CREATE TABLE flight_meal (
    flight_id INTEGER NOT NULL,
    meal_id INTEGER NOT NULL,

    CONSTRAINT pk_flight_meal PRIMARY KEY (flight_id, meal_id),
    CONSTRAINT fk_fm_flight
        FOREIGN KEY (flight_id)
        REFERENCES flight(flight_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_fm_meal
        FOREIGN KEY (meal_id)
        REFERENCES meal(meal_id)
        ON DELETE CASCADE
);

/*
Relationship

Flight M ----- N Meal
*/


/* ==========================================================
   MEAL ORDER
   การสั่งอาหาร
========================================================== */

CREATE TABLE meal_order (
    order_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    passenger_id INTEGER NOT NULL,
    flight_id INTEGER NOT NULL,
    served_by_crew_id INTEGER,
    seat_number VARCHAR(10) NOT NULL,
    order_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    total_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
    payment_status VARCHAR(20) NOT NULL DEFAULT 'Pending',
    order_status VARCHAR(20) NOT NULL DEFAULT 'Confirmed',

    CONSTRAINT chk_order_payment_status
        CHECK (payment_status IN ('Pending', 'Paid', 'Failed', 'Refunded')),
    CONSTRAINT chk_order_status
        CHECK (order_status IN ('Confirmed', 'Preparing', 'Served', 'Cancelled', 'Substituted')),
    CONSTRAINT fk_order_passenger
        FOREIGN KEY (passenger_id)
        REFERENCES passenger(passenger_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_order_flight
        FOREIGN KEY (flight_id)
        REFERENCES flight(flight_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_order_crew
        FOREIGN KEY (served_by_crew_id)
        REFERENCES cabin_crew(crew_id)
        ON DELETE SET NULL
);

/*
Relationship

Passenger 1 ----- M Meal_Order
Flight 1 ----- M Meal_Order
Cabin_Crew 1 ----- M Meal_Order (optional crew assignment)
Meal_Order 1 ----- M Order_Detail
Meal_Order 1 ----- M Feedback
*/


/* ==========================================================
   ORDER DETAIL
   รายละเอียดรายการอาหารในคำสั่งซื้อ
========================================================== */

CREATE TABLE order_detail (
    detail_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id INTEGER NOT NULL,
    meal_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
    custom_notes TEXT,

    CONSTRAINT fk_od_order
        FOREIGN KEY (order_id)
        REFERENCES meal_order(order_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_od_meal
        FOREIGN KEY (meal_id)
        REFERENCES meal(meal_id)
        ON DELETE RESTRICT,
    CONSTRAINT uq_order_detail_meal UNIQUE (order_id, meal_id)
);

/*
Relationship

Meal_Order 1 ----- M Order_Detail
Meal 1 ----- M Order_Detail

Order_Detail resolves the Meal_Order M ----- N Meal relationship.
*/


/* ==========================================================
   FOOD PRE-ORDER
   การจองอาหารล่วงหน้า
========================================================== */

CREATE TABLE food_pre_order (
    pre_order_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    passenger_id INTEGER NOT NULL,
    flight_id INTEGER NOT NULL,
    meal_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    requested_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(20) NOT NULL DEFAULT 'Pending',

    CONSTRAINT chk_pre_order_status
        CHECK (status IN ('Pending', 'Confirmed', 'Cancelled')),
    CONSTRAINT fk_fpo_passenger
        FOREIGN KEY (passenger_id)
        REFERENCES passenger(passenger_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_fpo_flight
        FOREIGN KEY (flight_id)
        REFERENCES flight(flight_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_fpo_meal
        FOREIGN KEY (meal_id)
        REFERENCES meal(meal_id)
        ON DELETE RESTRICT
);

/*
Relationship

Passenger 1 ----- M Food_Pre_Order
Flight 1 ----- M Food_Pre_Order
Meal 1 ----- M Food_Pre_Order
*/


/* ==========================================================
   SURVEY RESPONSE
   แบบสอบถามความพึงพอใจ
========================================================== */

CREATE TABLE survey_response (
    response_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    passenger_id INTEGER NOT NULL,
    flight_id INTEGER NOT NULL,
    meal_id INTEGER,
    overall_satisfaction INTEGER CHECK (overall_satisfaction BETWEEN 1 AND 5),
    food_taste_score INTEGER CHECK (food_taste_score BETWEEN 1 AND 5),
    service_score INTEGER CHECK (service_score BETWEEN 1 AND 5),
    value_score INTEGER CHECK (value_score BETWEEN 1 AND 5),
    submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_sr_passenger
        FOREIGN KEY (passenger_id)
        REFERENCES passenger(passenger_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_sr_flight
        FOREIGN KEY (flight_id)
        REFERENCES flight(flight_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_sr_meal
        FOREIGN KEY (meal_id)
        REFERENCES meal(meal_id)
        ON DELETE SET NULL
);

/*
Relationship

Passenger 1 ----- M Survey_Response
Flight 1 ----- M Survey_Response
Meal 1 ----- M Survey_Response (optional meal-specific response)
*/


/* ==========================================================
   FEEDBACK
   ข้อเสนอแนะและความคิดเห็น
========================================================== */

CREATE TABLE feedback (
    feedback_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    passenger_id INTEGER NOT NULL,
    flight_id INTEGER NOT NULL,
    order_id INTEGER,
    meal_id INTEGER,
    comments TEXT,
    feature_suggestions TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_fb_passenger
        FOREIGN KEY (passenger_id)
        REFERENCES passenger(passenger_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_fb_flight
        FOREIGN KEY (flight_id)
        REFERENCES flight(flight_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_fb_order
        FOREIGN KEY (order_id)
        REFERENCES meal_order(order_id)
        ON DELETE SET NULL,
    CONSTRAINT fk_fb_meal
        FOREIGN KEY (meal_id)
        REFERENCES meal(meal_id)
        ON DELETE SET NULL
);

/*
Relationship

Passenger 1 ----- M Feedback
Flight 1 ----- M Feedback
Meal_Order 1 ----- M Feedback (optional order reference)
Meal 1 ----- M Feedback (optional meal reference)
*/


/* ==========================================================
   INDEXES
========================================================== */

CREATE INDEX idx_meal_order_passenger ON meal_order (passenger_id);
CREATE INDEX idx_meal_order_flight ON meal_order (flight_id);
CREATE INDEX idx_meal_order_crew ON meal_order (served_by_crew_id);
CREATE INDEX idx_order_detail_meal ON order_detail (meal_id);
CREATE INDEX idx_food_pre_order_flight ON food_pre_order (flight_id);
CREATE INDEX idx_survey_flight_submitted ON survey_response (flight_id, submitted_at);
CREATE INDEX idx_feedback_flight_created ON feedback (flight_id, created_at);


/* ==========================================================
   SUMMARY OF RELATIONSHIPS
========================================================== */

/*
Admin
|-- Supplier
|   |-- Contract
|   |   `-- Audit
|   |-- Audit
|   `-- Meal
|-- Contract
`-- Meal

Supplier
|-- Contract
|-- Audit
|-- Meal
`-- Flight_Supplier

Flight
|-- Cabin_Crew
|-- Meal_Order
|-- Food_Pre_Order
|-- Survey_Response
|-- Feedback
|-- Flight_Supplier
`-- Flight_Meal

Passenger
|-- Meal_Order
|-- Food_Pre_Order
|-- Survey_Response
`-- Feedback

Meal
|-- Order_Detail
|-- Food_Pre_Order
|-- Survey_Response
|-- Feedback
`-- Flight_Meal

Meal_Order
|-- Order_Detail
`-- Feedback
*/
