import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { PUBLIC_SUPABASE_CONFIG } from "./config.js";

const CONFIG_KEY = "airline-meals-supabase-config";
const state = {
  supabase: null,
  user: null,
  isAdmin: false,
  isSuperAdmin: false,
  isCrew: false,
  registerMode: false,
  currentPage: "dashboard",
  editing: null,
  toastTimer: null
};

const viewTitles = {
  v_meal_popularity: "ความนิยมเมนู",
  v_sales_by_dietary_type: "ยอดขายตามประเภทอาหาร",
  v_flight_satisfaction: "ความพึงพอใจรายเที่ยวบิน",
  v_order_status_summary: "สถานะคำสั่งซื้อตามเที่ยวบิน",
  v_supplier_performance: "ผลการดำเนินงานผู้จัดจำหน่าย",
  v_monthly_sales: "ยอดขายรายเดือน",
  v_order_details: "รายละเอียดคำสั่งซื้อ"
};
function chatEmptyMarkup() {
  const prompts = state.isAdmin
    ? [
      ["มีเมนูอาหารอะไรบ้าง ราคาไม่เกิน 300 บาท", "ค้นหาเมนูราคาไม่เกิน 300 บาท"],
      ["สรุปยอดขายแยกตามประเภทอาหาร", "สรุปยอดขายตามประเภทอาหาร"],
      ["เที่ยวบินไหนได้คะแนนความพึงพอใจสูงที่สุด", "เที่ยวบินที่คะแนนสูงสุด"]
    ]
    : [
      ["ช่วยแนะนำเมนูอาหารที่มี พร้อมราคา", "แนะนำเมนูอาหาร"],
      ["มีเที่ยวบินและเมนูที่สั่งได้อะไรบ้าง", "เที่ยวบินที่สั่งอาหารได้"],
      ["ช่วยจัดชุดเมนูอาหารให้หน่อย", "ช่วยจัดชุดเมนู"],
      ["ช่วยฉันสั่งอาหารล่วงหน้า", "ช่วยสั่งอาหาร"],
      ["ฉันมีคำสั่งซื้ออะไรบ้าง", "ตรวจสอบคำสั่งซื้อของฉัน"],
      ["บอกวิธีสั่งอาหารล่วงหน้า", "วิธีสั่งอาหารล่วงหน้า"]
    ];
  return `<div class="chat-empty"><span>✧</span><h3>ให้ช่วยเลือกอาหารไหม?</h3><p>ถามได้จากเมนู เที่ยวบิน และข้อมูลที่คุณมีสิทธิ์เห็น</p><div class="prompt-chips">${prompts.map(([prompt, label]) =>
    `<button data-prompt="${escapeHtml(prompt)}">${escapeHtml(label)}</button>`
  ).join("")}</div></div>`;
}
const fallbackTimeZones = [
  "UTC", "Asia/Bangkok", "Asia/Dubai", "Asia/Hong_Kong", "Asia/Jakarta",
  "Asia/Kolkata", "Asia/Seoul", "Asia/Singapore", "Asia/Tokyo",
  "Australia/Sydney", "Europe/London", "Europe/Paris",
  "America/Los_Angeles", "America/New_York"
];
const timeZoneFormatters = new Map();
let orderMealOptions = [];

const crudSpecs = {
  meals: {
    table: "meal", key: "meal_id", title: "เมนูอาหาร",
    columns: "meal_id,meal_name,description,price,calories,dietary_type,is_active",
    fields: [
      { key: "meal_name", label: "ชื่อเมนู", required: true, wide: true },
      { key: "description", label: "รายละเอียด", type: "textarea", wide: true },
      { key: "price", label: "ราคา (บาท)", type: "number", required: true },
      { key: "calories", label: "แคลอรี", type: "number" },
      { key: "dietary_type", label: "ประเภทอาหาร", required: true, default: "Standard" },
      { key: "is_active", label: "เปิดขาย", type: "checkbox", default: true }
    ]
  },
  flights: {
    table: "flight", key: "flight_id", title: "เที่ยวบิน",
    columns: "flight_id,flight_number,departure_time,origin,destination,flight_type",
    fields: [
      { key: "flight_number", label: "หมายเลขเที่ยวบิน", required: true },
      { key: "departure_time", label: "เวลาออกเดินทาง", type: "datetime-local", required: true },
      { key: "origin", label: "ต้นทาง", required: true },
      { key: "destination", label: "ปลายทาง", required: true },
      { key: "flight_type", label: "ประเภทเที่ยวบิน", default: "ในประเทศ" }
    ]
  },
  suppliers: {
    table: "supplier", key: "supplier_id", title: "ผู้จัดจำหน่าย",
    columns: "supplier_id,supplier_name,contact_phone,email",
    fields: [
      { key: "supplier_name", label: "ชื่อผู้จัดจำหน่าย", required: true, wide: true },
      { key: "contact_phone", label: "เบอร์โทรศัพท์" },
      { key: "email", label: "อีเมล", type: "email" }
    ]
  }
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function showToast(message, isError = false) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.toggle("error", isError);
  toast.classList.add("visible");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.remove("visible"), 4500);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function reportError(context, error) {
  console.error(context, error);
  showToast(`${context}: ${error?.message || "เกิดข้อผิดพลาด โปรดลองอีกครั้ง"}`, true);
}

function readConfig() {
  try {
    return JSON.parse(localStorage.getItem(CONFIG_KEY) || "null");
  } catch (error) {
    console.error("Invalid saved Supabase config", error);
    return null;
  }
}

function setScreen(screen) {
  ["setup-screen", "auth-screen", "app-shell"].forEach((id) => $(`#${id}`).classList.add("hidden"));
  $(`#${screen}`).classList.remove("hidden");
}

function connectSupabase(config) {
  if (!config?.url || !config?.key) {
    setScreen("setup-screen");
    return;
  }
  try {
    const url = new URL(config.url);
    if (url.protocol !== "https:" && url.hostname !== "localhost") {
      throw new Error("Project URL ต้องเป็น HTTPS");
    }
    state.supabase = createClient(config.url.replace(/\/+$/, ""), config.key);
    state.supabase.auth.onAuthStateChange((_event, session) => {
      queueMicrotask(() => handleSession(session));
    });
    state.supabase.auth.getSession().then(({ data, error }) => {
      if (error) reportError("ตรวจสอบ Session ไม่สำเร็จ", error);
      else handleSession(data.session);
    });
  } catch (error) {
    reportError("ตั้งค่า Supabase ไม่สำเร็จ", error);
    setScreen("setup-screen");
  }
}

function canAccessPage(page) {
  if (page === "orders" || page === "chat") return Boolean(state.user);
  if (page === "crew") return state.isAdmin || state.isCrew;
  if (page === "admins") return state.isSuperAdmin;
  return state.isAdmin;
}

function updateRoleNavigation() {
  $$("[data-admin-only]").forEach((element) => {
    element.classList.toggle("hidden", !state.isAdmin);
  });
  $$("[data-super-admin-only]").forEach((element) => {
    element.classList.toggle("hidden", !state.isSuperAdmin);
  });
  $("#crew-nav").classList.toggle("hidden", !state.isCrew && !state.isAdmin);
  $(".nav-caption").textContent = state.isAdmin
    ? "ADMIN WORKSPACE"
    : state.isCrew ? "CABIN SERVICE" : "CUSTOMER AREA";
}

async function handleSession(session) {
  state.user = session?.user ?? null;
  if (!state.user) {
    state.isAdmin = false;
    state.isSuperAdmin = false;
    state.isCrew = false;
    updateRoleNavigation();
    $("#chat-history").innerHTML = chatEmptyMarkup();
    bindPromptChips();
    setScreen("auth-screen");
    updateAuthMode();
    return;
  }
  const sessionUserId = state.user.id;
  state.isAdmin = false;
  state.isSuperAdmin = false;
  state.isCrew = false;
  updateRoleNavigation();
  setScreen("app-shell");
  $("#user-email").textContent = state.user.email || "ผู้ใช้งาน";
  $("#top-user").textContent = state.user.email || "";
  $("#avatar").textContent = (state.user.email || "U").slice(0, 1).toUpperCase();
  try {
    const { data, error } = await state.supabase
      .from("admin").select("admin_id").eq("auth_user_id", state.user.id).maybeSingle();
    if (error) throw error;
    if (state.user?.id !== sessionUserId) return;
    state.isAdmin = Boolean(data);
    const { data: crewData, error: crewError } = await state.supabase
      .from("cabin_crew").select("crew_id").eq("auth_user_id", state.user.id).maybeSingle();
    if (crewError) throw crewError;
    if (state.user?.id !== sessionUserId) return;
    state.isCrew = Boolean(crewData);
    // Missing function (super_admin.sql not run yet) just means "not super admin".
    const { data: superData, error: superError } = await state.supabase.rpc("is_super_admin");
    if (superError) console.warn("is_super_admin unavailable", superError);
    if (state.user?.id !== sessionUserId) return;
    state.isSuperAdmin = !superError && superData === true;
    $("#user-role").textContent = state.isSuperAdmin ? "Super Admin"
      : state.isAdmin ? "Administrator" : state.isCrew ? "Cabin Crew" : "Passenger";
    updateRoleNavigation();
    await loadPage(state.isAdmin ? "dashboard" : "orders");
    if (state.isAdmin) await loadChatHistory();
  } catch (error) {
    if (state.user?.id !== sessionUserId) return;
    state.isAdmin = false;
    state.isSuperAdmin = false;
    state.isCrew = false;
    $("#user-role").textContent = "Passenger";
    updateRoleNavigation();
    if (error?.code === "42703" && /admin\.auth_user_id/i.test(error.message || "")) {
      reportError(
        "ฐานข้อมูลยังไม่ได้อัปเดต",
        new Error("เปิด Supabase SQL Editor แล้วรัน database/supabase_schema.sql ให้ครบ จากนั้นรีเฟรชหน้าเว็บ")
      );
    } else {
      reportError("โหลดข้อมูลผู้ใช้ไม่สำเร็จ", error);
    }
    await loadPage("orders");
  }
}

function updateAuthMode() {
  $("#auth-title").textContent = state.registerMode ? "สร้างบัญชี" : "เข้าสู่ระบบ";
  $("#auth-submit").textContent = state.registerMode ? "สมัครสมาชิก" : "เข้าสู่ระบบ";
  $("#auth-toggle").textContent = state.registerMode
    ? "มีบัญชีแล้ว? เข้าสู่ระบบ" : "ยังไม่มีบัญชี? สมัครสมาชิก";
  $("#name-field").classList.toggle("hidden", !state.registerMode);
}

function formatValue(value) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "ใช่" : "ไม่";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function getTimeZoneFormatter(timeZone) {
  if (!timeZoneFormatters.has(timeZone)) {
    timeZoneFormatters.set(timeZone, new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23"
    }));
  }
  return timeZoneFormatters.get(timeZone);
}

function getZonedParts(date, timeZone) {
  const parts = getTimeZoneFormatter(timeZone).formatToParts(date);
  return Object.fromEntries(parts
    .filter((part) => part.type !== "literal")
    .map((part) => [part.type, Number(part.value)]));
}

function localDateTimeToIso(value, timeZone) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) throw new Error("กรุณาระบุวันและเวลารับอาหารให้ถูกต้อง");
  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const desired = {
    year: Number(yearText),
    month: Number(monthText),
    day: Number(dayText),
    hour: Number(hourText),
    minute: Number(minuteText),
    second: 0
  };
  const desiredUtc = Date.UTC(
    desired.year, desired.month - 1, desired.day,
    desired.hour, desired.minute, desired.second
  );
  const normalized = new Date(desiredUtc);
  if (
    normalized.getUTCFullYear() !== desired.year
    || normalized.getUTCMonth() + 1 !== desired.month
    || normalized.getUTCDate() !== desired.day
    || normalized.getUTCHours() !== desired.hour
    || normalized.getUTCMinutes() !== desired.minute
  ) {
    throw new Error("วันและเวลาที่เลือกไม่ถูกต้อง");
  }

  const offsets = new Set();
  for (let hours = -36; hours <= 36; hours += 6) {
    const sample = new Date(desiredUtc + hours * 60 * 60 * 1000);
    const parts = getZonedParts(sample, timeZone);
    const localAsUtc = Date.UTC(
      parts.year, parts.month - 1, parts.day,
      parts.hour, parts.minute, parts.second
    );
    offsets.add(localAsUtc - sample.getTime());
  }
  const matches = [...offsets]
    .map((offset) => new Date(desiredUtc - offset))
    .filter((candidate) => {
      const parts = getZonedParts(candidate, timeZone);
      return Object.keys(desired).every((key) => parts[key] === desired[key]);
    })
    .sort((left, right) => left - right);
  if (!matches.length) {
    throw new Error("เวลานี้ไม่มีอยู่ใน timezone ที่เลือกเนื่องจากการเปลี่ยนเวลาออมแสง กรุณาเลือกเวลาอื่น");
  }
  if (matches.length > 1) {
    throw new Error("เวลานี้เกิดขึ้นซ้ำใน timezone ที่เลือกเนื่องจากการเปลี่ยนเวลาออมแสง กรุณาเลือกเวลาอื่น");
  }
  return matches[0].toISOString();
}

function formatServiceTime(value, timeZone) {
  if (!value) return "—";
  const zone = timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  return `${new Intl.DateTimeFormat("th-TH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: zone
  }).format(new Date(value))} (${zone})`;
}

function initializeServiceTimeOptions() {
  const select = $("#service-timezone");
  const currentZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  let timeZones = typeof Intl.supportedValuesOf === "function"
    ? Intl.supportedValuesOf("timeZone")
    : fallbackTimeZones;
  if (currentZone && !timeZones.includes(currentZone)) {
    timeZones = [currentZone, ...timeZones];
  }
  select.innerHTML = timeZones.map((timeZone) =>
    `<option value="${escapeHtml(timeZone)}">${escapeHtml(timeZone)}</option>`
  ).join("");
  select.value = currentZone && timeZones.includes(currentZone) ? currentZone : "UTC";
}

function renderTable(container, rows, columns) {
  if (!rows?.length) {
    container.innerHTML = '<div class="empty-state">ยังไม่มีข้อมูลที่แสดงได้</div>';
    return;
  }
  const keys = columns || Object.keys(rows[0]);
  const header = keys.map((key) => `<th>${escapeHtml(key.replaceAll("_", " "))}</th>`).join("");
  const body = rows.map((row) => `<tr>${keys.map((key) =>
    `<td>${escapeHtml(key === "service_time"
      ? formatServiceTime(row[key], row.service_timezone)
      : formatValue(row[key]))}</td>`).join("")}</tr>`).join("");
  container.innerHTML = `<table><thead><tr>${header}</tr></thead><tbody>${body}</tbody></table>`;
}

async function selectRows(table, columns, options = {}) {
  let query = state.supabase.from(table).select(columns || "*");
  if (options.order) query = query.order(options.order, {
    ascending: options.ascending ?? false,
    nullsFirst: options.nullsFirst
  });
  if (options.limit) query = query.limit(options.limit);
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

function formatMoney(value) {
  return new Intl.NumberFormat("th-TH", { maximumFractionDigits: 2 }).format(Number(value || 0));
}

async function loadDashboard() {
  try {
    const [orders, meals, sales, popular, satisfaction, recent] = await Promise.all([
      state.supabase.from("meal_order").select("order_id", { count: "exact", head: true }),
      state.supabase.from("meal").select("meal_id", { count: "exact", head: true }).eq("is_active", true),
      selectRows("v_sales_by_dietary_type", "revenue,meals_sold"),
      selectRows("v_meal_popularity", "meal_name,quantity_sold,average_taste_score", { order: "quantity_sold", limit: 6 }),
      selectRows("v_flight_satisfaction", "flight_number,average_satisfaction,response_count", {
        order: "average_satisfaction", ascending: false, nullsFirst: false, limit: 5
      }),
      selectRows("v_order_details", "order_id,passenger_name,flight_number,meal_name,order_status,line_total", { order: "order_date", limit: 8 })
    ]);
    [orders, meals].forEach((result) => { if (result.error) throw result.error; });
    const revenue = sales.reduce((sum, row) => sum + Number(row.revenue || 0), 0);
    const sold = sales.reduce((sum, row) => sum + Number(row.meals_sold || 0), 0);
    const metrics = [
      ["คำสั่งอาหาร", orders.count ?? 0, "ที่คุณมีสิทธิ์เข้าถึง", "▤"],
      ["เมนูที่เปิดขาย", meals.count ?? 0, "เมนูที่พร้อมสั่ง", "◇"],
      ["มูลค่าการขาย", `฿${formatMoney(revenue)}`, "ยอดจากข้อมูลที่เข้าถึงได้", "฿"],
      ["อาหารที่ขาย", formatMoney(sold), "จำนวนหน่วยในรายงาน", "✦"]
    ];
    $("#metric-grid").innerHTML = metrics.map(([label, value, note, icon]) =>
      `<div class="metric-card"><div class="metric-top">${label}<span class="metric-icon">${icon}</span></div><div class="metric-value">${escapeHtml(value)}</div><div class="metric-note">${note}</div></div>`
    ).join("");
    renderTable($("#popular-table"), popular);
    $("#satisfaction-list").innerHTML = satisfaction.length
      ? satisfaction.map((row) => {
        const score = Number(row.average_satisfaction || 0);
        return `<div class="score-item"><strong>${escapeHtml(row.flight_number)}</strong><span>${score ? score.toFixed(2) : "—"} / 5</span><div class="score-track"><i style="width:${Math.min(score * 20, 100)}%"></i></div></div>`;
      }).join("")
      : '<div class="empty-state">ยังไม่มีผลประเมิน</div>';
    renderTable($("#recent-orders"), recent);
  } catch (error) {
    reportError("โหลด Dashboard ไม่สำเร็จ (ตรวจสอบ Views และสิทธิ์ RLS)", error);
  }
}

async function loadCrudPage(page) {
  const spec = crudSpecs[page];
  const target = $(`#${page}-table`);
  try {
    const rows = await selectRows(spec.table, spec.columns, { order: spec.key, limit: 100 });
    const columns = spec.columns.split(",");
    const table = document.createElement("div");
    table.className = "table-wrap";
    renderTable(table, rows, columns);
    if (rows.length) {
      const current = table.querySelector("table");
      current.querySelector("thead tr").insertAdjacentHTML("beforeend", "<th>จัดการ</th>");
      current.querySelectorAll("tbody tr").forEach((tr, index) => {
        const actions = document.createElement("td");
        actions.innerHTML = `<button class="secondary row-edit" type="button">แก้ไข</button> <button class="secondary row-delete" type="button">ลบ</button>`;
        actions.querySelector(".row-edit").addEventListener("click", () => openRecordDialog(page, rows[index]));
        actions.querySelector(".row-delete").addEventListener("click", () => deleteRecord(page, rows[index][spec.key]));
        tr.append(actions);
      });
    }
    target.replaceWith(table);
    table.id = `${page}-table`;
  } catch (error) {
    reportError(`โหลด${spec.title}ไม่สำเร็จ`, error);
  }
}

function openRecordDialog(page, row = null) {
  if (!state.isAdmin) {
    showToast("การเพิ่ม แก้ไข หรือลบข้อมูลสงวนไว้สำหรับบัญชี Admin", true);
    return;
  }
  const spec = crudSpecs[page];
  state.editing = { page, id: row?.[spec.key] ?? null };
  $("#record-title").textContent = `${row ? "แก้ไข" : "เพิ่ม"}${spec.title}`;
  $("#record-fields").innerHTML = spec.fields.map((field) => {
    const value = row?.[field.key] ?? field.default ?? "";
    const cls = field.wide ? "span-2" : "";
    if (field.type === "checkbox") {
      return `<label class="${cls}"><span>${escapeHtml(field.label)}</span><input name="${field.key}" type="checkbox" ${value ? "checked" : ""}></label>`;
    }
    if (field.type === "textarea") {
      return `<label class="${cls}">${escapeHtml(field.label)}<textarea name="${field.key}" rows="3">${escapeHtml(value)}</textarea></label>`;
    }
    const type = field.type || "text";
    const preparedValue = type === "datetime-local" && value
      ? new Date(value).toISOString().slice(0, 16) : value;
    return `<label class="${cls}">${escapeHtml(field.label)}<input name="${field.key}" type="${type}" value="${escapeHtml(preparedValue)}" ${field.required ? "required" : ""} ${type === "number" ? 'min="0" step="any"' : ""}></label>`;
  }).join("");
  $("#record-dialog").showModal();
}

function readRecordForm(spec) {
  const values = {};
  for (const field of spec.fields) {
    const input = $(`#record-fields [name="${field.key}"]`);
    if (field.type === "checkbox") {
      values[field.key] = input.checked;
    } else if (field.type === "number") {
      values[field.key] = input.value === "" ? null : Number(input.value);
    } else {
      values[field.key] = input.value.trim() || null;
    }
  }
  return values;
}

async function saveRecord(event) {
  if (event.submitter?.value === "cancel") return;
  event.preventDefault();
  const { page, id } = state.editing || {};
  const spec = crudSpecs[page];
  if (!spec) return;
  const payload = readRecordForm(spec);
  if (payload.departure_time) payload.departure_time = new Date(payload.departure_time).toISOString();
  try {
    const query = id
      ? state.supabase.from(spec.table).update(payload).eq(spec.key, id)
      : state.supabase.from(spec.table).insert(payload);
    const { error } = await query;
    if (error) throw error;
    $("#record-dialog").close();
    showToast("บันทึกข้อมูลแล้ว");
    await loadCrudPage(page);
    await loadDashboard();
  } catch (error) {
    reportError("บันทึกไม่สำเร็จ (ตรวจสอบสิทธิ์ Admin และ RLS)", error);
  }
}

async function deleteRecord(page, id) {
  if (!state.isAdmin) {
    showToast("การลบข้อมูลสงวนไว้สำหรับบัญชี Admin", true);
    return;
  }
  if (!window.confirm("ยืนยันลบข้อมูลรายการนี้? ข้อมูลที่เชื่อมโยงอาจถูกลบตาม Foreign Key")) return;
  const spec = crudSpecs[page];
  try {
    const { error } = await state.supabase.from(spec.table).delete().eq(spec.key, id);
    if (error) throw error;
    showToast("ลบข้อมูลแล้ว");
    await loadCrudPage(page);
    await loadDashboard();
  } catch (error) {
    reportError("ลบข้อมูลไม่สำเร็จ", error);
  }
}

async function loadOrderFormOptions() {
  try {
    const flights = await selectRows("flight", "flight_id,flight_number,origin,destination,departure_time", { order: "departure_time", ascending: true });
    $("#order-flight").innerHTML = flights.map((row) =>
      `<option value="${row.flight_id}">${escapeHtml(row.flight_number)} · ${escapeHtml(row.origin)} → ${escapeHtml(row.destination)}</option>`
    ).join("");
    await loadOrderMealOptions();
    if (!flights.length) {
      showToast("ไม่พบเที่ยวบินหรือเมนูอาหาร กรุณาเพิ่มข้อมูลก่อน", true);
    }
  } catch (error) {
    reportError("โหลดตัวเลือกคำสั่งซื้อไม่สำเร็จ", error);
  }
}

async function loadOrderMealOptions() {
  try {
    const { data, error } = await state.supabase.from("meal")
      .select("meal_id,meal_name,price,dietary_type")
      .eq("is_active", true)
      .order("meal_name", { ascending: true });
    if (error) throw error;
    orderMealOptions = data || [];
    const container = $("#order-items");
    container.innerHTML = "";
    if (!orderMealOptions.length) {
      showToast("ไม่พบเมนูที่เปิดขาย", true);
      updateOrderMenuSummary();
      return;
    }
    addOrderMenuRow();
  } catch (error) {
    reportError("โหลดเมนูที่เปิดขายไม่สำเร็จ", error);
  }
}

function addOrderMenuRow() {
  if (!orderMealOptions.length) return;
  const container = $("#order-items");
  if (container.children.length >= orderMealOptions.length || container.children.length >= 30) return;
  const row = document.createElement("div");
  row.className = "order-menu-row";
  const select = document.createElement("select");
  select.required = true;
  select.setAttribute("aria-label", "เมนูอาหาร");
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "เลือกเมนูอาหาร";
  select.append(placeholder);
  orderMealOptions.forEach((meal) => {
    const option = document.createElement("option");
    option.value = meal.meal_id;
    option.dataset.price = meal.price;
    option.textContent = `${meal.meal_name} · ฿${formatMoney(meal.price)}`;
    select.append(option);
  });
  const quantity = document.createElement("input");
  quantity.type = "number";
  quantity.min = "1";
  quantity.max = "10";
  quantity.value = "1";
  quantity.required = true;
  quantity.setAttribute("aria-label", "จำนวนเมนู");
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "secondary order-menu-remove";
  remove.textContent = "ลบ";
  remove.addEventListener("click", () => {
    row.remove();
    updateOrderMenuSummary();
  });
  select.addEventListener("change", updateOrderMenuSummary);
  quantity.addEventListener("input", updateOrderMenuSummary);
  row.append(select, quantity, remove);
  container.append(row);
  updateOrderMenuSummary();
}

function updateOrderMenuSummary() {
  const rows = [...$("#order-items").querySelectorAll(".order-menu-row")];
  const selectedIds = rows.map((row) => row.querySelector("select").value).filter(Boolean);
  rows.forEach((row) => {
    const select = row.querySelector("select");
    [...select.options].forEach((option) => {
      option.disabled = Boolean(option.value && option.value !== select.value && selectedIds.includes(option.value));
    });
    row.querySelector(".order-menu-remove").disabled = rows.length <= 1;
  });
  const total = rows.reduce((sum, row) => {
    const select = row.querySelector("select");
    const option = select.selectedOptions[0];
    const quantity = Number(row.querySelector("input").value);
    return option?.value && Number.isInteger(quantity) && quantity > 0
      ? sum + Number(option.dataset.price) * quantity
      : sum;
  }, 0);
  $("#order-total").textContent = `ยอดรวม ฿${formatMoney(total)}`;
  $("#add-order-item").disabled = !orderMealOptions.length
    || rows.length >= orderMealOptions.length
    || rows.length >= 30;
}

async function createOrder(event) {
  event.preventDefault();
  const flightId = Number($("#order-flight").value);
  const seat = $("#order-seat").value.trim();
  const menuRows = [...$("#order-items").querySelectorAll(".order-menu-row")];
  const items = menuRows.map((row) => ({
    meal_id: Number(row.querySelector("select").value),
    quantity: Number(row.querySelector("input").value)
  }));
  const selectedMealIds = items.map((item) => item.meal_id);
  const serviceTimeZone = $("#service-timezone").value;
  if (
    !flightId || !seat || !items.length || items.length > 30
    || items.some((item) => !item.meal_id || item.quantity < 1 || item.quantity > 10)
    || new Set(selectedMealIds).size !== selectedMealIds.length
  ) {
    showToast("กรุณาเลือกเที่ยวบิน เมนูไม่ซ้ำ ที่นั่ง และจำนวน 1–10 ต่อเมนูให้ถูกต้อง", true);
    return;
  }
  try {
    const serviceTime = localDateTimeToIso($("#service-time").value, serviceTimeZone);
    if (new Date(serviceTime) <= new Date()) {
      throw new Error("เวลารับอาหารต้องเป็นเวลาในอนาคต");
    }
    const { data, error } = await state.supabase.rpc("create_order_with_items_scheduled", {
      p_flight_id: flightId,
      p_items: items,
      p_seat_number: seat,
      p_service_time: serviceTime,
      p_service_timezone: serviceTimeZone
    });
    if (error) throw error;
    $("#order-form").reset();
    initializeServiceTimeOptions();
    showToast(`สร้างคำสั่งซื้อ #${data} แล้ว`);
    await loadOrderMealOptions();
    await loadOrders();
    if (state.isAdmin) await loadDashboard();
  } catch (error) {
    reportError("สร้างคำสั่งซื้อไม่สำเร็จ (ตรวจสอบสิทธิ์ เที่ยวบิน และเมนูที่เปิดขาย)", error);
  }
}

async function loadOrders() {
  try {
    renderTable($("#orders-table"), await selectRows(
      "v_order_details",
      "order_id,order_date,service_time,service_timezone,flight_number,seat_number,meal_name,quantity,line_total,order_status,payment_status",
      { order: "order_date", limit: 100 }
    ));
  } catch (error) {
    reportError("โหลดคำสั่งซื้อไม่สำเร็จ", error);
  }
}

async function loadCrewOrders() {
  try {
    const rows = await selectRows("v_crew_orders",
      "order_id,flight_number,service_time,service_timezone,seat_number,passenger_name,dietary_restriction,meal_name,quantity,custom_notes,order_status",
      { order: "order_date", limit: 200 });
    const target = $("#crew-orders-table");
    renderTable(target, rows, [
      "order_id", "flight_number", "seat_number", "passenger_name", "dietary_restriction",
      "service_time", "service_timezone", "meal_name", "quantity", "custom_notes", "order_status"
    ]);
    const table = target.querySelector("table");
    if (!table) return;
    table.querySelector("thead tr").insertAdjacentHTML("beforeend", "<th>อัปเดตสถานะ</th>");
    table.querySelectorAll("tbody tr").forEach((rowElement, index) => {
      const actions = document.createElement("td");
      const row = rows[index];
      actions.innerHTML = `<button class="secondary crew-status" type="button" data-status="Preparing">กำลังเตรียม</button> <button class="secondary crew-status" type="button" data-status="Served">เสิร์ฟแล้ว</button>`;
      actions.querySelectorAll("button").forEach((button) => {
        button.disabled = row.order_status === button.dataset.status;
        button.addEventListener("click", () => updateCrewOrderStatus(row.order_id, button.dataset.status));
      });
      rowElement.append(actions);
    });
  } catch (error) {
    reportError("โหลดรายการ Cabin Service ไม่สำเร็จ", error);
  }
}

async function updateCrewOrderStatus(orderId, status) {
  try {
    const { error } = await state.supabase.rpc("set_order_status", {
      p_order_id: orderId,
      p_status: status
    });
    if (error) throw error;
    showToast(`อัปเดตคำสั่ง #${orderId} เป็น ${status} แล้ว`);
    await loadCrewOrders();
  } catch (error) {
    reportError("อัปเดตสถานะไม่สำเร็จ", error);
  }
}

async function loadSelectedView() {
  const view = $("#view-picker").value;
  try {
    const rows = await selectRows(view, "*", { limit: 200 });
    renderTable($("#view-table"), rows);
  } catch (error) {
    reportError(`อ่าน View ${viewTitles[view] || view} ไม่สำเร็จ`, error);
  }
}

async function loadPage(page) {
  if (!canAccessPage(page)) {
    showToast("บัญชีนี้ไม่มีสิทธิ์เข้าถึงหน้านี้", true);
    page = state.isAdmin ? "dashboard" : "orders";
  }
  state.currentPage = page;
  $$(".page").forEach((section) => section.classList.toggle("active", section.id === `page-${page}`));
  $$("#main-nav [data-page]").forEach((button) => button.classList.toggle("active", button.dataset.page === page));
  const navLabel = $(`#main-nav [data-page="${page}"]`)?.textContent?.trim() || "ภาพรวม";
  $("#page-title").textContent = navLabel;
  if (!state.supabase || !state.user) return;
  if (page === "dashboard") await loadDashboard();
  if (crudSpecs[page]) await loadCrudPage(page);
  if (page === "orders") {
    await loadOrderFormOptions();
    await loadOrders();
  }
  if (page === "crew") await loadCrewOrders();
  if (page === "views") await loadSelectedView();
  if (page === "chat") await loadChatHistory();
  if (page === "admins") await loadAdminUsers();
}

function formatSignIn(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" });
}

async function loadAdminUsers() {
  if (!state.isSuperAdmin) return;
  const target = $("#admin-users-table");
  const search = $("#admin-search").value.trim();
  try {
    const { data, error } = await state.supabase.rpc("admin_list_users", { p_search: search || null });
    if (error) throw error;
    const rows = data || [];
    const adminCount = rows.filter((row) => row.is_admin).length;
    $("#admin-count").textContent = search ? `พบ ${rows.length} บัญชี` : `${rows.length} บัญชีที่เคยเข้าสู่ระบบ · Admin ${adminCount} คน`;
    if (!rows.length) {
      target.innerHTML = '<div class="empty-state">ไม่พบอีเมลที่ตรงกัน (แสดงเฉพาะบัญชีที่เคยเข้าสู่ระบบแล้ว)</div>';
      return;
    }
    target.innerHTML = `<table><thead><tr><th>อีเมล</th><th>ชื่อ</th><th>เข้าสู่ระบบล่าสุด</th><th>สิทธิ์</th><th></th></tr></thead><tbody>${rows.map((row) => {
      const role = row.is_super_admin
        ? '<span class="role-badge super">Super Admin</span>'
        : row.is_admin ? '<span class="role-badge admin">Admin</span>' : '<span class="role-badge">ผู้ใช้ทั่วไป</span>';
      let action = "";
      if (row.is_super_admin) action = '<span class="muted small">เจ้าของระบบ</span>';
      else if (row.is_admin) action = `<button class="secondary admin-action" data-action="revoke" data-user="${escapeHtml(row.auth_user_id)}" data-email="${escapeHtml(row.email)}">ถอดสิทธิ์ Admin</button>`;
      else action = `<button class="primary admin-action" data-action="grant" data-user="${escapeHtml(row.auth_user_id)}" data-email="${escapeHtml(row.email)}">＋ เพิ่มเป็น Admin</button>`;
      return `<tr><td>${escapeHtml(row.email)}</td><td>${escapeHtml(row.display_name)}</td><td>${escapeHtml(formatSignIn(row.last_sign_in_at))}</td><td>${role}</td><td class="cell-action">${action}</td></tr>`;
    }).join("")}</tbody></table>`;
  } catch (error) {
    target.innerHTML = "";
    reportError("โหลดรายชื่อผู้ใช้ไม่สำเร็จ", error);
  }
}

async function changeAdminRole(button) {
  const { action, user, email } = button.dataset;
  const question = action === "grant"
    ? `ให้สิทธิ์ Admin แก่ ${email}? บัญชีนี้จะจัดการเมนู เที่ยวบิน และผู้จัดจำหน่ายได้`
    : `ถอดสิทธิ์ Admin ของ ${email}?`;
  if (!window.confirm(question)) return;
  button.disabled = true;
  try {
    const { error } = await state.supabase.rpc(action === "grant" ? "admin_grant" : "admin_revoke", { p_user_id: user });
    if (error) throw error;
    showToast(action === "grant" ? `เพิ่ม ${email} เป็น Admin แล้ว` : `ถอดสิทธิ์ Admin ของ ${email} แล้ว`);
    await loadAdminUsers();
  } catch (error) {
    button.disabled = false;
    reportError(action === "grant" ? "เพิ่ม Admin ไม่สำเร็จ" : "ถอดสิทธิ์ไม่สำเร็จ", error);
  }
}

function renderEvidence(evidence) {
  if (!evidence?.length) return "";
  return evidence.map((item) => {
    const rows = Array.isArray(item.rows) ? item.rows : [];
    const columns = rows[0] ? Object.keys(rows[0]) : [];
    let table = '<div class="empty-state">ไม่พบแถวข้อมูล</div>';
    if (rows.length) {
      table = `<div class="table-wrap"><table><thead><tr>${columns.map((key) => `<th>${escapeHtml(key)}</th>`).join("")}</tr></thead><tbody>${rows.slice(0, 20).map((row) =>
        `<tr>${columns.map((key) => `<td>${escapeHtml(formatValue(row[key]))}</td>`).join("")}</tr>`
      ).join("")}</tbody></table></div>`;
    }
    return `<details class="evidence"><summary>หลักฐาน: ${escapeHtml(item.tool || item.view || "database tool")} · ${rows.length} แถว</summary><code>${escapeHtml(item.sql || item.description || "")}\nParameters: ${escapeHtml(JSON.stringify(item.arguments || {}))}</code>${table}</details>`;
  }).join("");
}

async function getFunctionErrorMessage(error) {
  const response = error?.context;
  if (!(response instanceof Response)) return error?.message || "ตรวจสอบ Edge Function และการเชื่อมต่อ";
  try {
    const body = await response.clone().text();
    if (body) {
      try {
        const payload = JSON.parse(body);
        if (typeof payload.error === "string") return payload.error;
      } catch {
        return body;
      }
    }
  } catch (readError) {
    console.error("Could not read Edge Function error response", readError);
  }
  return `${error.message || "Edge Function request failed"} (HTTP ${response.status})`;
}

function appendMessage(role, text, evidence = []) {
  const history = $("#chat-history");
  history.querySelector(".chat-empty")?.remove();
  const message = document.createElement("div");
  message.className = `message ${role}`;
  message.innerHTML = `<div class="message-bubble">${escapeHtml(text)}</div>${role === "assistant" ? renderEvidence(evidence) : ""}<div class="message-time">${role === "user" ? "คุณ" : "AI"} · ${new Date().toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })}</div>`;
  history.append(message);
  history.scrollTop = history.scrollHeight;
}

function renderPendingChatOrder(order) {
  const card = document.createElement("div");
  card.className = "chat-order-review";
  const itemRows = order.items.map((item) =>
    `<p><strong>${escapeHtml(item.meal_name)}</strong> × ${escapeHtml(item.quantity)} · ฿${escapeHtml(formatMoney(item.line_total))}</p>`
  ).join("");
  const serviceTime = new Intl.DateTimeFormat("th-TH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: order.service_timezone
  }).format(new Date(order.service_time));
  card.innerHTML = `
    <h4>ตรวจสอบคำสั่งซื้อก่อนยืนยัน</h4>
    <p><strong>เที่ยวบิน:</strong> ${escapeHtml(order.flight_number)} · ${escapeHtml(order.origin)} → ${escapeHtml(order.destination)}</p>
    ${itemRows}
    <p><strong>ที่นั่ง:</strong> ${escapeHtml(order.seat_number)}</p>
    <p><strong>เวลารับอาหาร:</strong> ${escapeHtml(serviceTime)} (${escapeHtml(order.service_timezone)})</p>
    <p><strong>ยอดรวม:</strong> ฿${escapeHtml(formatMoney(order.total_amount))}</p>
    <div class="form-actions">
      <button class="primary" type="button" data-confirm-chat-order>ยืนยันและสั่งซื้อ</button>
      <button class="secondary" type="button" data-cancel-chat-order>ยกเลิก</button>
    </div>
    <small>ระบบจะสร้างคำสั่งซื้อเมื่อกดยืนยันเท่านั้น</small>
  `;
  const confirmButton = card.querySelector("[data-confirm-chat-order]");
  confirmButton.addEventListener("click", () => confirmChatOrder(order, confirmButton));
  card.querySelector("[data-cancel-chat-order]").addEventListener("click", () => card.remove());
  return card;
}

async function confirmChatOrder(order, button) {
  button.disabled = true;
  button.textContent = "กำลังยืนยัน…";
  const card = button.closest(".chat-order-review");
  card.querySelector("[data-cancel-chat-order]")?.setAttribute("disabled", "true");
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 55000);
  try {
    const { data, error } = await state.supabase.functions.invoke("airline-chat", {
      body: { confirm_order: order },
      signal: controller.signal
    });
    if (error) throw error;
    card.remove();
    appendMessage("assistant", data.answer);
    await loadOrders();
    if (state.isAdmin) await loadDashboard();
    const { error: logError } = await state.supabase.from("chat_logs").insert({
      user_id: state.user.id,
      user_message: `ยืนยันคำสั่งซื้อเที่ยวบิน ${order.flight_number} (${order.items.map((item) => `${item.meal_name} x${item.quantity}`).join(", ")})`,
      assistant_message: data.answer,
      evidence: []
    });
    if (logError) reportError("บันทึกประวัติการยืนยันคำสั่งซื้อไม่สำเร็จ", logError);
  } catch (error) {
    button.textContent = "ส่งคำขอแล้ว";
    const note = document.createElement("p");
    note.className = "chat-order-warning";
    const reason = controller.signal.aborted
      ? "หมดเวลารอคำตอบ"
      : error.message || "การเชื่อมต่อล้มเหลว";
    note.textContent = `ยังยืนยันผลไม่ได้ กรุณาตรวจหน้า “คำสั่งซื้อของฉัน” ก่อนลองสั่งซ้ำ เพื่อป้องกันรายการซ้ำ (${reason})`;
    card.append(note);
    reportError("ยืนยันคำสั่งซื้อจาก Chat ไม่สำเร็จ", error);
  } finally {
    clearTimeout(timeoutId);
  }
}

async function loadChatHistory() {
  if (!state.user || !$("#chat-history")) return;
  const history = $("#chat-history");
  history.innerHTML = chatEmptyMarkup();
  bindPromptChips();
  try {
    const rows = await selectRows("chat_logs", "user_message,assistant_message,evidence,created_at", { order: "created_at", ascending: true, limit: 30 });
    if (!rows.length) return;
    history.innerHTML = "";
    rows.forEach((row) => {
      const question = document.createElement("div");
      question.className = "message user";
      question.innerHTML = `<div class="message-bubble">${escapeHtml(row.user_message)}</div><div class="message-time">คุณ</div>`;
      history.append(question);
      const answer = document.createElement("div");
      answer.className = "message assistant";
      answer.innerHTML = `<div class="message-bubble">${escapeHtml(row.assistant_message)}</div>${renderEvidence(row.evidence)}<div class="message-time">AI</div>`;
      history.append(answer);
    });
    history.scrollTop = history.scrollHeight;
  } catch (error) {
    reportError("โหลดประวัติ Chat ไม่สำเร็จ", error);
  }
}

function bindPromptChips() {
  $$("#chat-history [data-prompt]").forEach((button) => button.addEventListener("click", () => {
    $("#chat-message").value = button.dataset.prompt;
    $("#chat-message").focus();
  }));
}

async function sendChat(event) {
  event.preventDefault();
  const input = $("#chat-message");
  const message = input.value.trim();
  if (!message) return;
  const history = [...$("#chat-history").querySelectorAll(".message.user, .message.assistant")]
    .map((element) => ({
      role: element.classList.contains("user") ? "user" : "assistant",
      content: element.querySelector(".message-bubble")?.textContent?.trim() || ""
    }))
    .filter((item) => item.content)
    .slice(-8);
  input.value = "";
  appendMessage("user", message);
  const pending = document.createElement("div");
  pending.className = "message assistant";
  pending.innerHTML = '<div class="message-bubble">กำลังค้นข้อมูลในฐานข้อมูล…</div>';
  $("#chat-history").append(pending);
  $("#chat-history").scrollTop = $("#chat-history").scrollHeight;
  const submitButton = $("#chat-form button");
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 110000);
  submitButton.disabled = true;
  try {
    const { data, error } = await state.supabase.functions.invoke("airline-chat", {
      body: { message, history },
      signal: controller.signal
    });
    if (error) throw error;
    pending.remove();
    appendMessage("assistant", data.answer, data.evidence || []);
    if (data.pending_order) {
      $("#chat-history").lastElementChild.append(renderPendingChatOrder(data.pending_order));
      $("#chat-history").scrollTop = $("#chat-history").scrollHeight;
    }
    const { error: logError } = await state.supabase.from("chat_logs").insert({
      user_id: state.user.id,
      user_message: message,
      assistant_message: data.answer,
      evidence: data.evidence || []
    });
    if (logError) reportError("บันทึกประวัติ Chat ไม่สำเร็จ", logError);
  } catch (error) {
    pending.remove();
    const errorMessage = controller.signal.aborted
      ? "ใช้เวลาตอบนานเกินไป กรุณาลองใหม่อีกครั้ง หากยังเกิดซ้ำ ให้ตรวจ Logs ของ Edge Function airline-chat ใน Supabase"
      : await getFunctionErrorMessage(error);
    appendMessage("assistant", `ไม่สามารถตอบคำถามได้: ${errorMessage}`);
    reportError("Chat ทำงานไม่สำเร็จ", error);
  } finally {
    clearTimeout(timeoutId);
    submitButton.disabled = false;
    input.focus();
  }
}

$("#config-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const url = $("#project-url").value.trim();
  const key = $("#anon-key").value.trim();
  if (!url || !key) return;
  localStorage.setItem(CONFIG_KEY, JSON.stringify({ url, key }));
  connectSupabase({ url, key });
});

$("#settings-button").addEventListener("click", () => {
  const config = readConfig();
  $("#project-url").value = config?.url || "";
  $("#anon-key").value = config?.key || "";
  setScreen("setup-screen");
});

$("#auth-toggle").addEventListener("click", () => {
  state.registerMode = !state.registerMode;
  updateAuthMode();
});

$("#auth-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!state.supabase) return;
  const email = $("#auth-email").value.trim();
  const password = $("#auth-password").value;
  try {
    if (state.registerMode) {
      const { data, error } = await state.supabase.auth.signUp({
        email,
        password,
        options: { data: { name: $("#auth-name").value.trim() } }
      });
      if (error) throw error;
      state.registerMode = false;
      updateAuthMode();
      showToast(data.session ? "สมัครสมาชิกสำเร็จ" : "สมัครสำเร็จ กรุณาตรวจอีเมลเพื่อยืนยันบัญชี");
    } else {
      const { error } = await state.supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    }
  } catch (error) {
    reportError("เข้าสู่ระบบไม่สำเร็จ", error);
  }
});

$("#logout-button").addEventListener("click", async () => {
  const { error } = await state.supabase.auth.signOut();
  if (error) reportError("ออกจากระบบไม่สำเร็จ", error);
});

$("#main-nav").addEventListener("click", (event) => {
  const button = event.target.closest("[data-page]");
  if (button) loadPage(button.dataset.page);
});
$$("[data-go]").forEach((button) => button.addEventListener("click", () => loadPage(button.dataset.go)));
$("#add-meal").addEventListener("click", () => openRecordDialog("meals"));
$("#add-flight").addEventListener("click", () => openRecordDialog("flights"));
$("#add-supplier").addEventListener("click", () => openRecordDialog("suppliers"));
$("#record-form").addEventListener("submit", saveRecord);
$("#order-form").addEventListener("submit", createOrder);
$("#order-flight").addEventListener("change", loadOrderMealOptions);
$("#view-picker").addEventListener("change", loadSelectedView);
$("#chat-form").addEventListener("submit", sendChat);
let adminSearchTimer = null;
$("#admin-search").addEventListener("input", () => {
  clearTimeout(adminSearchTimer);
  adminSearchTimer = setTimeout(loadAdminUsers, 300);
});
$("#admin-users-table").addEventListener("click", (event) => {
  const button = event.target.closest(".admin-action");
  if (button) changeAdminRole(button);
});
initializeServiceTimeOptions();
// A config saved from the settings screen overrides the built-in public one (useful for local testing).
const savedConfig = readConfig();
const activeConfig = savedConfig?.url && savedConfig?.key ? savedConfig : PUBLIC_SUPABASE_CONFIG;
$("#project-url").value = activeConfig.url || "";
$("#anon-key").value = activeConfig.key || "";
connectSupabase(activeConfig);
