import csv
import io
import zipfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DATASET_DIR = ROOT / "dataset"
ZIP_PATH = ROOT / "airline_meals_dataset.zip"

DIETS = ["Standard", "มังสวิรัติ", "ฮาลาล", "เจ", "Low-carb"]
PAYMENT = ["Pending", "Paid", "Paid", "Paid", "Paid"]
STATUS = ["Preparing", "Served", "Confirmed", "Confirmed", "Confirmed", "Confirmed"]


def rows_for(table):
    rows = []
    for i in range(1, 31):
        email_no = f"{i:02d}"
        category = DIETS[i % len(DIETS)]
        price = 150 + (i % 12) * 25
        quantity = 1 + i % 2
        passenger_email = f"demo.passenger.{email_no}@example.com"
        flight_number = f"DM{i:04d}"
        meal_name = f"เมนูทดลอง {email_no}"
        supplier_name = f"ผู้จัดจำหน่ายตัวอย่าง {email_no}"
        admin_email = f"demo.admin.{email_no}@example.com"
        departure = f"2026-11-{(i % 28) + 1:02d} 10:00:00+07"
        order_time = f"2026-10-{(i % 28) + 1:02d} 10:00:00+07"

        if table == "passenger":
            rows.append({
                "passenger_id": i, "auth_user_id": "", "passenger_name": f"ผู้โดยสารตัวอย่าง {email_no}",
                "gender": ["หญิง", "ชาย", "LGBTQ+", "ไม่ประสงค์ระบุ"][i % 4],
                "age_group": ["ต่ำกว่า 20 ปี", "20 - 35 ปี", "36 - 50 ปี", "51 ปีขึ้นไป"][i % 4],
                "occupation": ["นักศึกษา", "พนักงานบริษัท", "ธุรกิจส่วนตัว"][i % 3],
                "dietary_restriction": ["ไม่มี", "ฮาลาล", "มังสวิรัติ", "ไม่รับประทานถั่ว"][i % 4],
                "email": passenger_email, "phone": f"080000{i:04d}", "created_at": "2026-11-01T10:00:00+07:00",
            })
        elif table == "admin":
            rows.append({"admin_id": i, "auth_user_id": "", "admin_name": f"ผู้ดูแลระบบตัวอย่าง {email_no}", "email": admin_email})
        elif table == "supplier":
            rows.append({
                "supplier_id": i, "created_by_admin_id": i, "supplier_name": supplier_name,
                "contact_phone": f"02000{i:05d}", "email": f"demo.supplier.{email_no}@example.com",
                "created_at": "2026-11-01T10:00:00+07:00",
            })
        elif table == "contract":
            rows.append({
                "contract_id": i, "supplier_id": i, "approved_by_admin_id": i,
                "start_date": "2026-10-01", "end_date": "2027-10-01",
                "terms": f"สัญญาจำลองรายที่ {email_no}",
            })
        elif table == "audit":
            rows.append({
                "audit_id": i, "supplier_id": i, "contract_id": i,
                "audit_date": f"2026-11-{(i % 28) + 1:02d}",
                "result": "ต้องปรับปรุง" if i % 4 == 0 else "ผ่าน",
                "compliance": "false" if i % 4 == 0 else "true", "notes": "บันทึกผลตรวจจำลอง",
            })
        elif table == "flight":
            rows.append({
                "flight_id": i, "flight_number": flight_number, "departure_time": departure,
                "origin": ["กรุงเทพฯ", "เชียงใหม่", "ภูเก็ต"][i % 3],
                "destination": ["สิงคโปร์", "กรุงเทพฯ", "เชียงใหม่"][i % 3],
                "flight_type": "ในประเทศ" if i % 2 == 0 else "ระหว่างประเทศระยะสั้น",
            })
        elif table == "cabin_crew":
            rows.append({
                "crew_id": i, "auth_user_id": "", "flight_id": i,
                "crew_name": f"ลูกเรือตัวอย่าง {email_no}",
                "email": f"demo.crew.{email_no}@example.com",
            })
        elif table == "meal":
            rows.append({
                "meal_id": i, "supplier_id": i, "created_by_admin_id": i,
                "meal_name": meal_name, "description": "อาหารตัวอย่างสำหรับทดสอบระบบและรายงาน",
                "price": price, "calories": 300 + (i % 8) * 45, "dietary_type": category, "is_active": "true",
            })
        elif table == "flight_supplier":
            rows.append({"flight_id": i, "supplier_id": i})
        elif table == "flight_meal":
            rows.append({"flight_id": i, "meal_id": i})
        elif table == "meal_order":
            rows.append({
                "order_id": i, "passenger_id": i, "flight_id": i, "served_by_crew_id": "",
                "seat_number": f"{i}A", "order_date": order_time, "total_amount": price * quantity,
                "payment_status": PAYMENT[i % len(PAYMENT)], "order_status": STATUS[i % len(STATUS)],
            })
        elif table == "order_detail":
            rows.append({
                "detail_id": i, "order_id": i, "meal_id": i, "quantity": quantity,
                "unit_price": price, "custom_notes": "ไม่ใส่พริก" if i % 3 == 0 else "",
            })
        elif table == "food_pre_order":
            rows.append({
                "pre_order_id": i, "passenger_id": i, "flight_id": i, "meal_id": i,
                "quantity": quantity, "requested_at": order_time,
                "status": "Pending" if i % 3 == 0 else "Confirmed",
            })
        elif table == "survey_response":
            rows.append({
                "response_id": i, "passenger_id": i, "flight_id": i, "meal_id": i,
                "overall_satisfaction": 1 + i % 5, "food_taste_score": 1 + (i + 1) % 5,
                "service_score": 1 + (i + 2) % 5, "value_score": 1 + (i + 3) % 5,
                "submitted_at": order_time,
            })
        elif table == "feedback":
            rows.append({
                "feedback_id": i, "passenger_id": i, "flight_id": i, "order_id": i, "meal_id": i,
                "comments": ["รสชาติดีและได้รับอาหารตรงเวลา", "อาหารปริมาณเหมาะสม", "อยากให้เพิ่มตัวเลือกอาหาร"][i % 3],
                "feature_suggestions": "เพิ่มเมนูเพื่อสุขภาพ" if i % 2 == 0 else "",
                "created_at": order_time,
            })
    return rows


TABLES = [
    "admin", "passenger", "supplier", "contract", "audit", "flight", "cabin_crew",
    "meal", "flight_supplier", "flight_meal", "meal_order", "order_detail",
    "food_pre_order", "survey_response", "feedback",
]


def main():
    DATASET_DIR.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(ZIP_PATH, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for table in TABLES:
            data = rows_for(table)
            output = io.StringIO(newline="")
            writer = csv.DictWriter(output, fieldnames=list(data[0]), lineterminator="\n")
            writer.writeheader()
            writer.writerows(data)
            content = output.getvalue().encode("utf-8-sig")
            file_path = DATASET_DIR / f"{table}.csv"
            file_path.write_bytes(content)
            archive.writestr(f"dataset/{table}.csv", content)

        readme = (
            "Airline Meals sample dataset\n"
            "15 CSV files, 30 deterministic demo rows per file, UTF-8 with BOM.\n"
            "IDs 1..30 are for a clean demonstration import. Do not treat demo values as real passenger data.\n"
            "For a populated Supabase project, use database/supabase_seed_data.sql, which resolves generated IDs by demo labels.\n"
        )
        (DATASET_DIR / "README.txt").write_text(readme, encoding="utf-8")
        archive.writestr("dataset/README.txt", readme.encode("utf-8"))
    print(f"Created {ZIP_PATH}")
    print(f"Tables: {len(TABLES)}; records: {len(TABLES) * 30}")


if __name__ == "__main__":
    main()
