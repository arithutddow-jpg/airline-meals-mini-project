import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const tools = [
  {
    type: "function",
    function: {
      name: "search_meals",
      description: "ค้นหาเมนูอาหารตามคำค้นหรือประเภทอาหาร และกรองราคาสูงสุด",
      parameters: {
        type: "object",
        properties: {
          keyword: { type: "string", description: "ชื่อเมนูหรือประเภทอาหาร; ใช้ข้อความว่างเพื่อค้นหาทั้งหมด" },
          max_price: { type: "number", description: "ราคาสูงสุด (บาท) ถ้าไม่ระบุไม่กรองราคา" },
        },
        required: ["keyword"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_flights",
      description: "ค้นหาเที่ยวบิน พร้อมรายการเมนู active ทั้งหมดที่สั่งได้ในทุกเที่ยวบิน ตามหมายเลขเที่ยวบิน ต้นทาง หรือปลายทาง",
      parameters: {
        type: "object",
        properties: {
          keyword: { type: "string", description: "หมายเลขเที่ยวบิน เมืองต้นทาง/ปลายทาง หรือข้อความว่างเพื่อค้นหาทั้งหมด" },
          limit: { type: "integer", minimum: 1, maximum: 30 },
        },
        required: ["keyword"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "orders_lookup",
      description: "ค้นหารายการสั่งอาหารโดยชื่อผู้โดยสาร เที่ยวบิน เมนู หรือสถานะ; ใช้ข้อมูลตามสิทธิ์ของผู้ถาม",
      parameters: {
        type: "object",
        properties: {
          keyword: { type: "string", description: "คำค้น หรือข้อความว่างเพื่อดึงรายการที่ผู้ใช้มีสิทธิ์เห็น" },
          limit: { type: "integer", minimum: 1, maximum: 30 },
        },
        required: ["keyword"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "prepare_order",
      description: "Prepare one order containing multiple active meals for explicit customer confirmation. Call only after the customer has clearly asked to order and supplied all required fields. Every active menu is available on every flight. Never guess values. This does not place the order; the customer must confirm it in the app.",
      parameters: {
        type: "object",
        properties: {
          flight_number: { type: "string", description: "Exact flight number from flight search results" },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                meal_name: { type: "string", description: "Exact active menu name from the available menu list" },
                quantity: { type: "integer", description: "Quantity from 1 to 10 for this menu" },
              },
              required: ["meal_name", "quantity"],
              additionalProperties: false,
            },
            description: "One or more distinct menu items and quantities",
          },
          seat_number: { type: "string", description: "Passenger seat, e.g. 12A" },
          service_datetime: { type: "string", description: "Local pickup date/time in YYYY-MM-DDTHH:mm format" },
          service_timezone: { type: "string", description: "Explicit IANA timezone, e.g. Asia/Bangkok" },
        },
        required: [
          "flight_number",
          "items",
          "seat_number",
          "service_datetime",
          "service_timezone",
        ],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "sales_summary",
      description: "สรุปจำนวนคำสั่งซื้อ จำนวนอาหารที่ขาย และยอดขายแยกตามประเภทอาหาร",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "satisfaction_summary",
      description: "สรุปจำนวนแบบประเมินและคะแนนความพึงพอใจเฉลี่ยแยกตามเที่ยวบิน",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
];

const toolDetails: Record<string, { rpc: string; sql: string }> = {
  search_meals: {
    rpc: "chat_search_meals",
    sql: "SELECT meal_name, dietary_type, price, calories FROM public.meal WHERE is_active AND (keyword match) AND (price <= max_price);",
  },
  search_flights: {
    rpc: "chat_search_flights",
    sql: "SELECT flight_number, origin, destination, departure_time, flight_type, available_meal_count, available_meals FROM public.flight CROSS JOIN active public.meal WHERE matching keyword;",
  },
  orders_lookup: {
    rpc: "chat_orders_lookup",
    sql: "SELECT flight_number, passenger_name, meal_name, order_status, order_date, service_time, service_timezone, quantity, line_total FROM public.v_order_details WHERE keyword match;",
  },
  sales_summary: {
    rpc: "chat_sales_summary",
    sql: "SELECT dietary_type, order_count, meals_sold, revenue FROM public.v_sales_by_dietary_type ORDER BY revenue DESC;",
  },
  satisfaction_summary: {
    rpc: "chat_satisfaction_summary",
    sql: "SELECT flight_number, response_count, average_satisfaction, average_taste_score FROM public.v_flight_satisfaction ORDER BY average_satisfaction DESC;",
  },
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

function toGeminiSchema(schema: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(schema)) {
    if (key === "additionalProperties" || key === "minimum" || key === "maximum") continue;
    if (key === "type" && typeof value === "string") {
      result.type = value.toUpperCase();
    } else if (key === "properties" && value && typeof value === "object" && !Array.isArray(value)) {
      result.properties = Object.fromEntries(
        Object.entries(value).map(([name, property]) => [
          name,
          toGeminiSchema(property as Record<string, unknown>),
        ])
      );
    } else if (key === "items" && value && typeof value === "object" && !Array.isArray(value)) {
      result.items = toGeminiSchema(value as Record<string, unknown>);
    } else {
      result[key] = value;
    }
  }
  return result;
}

function localDateTimeToIso(value: string, timeZone: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) throw new Error("Provide pickup date/time as YYYY-MM-DDTHH:mm.");
  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const desired = {
    year: Number(yearText),
    month: Number(monthText),
    day: Number(dayText),
    hour: Number(hourText),
    minute: Number(minuteText),
  };
  const desiredUtc = Date.UTC(
    desired.year,
    desired.month - 1,
    desired.day,
    desired.hour,
    desired.minute,
  );
  const normalized = new Date(desiredUtc);
  if (
    normalized.getUTCFullYear() !== desired.year
    || normalized.getUTCMonth() + 1 !== desired.month
    || normalized.getUTCDate() !== desired.day
    || normalized.getUTCHours() !== desired.hour
    || normalized.getUTCMinutes() !== desired.minute
  ) {
    throw new Error("Pickup date/time is invalid.");
  }
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const getParts = (date: Date) => Object.fromEntries(
    formatter.formatToParts(date)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)]),
  );
  const offsets = new Set<number>();
  for (let hours = -36; hours <= 36; hours += 6) {
    const sample = new Date(desiredUtc + hours * 60 * 60 * 1000);
    const parts = getParts(sample);
    const localAsUtc = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    );
    offsets.add(localAsUtc - sample.getTime());
  }
  const matches = [...offsets]
    .map((offset) => new Date(desiredUtc - offset))
    .filter((candidate) => {
      const parts = getParts(candidate);
      return Object.keys(desired).every((key) =>
        parts[key] === desired[key as keyof typeof desired]
      );
    })
    .sort((left, right) => left.getTime() - right.getTime());
  if (!matches.length) {
    throw new Error("That local pickup time does not exist in the selected timezone.");
  }
  if (matches.length > 1) {
    throw new Error("That local pickup time is ambiguous in the selected timezone.");
  }
  if (matches[0] <= new Date()) {
    throw new Error("Pickup time must be in the future.");
  }
  return matches[0].toISOString();
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return jsonResponse({ error: "Sign in is required." }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const geminiApiKey = Deno.env.get("GEMINI_API_KEY");
  if (!supabaseUrl || !anonKey || !geminiApiKey) {
    return jsonResponse({ error: "Supabase or Google AI Studio secrets are not configured." }, 500);
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const token = authorization.slice("Bearer ".length);
  const { data: userData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !userData.user) {
    return jsonResponse({ error: "The access token is invalid or expired." }, 401);
  }
  const { data: adminData, error: adminError } = await supabase
    .from("admin")
    .select("admin_id")
    .eq("auth_user_id", userData.user.id)
    .maybeSingle();
  if (adminError) {
    console.error("Could not determine chat permissions", adminError);
    return jsonResponse({ error: "The chat permissions could not be verified." }, 500);
  }
  const isAdmin = Boolean(adminData);

  let payload: { message?: unknown; history?: unknown; confirm_order?: unknown };
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ error: "Request body must be valid JSON." }, 400);
  }

  if (payload.confirm_order !== undefined) {
    if (isAdmin) return jsonResponse({ error: "Only customer accounts can place customer orders." }, 403);
    if (!payload.confirm_order || typeof payload.confirm_order !== "object" || Array.isArray(payload.confirm_order)) {
      return jsonResponse({ error: "The order confirmation is invalid." }, 400);
    }
    const order = payload.confirm_order as Record<string, unknown>;
    const flightId = order.flight_id;
    const seat = typeof order.seat_number === "string" ? order.seat_number.trim() : "";
    const items = Array.isArray(order.items) ? order.items : [];
    const serviceTime = order.service_time;
    const serviceTimezone = order.service_timezone;
    const normalizedItems = items.flatMap((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return [];
      const line = item as Record<string, unknown>;
      return typeof line.meal_id === "number"
          && Number.isSafeInteger(line.meal_id)
          && line.meal_id > 0
          && typeof line.quantity === "number"
          && Number.isInteger(line.quantity)
          && line.quantity >= 1
          && line.quantity <= 10
        ? [{ meal_id: line.meal_id, quantity: line.quantity }]
        : [];
    });
    if (
      typeof flightId !== "number" || !Number.isSafeInteger(flightId) || flightId < 1
      || !seat || seat.length > 10
      || normalizedItems.length !== items.length || items.length < 1 || items.length > 30
      || new Set(normalizedItems.map((item) => item.meal_id)).size !== normalizedItems.length
      || typeof serviceTime !== "string" || !Number.isFinite(Date.parse(serviceTime))
      || typeof serviceTimezone !== "string" || serviceTimezone.length > 100
    ) {
      return jsonResponse({ error: "Some order details are invalid; please prepare the order again." }, 400);
    }
    const { data: orderId, error: orderError } = await supabase.rpc(
      "create_order_with_items_scheduled",
      {
        p_flight_id: flightId,
        p_items: normalizedItems,
        p_seat_number: seat,
        p_service_time: serviceTime,
        p_service_timezone: serviceTimezone,
      },
    );
    if (orderError) {
      console.error("Customer confirmed chat order could not be created", orderError);
      return jsonResponse({ error: `สร้างคำสั่งซื้อไม่สำเร็จ: ${orderError.message}` }, 400);
    }
    return jsonResponse({
      answer: `สร้างคำสั่งซื้อ #${orderId} เรียบร้อยแล้ว กรุณาตรวจสอบสถานะได้ที่หน้า “คำสั่งซื้อของฉัน”`,
      order_id: orderId,
      evidence: [],
    });
  }

  const message = typeof payload.message === "string" ? payload.message.trim() : "";
  if (!message || message.length > 1000) {
    return jsonResponse({ error: "Message must contain 1 to 1000 characters." }, 400);
  }
  const history = Array.isArray(payload.history)
    ? payload.history.slice(-8).flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const entry = item as { role?: unknown; content?: unknown };
      if (
        (entry.role !== "user" && entry.role !== "assistant")
        || typeof entry.content !== "string"
      ) return [];
      const content = entry.content.trim().slice(0, 1000);
      return content ? [{ role: entry.role, content }] : [];
    })
    : [];

  const systemInstruction = [
    "You are the Airline Meal Service customer assistant. Reply in the user's language. Help customers choose menu combinations, search flights, calculate meal totals, check their orders, and place multi-item orders.",
    isAdmin
      ? "The signed-in user is an administrator. You may answer customer questions and administrator questions using the provided tools."
      : "The signed-in user is a customer. Help them choose meals, find flights with available meals, check only orders visible to them, explain how to place a pre-order, and prepare an order for confirmation when they explicitly ask to order.",
    "Every active menu is available on every flight. Use meal and flight results to recommend only active menus and explain their price, meal type, and departure details accurately.",
    "When reporting an order's service_time, use its service_timezone. Do not infer the local timezone for a flight departure if the data does not provide it.",
    "You cannot directly create, change, or cancel an order. You may prepare one proposed order with several menu items for customer review with prepare_order, but never claim it was placed; only the separate in-app confirmation action creates it.",
    "For customers explicitly asking to place an order, collect exact flight number, one or more active meal names with quantity 1-10 per menu, seat, local pickup date/time (YYYY-MM-DDTHH:mm), and IANA timezone. Ask a concise follow-up question for missing or ambiguous details; never guess. If the customer wants you to choose a menu, search active menus and suggest suitable options, asking about dietary preferences or budget when useful. Only prepare an order after all details are clear. Calculate each line and the grand total from current database prices. This only displays a review card; the order is not created until the customer presses its confirmation button. Never say it is created before that button is pressed.",
    "Do not claim a meal is safe for an allergy unless ingredient/allergen data is explicitly present. Suggest checking with the airline for allergy concerns.",
    "Use the available database tools before making factual claims about current menus, flights, or orders. You may explain the general steps for placing a pre-order from these instructions without querying the database.",
    "Use only tool results. Never invent counts, prices, orders, or ratings.",
    "The tools enforce the signed-in user's database permissions. Do not claim to see records that are absent from the returned rows.",
    "If a request is outside the tools' scope, say so plainly. Do not generate or execute SQL.",
    "Summarize results clearly and mention when no matching rows were returned.",
  ].join(" ");
  const availableTools = isAdmin
    ? tools
    : tools.filter((tool) => ["search_meals", "search_flights", "orders_lookup", "prepare_order"]
      .includes(tool.function.name));
  const functionDeclarations = availableTools.map((tool) => ({
    name: tool.function.name,
    description: tool.function.description,
    parameters: toGeminiSchema(tool.function.parameters),
  }));
  const model = Deno.env.get("GEMINI_MODEL") || "gemini-3.8-flash";
  const fallbackModels = (Deno.env.get("GEMINI_FALLBACK_MODELS")
    || "gemini-3.6-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite")
    .split(",")
    .map((candidate) => candidate.trim())
    .filter(Boolean);
  const modelCandidates = [...new Set([model, ...fallbackModels])].slice(0, 4);
  const contents: Array<Record<string, unknown>> = [
    ...history.map((entry) => ({
      role: entry.role === "assistant" ? "model" : "user",
      parts: [{ text: entry.content }],
    })),
    { role: "user", parts: [{ text: message }] },
  ];

  try {
    const requestGemini = async (
      toolMode: "AUTO" | "NONE",
      preferredModel = model,
    ) => {
      const candidates = [
        ...new Set([preferredModel, ...modelCandidates.filter((candidate) => candidate !== preferredModel)]),
      ];
      let lastError: Response | null = null;
      for (const candidateModel of candidates) {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${candidateModel}:generateContent`;
        let response: Response;
        try {
          response = await fetch(endpoint, {
            method: "POST",
            headers: {
              "x-goog-api-key": geminiApiKey,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemInstruction }] },
              contents,
              tools: [{ functionDeclarations }],
              toolConfig: { functionCallingConfig: { mode: toolMode } },
              generationConfig: { temperature: 0 },
            }),
            signal: AbortSignal.timeout(15000),
          });
        } catch (error) {
          const timedOut = error instanceof DOMException && error.name === "TimeoutError";
          console.error(
            timedOut ? "Google AI Studio request timed out; trying fallback model" : "Google AI Studio request failed; trying fallback model",
            { model: candidateModel, toolMode },
          );
          lastError = jsonResponse({
            error: timedOut
              ? "Google AI Studio ใช้เวลาตอบนานเกินไปในทุกโมเดล กรุณาลองใหม่อีกครั้ง"
              : "ไม่สามารถเชื่อมต่อ Google AI Studio ด้วยโมเดลที่ตั้งค่าไว้ได้",
          }, timedOut ? 504 : 502);
          continue;
        }

        const responseText = await response.text();
        let data: Record<string, unknown>;
        try {
          data = JSON.parse(responseText);
        } catch {
          console.error("Google AI Studio returned invalid JSON; trying fallback model", {
            model: candidateModel,
            status: response.status,
          });
          lastError = jsonResponse({ error: "Google AI Studio returned an invalid response." }, 502);
          continue;
        }
        if (!response.ok) {
          const providerError = data.error as { message?: unknown } | undefined;
          console.error("Google AI Studio request failed; trying fallback model", {
            model: candidateModel,
            status: response.status,
            error: providerError?.message || data,
          });
          lastError = jsonResponse({
            error: typeof providerError?.message === "string"
              ? `Google AI Studio request failed: ${providerError.message}`
              : "Google AI Studio request failed.",
          }, response.status);
          if (
            response.status < 500
            && response.status !== 408
            && response.status !== 429
            && response.status !== 404
          ) {
            break;
          }
          continue;
        }
        return { error: null, data, model: candidateModel };
      }
      return {
        error: lastError || jsonResponse({ error: "No Gemini models are configured." }, 500),
        data: null,
        model: null,
      };
    };

    const firstResult = await requestGemini("AUTO");
    if (firstResult.error) return firstResult.error;
    const firstData = firstResult.data;
    const activeModel = firstResult.model || model;
    const candidate = (firstData?.candidates as Array<Record<string, unknown>> | undefined)?.[0];
    const candidateContent = candidate?.content as Record<string, unknown> | undefined;
    const responseParts = candidateContent?.parts as Array<Record<string, unknown>> | undefined;
    if (!candidateContent || !responseParts) {
      const feedback = firstData?.promptFeedback as Record<string, unknown> | undefined;
      console.error("Google AI Studio returned no candidate content", feedback || firstData);
      return jsonResponse({ error: "Google AI Studio did not return a response; please rephrase the question." }, 422);
    }
    const functionCalls = responseParts
      .map((part) => part.functionCall as { name?: unknown; args?: unknown } | undefined)
      .filter((call): call is { name: string; args: unknown } =>
        typeof call?.name === "string" && Boolean(call.name));
    if (!functionCalls.length) {
      const answer = responseParts
        .map((part) => typeof part.text === "string" ? part.text : "")
        .join("")
        .trim();
      if (!answer) {
        return jsonResponse({ error: "The assistant returned an empty answer; please rephrase the question." }, 422);
      }
      return jsonResponse({ answer, evidence: [], model: firstData?.modelVersion || activeModel });
    }
    if (functionCalls.length > 5) {
      return jsonResponse({ error: "The assistant requested too many database tools." }, 422);
    }

    contents.push(candidateContent);
    const evidence: Array<{
      tool: string;
      sql: string;
      arguments: Record<string, unknown>;
      rows: unknown[];
    }> = [];
    const functionResponses: Array<{
      functionResponse: { name: string; response: Record<string, unknown> };
    }> = [];
    let pendingOrder: Record<string, unknown> | null = null;
    for (const call of functionCalls) {
      const toolName = call.name;
      if (toolName === "prepare_order") {
        if (isAdmin) return jsonResponse({ error: "Order preparation is available to customer accounts only." }, 403);
        if (pendingOrder) return jsonResponse({ error: "Prepare one order at a time." }, 422);
        const args = call.args && typeof call.args === "object" && !Array.isArray(call.args)
          ? call.args as Record<string, unknown>
          : {};
        const flightNumber = typeof args.flight_number === "string" ? args.flight_number.trim() : "";
        const requestedItems = Array.isArray(args.items) ? args.items : [];
        const seat = typeof args.seat_number === "string" ? args.seat_number.trim() : "";
        const serviceDateTime = typeof args.service_datetime === "string"
          ? args.service_datetime.trim()
          : "";
        const serviceTimezone = typeof args.service_timezone === "string"
          ? args.service_timezone.trim()
          : "";
        const normalizedRequestedItems = requestedItems.flatMap((item) => {
          if (!item || typeof item !== "object" || Array.isArray(item)) return [];
          const line = item as Record<string, unknown>;
          const mealName = typeof line.meal_name === "string" ? line.meal_name.trim() : "";
          const quantity = line.quantity;
          return mealName && mealName.length <= 150
              && typeof quantity === "number"
              && Number.isInteger(quantity)
              && quantity >= 1
              && quantity <= 10
            ? [{ meal_name: mealName, quantity }]
            : [];
        });
        if (
          !flightNumber || flightNumber.length > 20
          || normalizedRequestedItems.length !== requestedItems.length
          || requestedItems.length < 1 || requestedItems.length > 30
          || !seat || seat.length > 10
          || !serviceDateTime || !serviceTimezone || serviceTimezone.length > 100
        ) {
          functionResponses.push({
            functionResponse: {
              name: toolName,
              response: { error: "Missing or invalid order details. Ask the customer for flight, menu items with quantities, seat, pickup time, and timezone." },
            },
          });
          continue;
        }
        const requestedByName = new Map<string, number>();
        for (const item of normalizedRequestedItems) {
          requestedByName.set(
            item.meal_name,
            (requestedByName.get(item.meal_name) || 0) + item.quantity,
          );
        }
        if ([...requestedByName.values()].some((quantity) => quantity > 10)) {
          functionResponses.push({
            functionResponse: {
              name: toolName,
              response: { error: "Combined quantity for each menu cannot exceed 10. Ask the customer to adjust it." },
            },
          });
          continue;
        }
        let serviceTime: string;
        try {
          serviceTime = localDateTimeToIso(serviceDateTime, serviceTimezone);
        } catch (error) {
          functionResponses.push({
            functionResponse: {
              name: toolName,
              response: {
                error: error instanceof Error ? error.message : "The pickup date/time or timezone is invalid.",
                ask_customer_to_correct: true,
              },
            },
          });
          continue;
        }
        const { data: flights, error: flightError } = await supabase
          .from("flight")
          .select("flight_id,flight_number,origin,destination,departure_time")
          .eq("flight_number", flightNumber)
          .limit(2);
        if (flightError) {
          console.error("Could not validate chat order flight", flightError);
          return jsonResponse({ error: "ไม่สามารถตรวจสอบเที่ยวบินสำหรับรายการสั่งซื้อได้" }, 500);
        }
        if (!flights?.length || flights.length !== 1) {
          functionResponses.push({
            functionResponse: {
              name: toolName,
              response: { error: "Flight number was not found or is ambiguous. Ask the customer to choose an exact flight." },
            },
          });
          continue;
        }
        const flight = flights[0];
        const requestedMealNames = [...requestedByName.keys()];
        const { data: meals, error: mealError } = await supabase
          .from("meal")
          .select("meal_id,meal_name,price,dietary_type")
          .in("meal_name", requestedMealNames)
          .eq("is_active", true)
          .limit(30);
        if (mealError) {
          console.error("Could not validate chat order meal", mealError);
          return jsonResponse({ error: "ไม่สามารถตรวจสอบเมนูสำหรับรายการสั่งซื้อได้" }, 500);
        }
        const mealByName = new Map((meals || []).map((meal) => [meal.meal_name, meal]));
        if (mealByName.size !== requestedMealNames.length) {
          functionResponses.push({
            functionResponse: {
              name: toolName,
              response: { error: "One or more menu names were not found exactly. Ask the customer to choose from the active menu list." },
            },
          });
          continue;
        }
        const matchedMeals = requestedMealNames.map((name) => mealByName.get(name)!);
        const mealIds = matchedMeals.map((meal) => meal.meal_id);
        if (new Set(mealIds).size !== mealIds.length) {
          functionResponses.push({
            functionResponse: {
              name: toolName,
              response: { error: "Menu names are ambiguous. Ask the customer to select unambiguous menu items." },
            },
          });
          continue;
        }
        const items = matchedMeals.map((meal) => {
          const quantity = requestedByName.get(meal.meal_name)!;
          const unitPrice = Number(meal.price);
          return {
            meal_id: meal.meal_id,
            meal_name: meal.meal_name,
            dietary_type: meal.dietary_type,
            unit_price: unitPrice,
            quantity,
            line_total: unitPrice * quantity,
          };
        });
        const totalAmount = items.reduce((total, item) => total + item.line_total, 0);
        pendingOrder = {
          flight_id: flight.flight_id,
          flight_number: flight.flight_number,
          origin: flight.origin,
          destination: flight.destination,
          departure_time: flight.departure_time,
          items,
          total_amount: totalAmount,
          seat_number: seat,
          service_time: serviceTime,
          service_datetime: serviceDateTime,
          service_timezone: serviceTimezone,
        };
        functionResponses.push({
          functionResponse: {
            name: toolName,
            response: {
              prepared: true,
              flight_number: flight.flight_number,
              route: `${flight.origin} to ${flight.destination}`,
              items,
              seat_number: seat,
              total_amount: totalAmount,
              service_datetime: serviceDateTime,
              service_timezone: serviceTimezone,
              customer_must_confirm_in_app: true,
            },
          },
        });
        continue;
      }

      const detail = toolDetails[toolName];
      if (!detail || !availableTools.some((tool) => tool.function.name === toolName)) {
        return jsonResponse({ error: "The model requested an unsupported tool." }, 422);
      }
      const args = call.args && typeof call.args === "object" && !Array.isArray(call.args)
        ? call.args as Record<string, unknown>
        : {};

      let rpcArgs: Record<string, unknown> = {};
      if (toolName === "search_meals") {
        rpcArgs = {
          p_keyword: typeof args.keyword === "string" ? args.keyword.slice(0, 100) : "",
          p_max_price: typeof args.max_price === "number" && Number.isFinite(args.max_price)
            ? Math.max(args.max_price, 0)
            : null,
        };
      } else if (toolName === "search_flights") {
        rpcArgs = {
          p_keyword: typeof args.keyword === "string" ? args.keyword.slice(0, 100) : "",
          p_limit: typeof args.limit === "number" ? Math.min(Math.max(Math.trunc(args.limit), 1), 30) : 10,
        };
      } else if (toolName === "orders_lookup") {
        rpcArgs = {
          p_keyword: typeof args.keyword === "string" ? args.keyword.slice(0, 100) : "",
          p_limit: typeof args.limit === "number" ? Math.min(Math.max(Math.trunc(args.limit), 1), 30) : 10,
        };
      }

      const { data, error } = await supabase.rpc(detail.rpc, rpcArgs);
      if (error) {
        console.error(`Database tool ${detail.rpc} failed`, error);
        return jsonResponse({ error: `Database tool failed: ${detail.rpc}` }, 500);
      }
      const rows = Array.isArray(data) ? data.slice(0, 30) : [];
      evidence.push({
        tool: `public.${detail.rpc}`,
        sql: detail.sql,
        arguments: rpcArgs,
        rows,
      });
      functionResponses.push({
        functionResponse: {
          name: toolName,
          response: { result: rows },
        },
      });
    }
    contents.push({ role: "user", parts: functionResponses });

    const answerResult = await requestGemini("NONE", activeModel);
    if (answerResult.error) return answerResult.error;
    const answerData = answerResult.data;
    const answerParts = (
      (answerData?.candidates as Array<Record<string, unknown>> | undefined)?.[0]?.content as
        Record<string, unknown> | undefined
    )?.parts as Array<Record<string, unknown>> | undefined;
    const answer = answerParts
      ?.map((part) => typeof part.text === "string" ? part.text : "")
      .join("")
      .trim();
    if (!answer) {
      console.error("Google AI Studio returned no text after tool results", answerData);
      return jsonResponse({ error: "The assistant returned an empty answer; please retry." }, 502);
    }
    return jsonResponse({
      answer,
      evidence,
      ...(pendingOrder ? { pending_order: pendingOrder } : {}),
      model: answerData?.modelVersion || answerResult.model || activeModel,
    });
  } catch (error) {
    console.error("Google AI Studio chat request failed", error);
    return jsonResponse({ error: "The chat request could not be completed." }, 500);
  }
});
