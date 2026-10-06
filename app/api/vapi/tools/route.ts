import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { createBooking, freeSlots, isoWeekday, todayIstanbul, trWeekday, type Hours } from "@/lib/google-calendar";

/**
 * Function tools the assistant calls mid-call (Vapi "tool-calls" webhook).
 * `?b=<business id>` says whose calendar; the shared-secret header proves the
 * request comes from our Vapi assistant. Results must be flat strings.
 *   check_availability { date }                → free times that day
 *   book_appointment   { date, time, name, … } → writes the event
 */

interface ToolCall {
  id: string;
  function?: { name?: string; arguments?: string | Record<string, unknown> };
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;
const MAX_DAYS_AHEAD = 60;

function parseArgs(a: ToolCall["function"]): Record<string, string> {
  const raw = a?.arguments;
  const obj = typeof raw === "string" ? (JSON.parse(raw || "{}") as Record<string, unknown>) : (raw ?? {});
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, String(v ?? "").trim()]));
}

/** "YYYY-MM-DD" that is today or later and not too far ahead. */
function validDate(date: string): string | null {
  if (!DATE.test(date)) return "Tarih YYYY-AA-GG biçiminde olmalı.";
  const today = todayIstanbul();
  if (date < today) return "Geçmiş bir tarih için randevu verilemez.";
  const limit = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date(Date.now() + MAX_DAYS_AHEAD * 86_400_000));
  if (date > limit) return `En fazla ${MAX_DAYS_AHEAD} gün sonrası için randevu verilebilir.`;
  return null;
}

export async function POST(request: NextRequest) {
  const secret = process.env.VAPI_WEBHOOK_SECRET;
  const given = request.headers.get("x-solenne-secret") ?? "";
  if (!secret || given.length !== secret.length || !timingSafeEqual(Buffer.from(given), Buffer.from(secret))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const businessId = request.nextUrl.searchParams.get("b") ?? "";
  const body = (await request.json().catch(() => null)) as {
    message?: { type?: string; toolCallList?: ToolCall[]; toolWithToolCallList?: { toolCall: ToolCall }[]; call?: { assistantId?: string } };
  } | null;
  const message = body?.message;
  const calls: ToolCall[] = message?.toolCallList ?? message?.toolWithToolCallList?.map((t) => t.toolCall) ?? [];
  if (message?.type !== "tool-calls" || calls.length === 0) return NextResponse.json({ results: [] });

  const supabase = createAdminClient();
  const { data: biz } = supabase
    ? await supabase
        .from("businesses")
        .select("id, name, vapi_assistant_id, calendar_id, appointment_minutes, open_days, open_time, close_time")
        .eq("id", businessId)
        .maybeSingle()
    : { data: null };

  // The call must come from this business's own assistant (when Vapi tells us).
  const callerAssistant = message.call?.assistantId;
  const unusable = !biz?.calendar_id || (callerAssistant && callerAssistant !== biz.vapi_assistant_id);
  const hours: Hours | null = biz
    ? { openDays: biz.open_days, openTime: biz.open_time, closeTime: biz.close_time, slotMinutes: biz.appointment_minutes }
    : null;

  const results = await Promise.all(
    calls.map(async (tc) => {
      const name = tc.function?.name;
      if (unusable || !hours || !biz?.calendar_id) {
        return { toolCallId: tc.id, error: "Takvim şu an kullanılamıyor. Talebi not al, ekibin teyit edeceğini söyle." };
      }
      let args: Record<string, string>;
      try {
        args = parseArgs(tc.function);
      } catch {
        return { toolCallId: tc.id, error: "Geçersiz parametreler." };
      }

      if (name === "check_availability") {
        const bad = validDate(args.date);
        if (bad) return { toolCallId: tc.id, result: bad };
        const day = `${args.date} ${trWeekday(args.date)}`;
        if (!hours.openDays.includes(isoWeekday(args.date))) return { toolCallId: tc.id, result: `${day} günü kapalıyız.` };
        const slots = await freeSlots(biz.calendar_id, args.date, hours);
        if (slots === null) return { toolCallId: tc.id, error: "Takvime ulaşılamadı. Talebi not al, ekibin teyit edeceğini söyle." };
        return {
          toolCallId: tc.id,
          result: slots.length ? `${day} için uygun saatler: ${slots.join(", ")}.` : `${day} için boş saat kalmadı.`,
        };
      }

      if (name === "book_appointment") {
        const bad = validDate(args.date) ?? (TIME.test(args.time) ? null : "Saat SS:DD biçiminde olmalı.");
        if (bad) return { toolCallId: tc.id, result: bad };
        if (!args.name) return { toolCallId: tc.id, result: "Randevu için arayanın adı gerekli." };
        const slots = await freeSlots(biz.calendar_id, args.date, hours);
        if (slots === null) return { toolCallId: tc.id, error: "Takvime ulaşılamadı. Talebi not al, ekibin teyit edeceğini söyle." };
        if (!slots.includes(args.time)) {
          return { toolCallId: tc.id, result: `${args.time} artık müsait değil. Uygun saatler: ${slots.join(", ") || "yok"}.` };
        }
        const eventId = await createBooking(biz.calendar_id, {
          date: args.date,
          time: args.time,
          minutes: hours.slotMinutes,
          title: `${args.service ? `${args.service} — ` : ""}${args.name}`,
          description: [
            `Ad: ${args.name}`,
            ...(args.phone ? [`Telefon: ${args.phone}`] : []),
            ...(args.service ? [`Hizmet: ${args.service}`] : []),
            ...(args.notes ? [`Not: ${args.notes}`] : []),
            "",
            "Solenne tarafından telefonla oluşturuldu.",
          ].join("\n"),
        });
        if (!eventId) return { toolCallId: tc.id, error: "Randevu takvime yazılamadı. Talebi not al, ekibin teyit edeceğini söyle." };
        return { toolCallId: tc.id, result: `Randevu oluşturuldu: ${args.date} ${trWeekday(args.date)} saat ${args.time}.` };
      }

      return { toolCallId: tc.id, error: `Bilinmeyen araç: ${name}` };
    }),
  );

  return NextResponse.json({ results });
}
