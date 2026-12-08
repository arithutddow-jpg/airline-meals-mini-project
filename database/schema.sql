CREATE DATABASE IF NOT EXISTS airline_inflight_meals
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE airline_inflight_meals;

DROP TABLE IF EXISTS Feedback;
DROP TABLE IF EXISTS Order_Detail;
DROP TABLE IF EXISTS Meal_Order;
DROP TABLE IF EXISTS Cabin_Crew;
DROP TABLE IF EXISTS Meal;
DROP TABLE IF EXISTS Flight;
DROP TABLE IF EXISTS Passenger;

CREATE TABLE Passenger (
    passenger_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    gender ENUM('ชาย', 'หญิง', 'LGBTQ+', 'ไม่ประสงค์ระบุ') DEFAULT 'ไม่ประสงค์ระบุ',
    age_group ENUM('ต่ำกว่า 20 ปี', '20 - 35 ปี', '36 - 50 ปี', '51 ปีขึ้นไป') NOT NULL,
    occupation VARCHAR(100),
    income_range VARCHAR(100),
    email VARCHAR(100) UNIQUE NOT NULL,
    phone CHAR(15),
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE Flight (
    flight_id INT AUTO_INCREMENT PRIMARY KEY,
    flight_number VARCHAR(10) NOT NULL,
    departure_time DATETIME NOT NULL,
    time_slot ENUM(
        'เที่ยวบินเช้า (06.00 - 11.59 น.)',
        'เที่ยวบินบ่าย (12.00 - 17.59 น.)',
        'เที่ยวบินเย็น-ค่ำ (18.00 - 23.59 น.)',
        'เที่ยวบินข้ามคืน (00.00 - 05.59 น.)'
    ) NOT NULL,
    flight_type ENUM('ในประเทศ', 'ระหว่างประเทศระยะสั้น', 'ระหว่างประเทศระยะไกล') DEFAULT 'ในประเทศ',
    origin VARCHAR(50) NOT NULL,
    destination VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE Meal (
    meal_id INT AUTO_INCREMENT PRIMARY KEY,
    meal_name VARCHAR(150) NOT NULL,
    description TEXT,
    price DECIMAL(10, 2) NOT NULL,
    calories INT,
    dietary_type VARCHAR(50) DEFAULT 'Standard',
    is_online_exclusive BOOLEAN DEFAULT FALSE,
    image_url VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE Meal_Order (
    order_id INT AUTO_INCREMENT PRIMARY KEY,
    passenger_id INT NOT NULL,
    flight_id INT NOT NULL,
    seat_number VARCHAR(10) NOT NULL,
    order_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    booking_lead_time ENUM(
        'พร้อมกับการซื้อตั๋วเครื่องบินทันที',
        '1 - 3 วันก่อนออกเดินทาง',
        '24 ชั่วโมงก่อนออกเดินทาง (เดดไลน์)',
        'ไม่แน่นอน / ไม่เคยสั่ง'
    ) DEFAULT '1 - 3 วันก่อนออกเดินทาง',
    total_amount DECIMAL(10, 2) NOT NULL,
    payment_status ENUM('Pending', 'Paid', 'Failed', 'Refunded') DEFAULT 'Pending',
    order_status ENUM('Confirmed', 'Preparing', 'Served', 'Cancelled', 'Substituted') DEFAULT 'Confirmed',
    CONSTRAINT fk_order_passenger FOREIGN KEY (passenger_id) REFERENCES Passenger(passenger_id) ON DELETE CASCADE,
    CONSTRAINT fk_order_flight FOREIGN KEY (flight_id) REFERENCES Flight(flight_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE Order_Detail (
    detail_id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    meal_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    custom_notes TEXT,
    CONSTRAINT fk_detail_order FOREIGN KEY (order_id) REFERENCES Meal_Order(order_id) ON DELETE CASCADE,
    CONSTRAINT fk_detail_meal FOREIGN KEY (meal_id) REFERENCES Meal(meal_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE Feedback (
    feedback_id INT AUTO_INCREMENT PRIMARY KEY,
    passenger_id INT NOT NULL,
    order_id INT,
    q16_usability_score INT CHECK (q16_usability_score BETWEEN 1 AND 5),
    q17_clarity_score INT CHECK (q17_clarity_score BETWEEN 1 AND 5),
    q18_payment_var_score INT CHECK (q18_payment_var_score BETWEEN 1 AND 5),
    q19_accuracy_score INT CHECK (q19_accuracy_score BETWEEN 1 AND 5),
    q20_service_speed_score INT CHECK (q20_service_speed_score BETWEEN 1 AND 5),
    q21_visual_match_score INT CHECK (q21_visual_match_score BETWEEN 1 AND 5),
    q22_taste_freshness_score INT CHECK (q22_taste_freshness_score BETWEEN 1 AND 5),
    q23_value_score INT CHECK (q23_value_score BETWEEN 1 AND 5),
    q24_seat_check_score INT CHECK (q24_seat_check_score BETWEEN 1 AND 5),
    q25_problem_solving_score INT CHECK (q25_problem_solving_score BETWEEN 1 AND 5),
    q26_overall_satisfaction INT CHECK (q26_overall_satisfaction BETWEEN 1 AND 5),
    q27_repeat_intent INT CHECK (q27_repeat_intent BETWEEN 1 AND 5),
    q28_recommendation INT CHECK (q28_recommendation BETWEEN 1 AND 5),
    feature_suggestions TEXT,
    general_comments TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_feedback_passenger FOREIGN KEY (passenger_id) REFERENCES Passenger(passenger_id) ON DELETE CASCADE,
    CONSTRAINT fk_feedback_order FOREIGN KEY (order_id) REFERENCES Meal_Order(order_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE Cabin_Crew (
    crew_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    flight_id INT,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    CONSTRAINT fk_crew_flight FOREIGN KEY (flight_id) REFERENCES Flight(flight_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_order_passenger_flight ON Meal_Order (passenger_id, flight_id);
CREATE INDEX idx_order_detail_meal ON Order_Detail (meal_id);
CREATE INDEX idx_feedback_order_created ON Feedback (order_id, created_at);
CREATE INDEX idx_cabin_crew_flight ON Cabin_Crew (flight_id);
