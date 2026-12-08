import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SQL_PATH = ROOT / "database" / "analysis_queries.sql"
OUTPUT_PATH = ROOT / "docs" / "query_analysis.md"

QUESTIONS = {
    1: ("ผู้โดยสารแต่ละคนสั่งอาหารอะไร บนเที่ยวบินใด และมีสถานะอย่างไร?",
        "ใช้ตรวจสอบความเชื่อมโยงระหว่างผู้โดยสาร เที่ยวบิน เมนู และรายการสั่งซื้อ แต่ละแถวคือหนึ่งรายการอาหาร"),
    2: ("Supplier รายใดมีสัญญาและจัดหาเมนูใด?",
        "ใช้ตรวจสอบความสัมพันธ์ Supplier–Contract–Meal และค้นหาผู้จัดจำหน่ายที่ยังมีเมนูเชื่อมอยู่"),
    3: ("คะแนนประเมินของผู้โดยสารสัมพันธ์กับเส้นทางเที่ยวบินอย่างไร?",
        "เปรียบเทียบคะแนนรสชาติ บริการ และความพึงพอใจรายผู้ตอบกับเที่ยวบินจริง"),
    4: ("ลูกเรือเที่ยวบินใดดูแลคำสั่งซื้อรายการใด?",
        "ใช้วางแผนการเสิร์ฟและตรวจว่าคำสั่งใดอยู่ในเที่ยวบินที่ลูกเรือรับผิดชอบ"),
    5: ("จำนวนคำสั่งและมูลค่าคำสั่งซื้อมีภาพรวมอย่างไร?",
        "COUNT(*) คือจำนวนแถวคำสั่ง, DISTINCT คือจำนวนผู้โดยสารไม่ซ้ำ; SUM/AVG/MIN/MAX อธิบายมูลค่ารวมและช่วงราคา"),
    6: ("เมนูใดขายได้มากและสร้างรายได้เท่าใด?",
        "เรียงยอดขายลดหลั่นเพื่อหาทั้งเมนูทำรายได้สูงและจำนวนหน่วยที่ขายได้"),
    7: ("คำสั่งซื้อกระจายตามสถานะและชำระแล้วเท่าใด?",
        "คอลัมน์ FILTER แสดงจำนวนแต่ละสถานะในแถวเดียว ส่วน CASE รวมเฉพาะยอดที่ชำระแล้ว"),
    8: ("เมนูและเที่ยวบินใดได้คะแนนประเมินเฉลี่ยสูง?",
        "ใช้ค่าเฉลี่ยคะแนนรสชาติ/ความพึงพอใจและจำนวนผู้ตอบประกอบการพิจารณา; จำนวนผู้ตอบน้อยควรระวัง"),
    9: ("ยอดขายและจำนวนเมนูแตกต่างตามประเภทอาหารและเส้นทางอย่างไร?",
        "เปรียบเทียบกลุ่มหลายมิติ เพื่อดูว่าประเภทอาหารใดเหมาะกับเส้นทางใด"),
    10: ("ประเภทอาหารใดมียอดขายที่ชำระแล้วอย่างน้อย 1,000 บาท?",
        "HAVING กรองผลรวมหลังจัดกลุ่ม จึงแสดงเฉพาะประเภทที่ผ่านเกณฑ์"),
    11: ("ยอดขายย่อยและยอดรวมตามประเภทอาหาร/เที่ยวบินเป็นอย่างไร?",
        "ROLLUP สร้างผลรวมย่อยตามประเภทและเที่ยวบิน รวมถึง grand total ที่ค่ากลุ่มเป็น NULL"),
    12: ("คำสั่งซื้อหนึ่งรายการประกอบด้วยเมนูอะไรบ้าง?",
        "string_agg รวมชื่อเมนูตามลำดับตัวอักษร และ SUM(quantity) แสดงจำนวนอาหารรวม"),
    13: ("คะแนนความพึงพอใจโดยรวมกระจายมากน้อยเพียงใด?",
        "ค่าเฉลี่ยเป็นระดับกลาง; ส่วนเบี่ยงเบนมาตรฐานและ variance สูงหมายถึงคะแนนแตกต่างกันมากขึ้น"),
    14: ("คะแนนรสชาติที่พบมากที่สุดและค่ามัธยฐานคือเท่าใด?",
        "MODE แสดงคะแนนที่ปรากฏบ่อยที่สุด; median แบ่งข้อมูลคะแนนเป็นครึ่งล่างและครึ่งบน"),
    15: ("ช่วงราคา order ตั้งแต่ percentile 5 ถึง 95 เป็นเท่าใด?",
        "ช่วง p05–p95 ช่วยดูช่วงมูลค่าปกติ โดยลดอิทธิพลจากค่าต่ำ/สูงสุดที่ผิดปกติ"),
    16: ("คะแนนความพึงพอใจและความแปรปรวนต่างกันตามเส้นทางหรือไม่?",
        "เทียบค่าเฉลี่ยและส่วนเบี่ยงเบนมาตรฐานรายเส้นทาง พร้อมจำนวนผู้ตอบเป็นบริบท"),
}

GROUPS = {
    1: "SELECT / JOIN", 2: "SELECT / JOIN", 3: "SELECT / JOIN", 4: "SELECT / JOIN",
    5: "Aggregate Functions", 6: "Aggregate Functions", 7: "Aggregate Functions", 8: "Aggregate Functions",
    9: "Grouping Functions", 10: "Grouping Functions", 11: "Grouping Functions", 12: "Grouping Functions",
    13: "Statistical / Mathematical", 14: "Statistical / Mathematical",
    15: "Statistical / Mathematical", 16: "Statistical / Mathematical",
}


def main():
    source = SQL_PATH.read_text(encoding="utf-8")
    sections = re.split(r"(?m)^-- Q(\d+):\s*(.+)$", source)
    output = [
        "# SQL Analysis — Business Questions, Queries, and Interpretation",
        "",
        "ผลจริงและภาพหน้าจอต้องเติมจาก Supabase project หลัง deploy; ห้ามใช้ผลจำลองแทนผลระบบจริง",
        "",
    ]
    for index in range(1, len(sections), 3):
        question_id = int(sections[index])
        segment = sections[index + 2]
        sql_lines = [
            line for line in segment.splitlines()
            if not line.lstrip().startswith("--") and line.strip()
        ]
        sql = "\n".join(sql_lines).strip()
        if not sql:
            raise ValueError(f"No SQL statement found for Q{question_id}")
        business_question, interpretation = QUESTIONS[question_id]
        output.extend([
            f"## Q{question_id}: {GROUPS[question_id]}",
            "",
            f"**คำถามทางธุรกิจ:** {business_question}",
            "",
            "**SQL:**",
            "",
            "```sql",
            sql,
            "```",
            "",
            "**ภาพผลลัพธ์จาก Supabase:** `[แทรก Screenshot ของผล Query นี้]`",
            "",
            f"**การแปลความหมาย:** {interpretation}",
            "",
            "**ผลลัพธ์จริง:** `[บันทึกค่าที่เห็นจาก Supabase หลังรันคำสั่ง]`",
            "",
        ])
    OUTPUT_PATH.write_text("\n".join(output), encoding="utf-8")
    print(f"Created {OUTPUT_PATH} with 16 query sections")


if __name__ == "__main__":
    main()
