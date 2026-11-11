import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { sendAppointmentChangeAlert } from "@/lib/alerts";
import { createAdminClient } from "@/lib/supabase/admin";
import { bookSlot, moveAppointment, verifiedAppointments, type Appt } from "@/lib/booking";
import { deleteEvent, freeSlots, isoWeekday, slotInHours, todayIstanbul, trWeekday, TZ, type Hours } from "@/lib/google-calendar";
import { toE164TR } from "@/lib/phone";
import { offerWaitlist } from "@/lib/reminders";

/**
 * Function tools the assistants call mid-call (Vapi "tool-calls" webhook).
 * The shared-secret header proves the request comes from our Vapi setup;
 * `?b=<business>` scopes everything to one business. Results are flat strings.
 *
 * Inbound assistant (?b=):        check_availability, book_appointment, join_waitlist,
 *                                 find_my_appointment, reschedule_appointment, cancel_my_appointment
 * Reminder call (?b=&appt=):      confirm_appointment, cancel_appointment, stop_calls
 * Waitlist offer call (?b=&wl=):  accept_slot, decline_slot, stop_calls
 */

interface ToolCall {
  id: string;
  function?: { name?: string; arguments?: string | Record<string, unknown> };
}
type Result = { toolCallId: string; result?: string; error?: string };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;
const MAX_DAYS_AHEAD = 60;
const UNAVAILABLE = "Takvim şu an kullanılamıyor. Talebi not al, ekibin teyit edeceğini söyle.";
/** Same answer whether no booking exists or the caller couldn't be verified — never reveal which. */
const NOT_VERIFIED =
  "Bu arayan için doğrulanmış bir randevu bulunamadı. Randevu olup olmadığı dahil hiçbir ayrıntı paylaşma. Ad ve soyadı tam aldığından emin olup bir kez daha dene; yine bulunamazsa talebi (ad, telefon, istek) not al ve kliniğin geri arayacağını söyle.";

function parseArgs(a: ToolCall["function"]): Record<string, string> {
  const raw = a?.arguments;
  const obj = typeof raw === "string" ? (JSON.parse(raw || "{}") as Record<string, unknown>) : (raw ?? {});
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, String(v ?? "").trim()]));
}

const yes = (v: string | undefined) => ["true", "evet", "yes", "1"].includes((v ?? "").toLowerCase());

/** "YYYY-MM-DD" that is today or later and not too far ahead. */
function validDate(date: string): string | null {
  if (!DATE.test(date)) return "Tarih YYYY-AA-GG biçiminde olmalı.";
  if (date < todayIstanbul()) return "Geçmiş bir tarih için randevu verilemez.";
  const limit = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(Date.now() + MAX_DAYS_AHEAD * 86_400_000));
  if (date > limit) return `En fazla ${MAX_DAYS_AHEAD} gün sonrası için randevu verilebilir.`;
  return null;
}

const hhmm = (d: Date) => new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(d);
const ymd = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);

export async function POST(request: NextRequest) {
  const secret = process.env.VAPI_WEBHOOK_SECRET;
  const given = request.headers.get("x-solenne-secret") ?? "";
  if (!secret || given.length !== secret.length || !timingSafeEqual(Buffer.from(given), Buffer.from(secret))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const q = request.nextUrl.searchParams;
  const businessId = q.get("b") ?? "";
  const apptId = q.get("appt");
  const waitId = q.get("wl");

  const body = (await request.json().catch(() => null)) as {
    message?: {
      type?: string;
      toolCallList?: ToolCall[];
      toolWithToolCallList?: { toolCall: ToolCall }[];
      call?: { id?: string; assistantId?: string; customer?: { number?: string } };
      customer?: { number?: string };
    };
  } | null;
  const message = body?.message;
  const calls: ToolCall[] = message?.toolCallList ?? message?.toolWithToolCallList?.map((t) => t.toolCall) ?? [];
  if (message?.type !== "tool-calls" || calls.length === 0) return NextResponse.json({ results: [] });
  const callId = message.call?.id ?? null;
  // The number the caller is calling from, as the carrier reports it (never what they say).
  const callerNumber = message.call?.customer?.number ?? message.customer?.number ?? null;

  const supabase = createAdminClient();
  if (!supabase) return NextResponse.json({ results: calls.map((c) => ({ toolCallId: c.id, error: UNAVAILABLE })) });

  const { data: biz } = await supabase
    .from("businesses")
    .select("id, name, vapi_assistant_id, vapi_phone_number_id, calendar_id, appointment_minutes, open_days, open_time, close_time")
    .eq("id", businessId)
    .maybeSingle();

  // Inbound tools must come from this business's own assistant (when Vapi says which).
  const callerAssistant = message.call?.assistantId;
  const wrongAssistant = Boolean(!apptId && !waitId && callerAssistant && biz && callerAssistant !== biz.vapi_assistant_id);
  const hours: Hours | null = biz
    ? { openDays: biz.open_days, openTime: biz.open_time, closeTime: biz.close_time, slotMinutes: biz.appointment_minutes }
    : null;

  async function handle(tc: ToolCall): Promise<Result> {
    const name = tc.function?.name ?? "";
    if (!biz || !hours || wrongAssistant) return { toolCallId: tc.id, error: UNAVAILABLE };
    let args: Record<string, string>;
    try {
      args = parseArgs(tc.function);
    } catch {
      return { toolCallId: tc.id, error: "Geçersiz parametreler." };
    }
    const ok = (result: string): Result => ({ toolCallId: tc.id, result });
    const fail = (error: string): Result => ({ toolCallId: tc.id, error });

    /* ── reminder call ─────────────────────────────────────────────────── */
    if (apptId) {
      const { data: appt } = await supabase!
        .from("appointments")
        .select("id, business_id, calendar_event_id, starts_at, status, customer_name, customer_phone")
        .eq("id", apptId)
        .eq("business_id", biz.id)
        .maybeSingle();
      if (!appt) return fail("Randevu bulunamadı.");
      if (name === "confirm_appointment") {
        await supabase!.from("appointments").update({ reminder_status: "confirmed" }).eq("id", appt.id);
        return ok("Randevu teyit edildi.");
      }
      if (name === "cancel_appointment") {
        if (appt.status === "cancelled") return ok("Randevu zaten iptal edilmiş.");
        if (biz.calendar_id && appt.calendar_event_id) await deleteEvent(biz.calendar_id, appt.calendar_event_id);
        await supabase!.from("appointments").update({ status: "cancelled", reminder_status: "cancelled" }).eq("id", appt.id);
        const offer = await offerWaitlist(biz, new Date(appt.starts_at));
        console.log(`[tools] appointment ${appt.id} cancelled; waitlist: ${offer}`);
        const d = new Date(appt.starts_at);
        await sendAppointmentChangeAlert({
          businessId: biz.id,
          change: "cancelled",
          via: "reminder",
          customerName: appt.customer_name,
          callerNumber: appt.customer_phone,
          oldWhen: `${ymd(d)} ${trWeekday(ymd(d))} saat ${hhmm(d)}`,
        });
        return ok("Randevu iptal edildi.");
      }
      if (name === "stop_calls") {
        await supabase!.from("appointments").update({ reminder_consent: false }).eq("id", appt.id);
        return ok("Kişi bir daha aranmayacak.");
      }
      return fail(`Bilinmeyen araç: ${name}`);
    }

    /* ── waitlist offer call ───────────────────────────────────────────── */
    if (waitId) {
      const { data: entry } = await supabase!
        .from("waitlist")
        .select("id, business_id, customer_name, customer_phone, service, offered_slot, status")
        .eq("id", waitId)
        .eq("business_id", biz.id)
        .maybeSingle();
      if (!entry || !entry.offered_slot) return fail("Bekleme kaydı bulunamadı.");
      const slot = new Date(entry.offered_slot);
      if (name === "accept_slot") {
        if (!biz.calendar_id) return fail(UNAVAILABLE);
        const date = ymd(slot);
        const time = hhmm(slot);
        const booked = await bookSlot({
          businessId: biz.id,
          calendarId: biz.calendar_id,
          date,
          time,
          minutes: hours.slotMinutes,
          name: entry.customer_name,
          phone: entry.customer_phone,
          service: entry.service,
          notes: null,
          reminderConsent: false,
          callId,
          source: "Bekleme listesinden, Solenne tarafından telefonla oluşturuldu.",
        });
        if (booked.error === "taken") {
          await supabase!.from("waitlist").update({ status: "expired" }).eq("id", entry.id);
          return ok("Maalesef bu saat bu arada doldu. Özür dile; ekibin ayrıca döneceğini söyle.");
        }
        if (booked.error) return fail("Randevu takvime yazılamadı. Ekibin döneceğini söyle.");
        await supabase!.from("waitlist").update({ status: "booked" }).eq("id", entry.id);
        return ok(`Randevu oluşturuldu: ${date} ${trWeekday(date)} saat ${time}.`);
      }
      if (name === "decline_slot") {
        await supabase!.from("waitlist").update({ status: "declined" }).eq("id", entry.id);
        const next = await offerWaitlist(biz, slot);
        console.log(`[tools] waitlist ${entry.id} declined; next: ${next}`);
        return ok("Anlaşıldı, teşekkür et ve görüşmeyi kapat.");
      }
      if (name === "stop_calls") {
        await supabase!.from("waitlist").update({ status: "declined", call_consent: false }).eq("id", entry.id);
        return ok("Kişi bir daha aranmayacak.");
      }
      return fail(`Bilinmeyen araç: ${name}`);
    }

    /* ── inbound assistant ─────────────────────────────────────────────── */
    if (!biz.calendar_id) return fail(UNAVAILABLE);

    if (name === "check_availability") {
      const bad = validDate(args.date);
      if (bad) return ok(bad);
      const day = `${args.date} ${trWeekday(args.date)}`;
      if (!hours.openDays.includes(isoWeekday(args.date))) return ok(`${day} günü kapalıyız.`);
      const slots = await freeSlots(biz.calendar_id, args.date, hours);
      if (slots === null) return fail(UNAVAILABLE);
      return ok(slots.length ? `${day} için uygun saatler: ${slots.join(", ")}.` : `${day} için boş saat kalmadı. İsterse bekleme listesine ekleyebilirsin (join_waitlist).`);
    }

    if (name === "book_appointment") {
      const bad = validDate(args.date) ?? (TIME.test(args.time) ? null : "Saat SS:DD biçiminde olmalı.");
      if (bad) return ok(bad);
      if (!args.name) return ok("Randevu için arayanın adı gerekli.");
      const slots = await freeSlots(biz.calendar_id, args.date, hours);
      if (slots === null) return fail(UNAVAILABLE);
      if (!slots.includes(args.time)) return ok(`${args.time} artık müsait değil. Uygun saatler: ${slots.join(", ") || "yok"}.`);

      const phone = toE164TR(args.phone);
      const consent = yes(args.reminder_consent) && Boolean(phone);
      const booked = await bookSlot({
        businessId: biz.id,
        calendarId: biz.calendar_id,
        date: args.date,
        time: args.time,
        minutes: hours.slotMinutes,
        name: args.name,
        phone: args.phone || null,
        service: args.service || null,
        notes: args.notes || null,
        reminderConsent: consent,
        callId,
        source: "Solenne tarafından telefonla oluşturuldu.",
      });
      if (booked.error === "taken") {
        const left = ((await freeSlots(biz.calendar_id, args.date, hours)) ?? []).filter((t) => t !== args.time);
        return ok(`${args.time} az önce doldu. Uygun saatler: ${left.join(", ") || "yok"}.`);
      }
      if (booked.error) return fail("Randevu takvime yazılamadı. Talebi not al, ekibin teyit edeceğini söyle.");
      return ok(`Randevu oluşturuldu: ${args.date} ${trWeekday(args.date)} saat ${args.time}.${consent ? " Bir gün önce hatırlatma araması yapılacak." : ""}`);
    }

    if (name === "join_waitlist") {
      const bad = validDate(args.date);
      if (bad) return ok(bad);
      const phone = toE164TR(args.phone);
      if (!args.name || !phone) return ok("Bekleme listesi için ad ve geçerli bir telefon numarası gerekli.");
      if (!yes(args.call_consent)) return ok("Bekleme listesi için, yer açılınca aranmaya izin vermesi gerekiyor. İzin vermezse talebi not al.");
      await supabase!.from("waitlist").insert({
        business_id: biz.id,
        wanted_date: args.date,
        customer_name: args.name,
        customer_phone: phone,
        service: args.service || null,
        call_consent: true,
        consent_call_id: callId,
      });
      return ok(`${args.date} ${trWeekday(args.date)} için bekleme listesine eklendi. Yer açılırsa aranacak.`);
    }

    /* ── the caller's own appointment: find, move, cancel ──────────────── */
    if (name === "find_my_appointment" || name === "reschedule_appointment" || name === "cancel_my_appointment") {
      // Verified server-side: the number they call from and the name they give must both match the booking.
      const mine = await verifiedAppointments(biz.id, callerNumber, args.name);
      if (mine.length === 0) return ok(NOT_VERIFIED);
      const describe = (a: Appt) => {
        const d = new Date(a.starts_at);
        return `${ymd(d)} ${trWeekday(ymd(d))} saat ${hhmm(d)}${a.service ? ` (${a.service})` : ""}`;
      };

      if (name === "find_my_appointment") {
        return ok(`Arayan doğrulandı. Gelecek randevuları: ${mine.slice(0, 3).map(describe).join("; ")}.`);
      }

      // Which one: by its current date (and time, when there are several that day).
      const picked = mine.filter(
        (a) => (!args.current_date || ymd(new Date(a.starts_at)) === args.current_date) && (!args.current_time || hhmm(new Date(a.starts_at)) === args.current_time),
      );
      if (picked.length === 0) return ok(`O tarihte randevu yok. Randevuları: ${mine.slice(0, 3).map(describe).join("; ")}.`);
      if (picked.length > 1) {
        return ok(`Birden fazla randevu var: ${picked.slice(0, 3).map(describe).join("; ")}. Hangisi olduğunu sor ve current_date ile current_time vererek tekrar çağır.`);
      }
      const appt = picked[0];
      const oldStart = new Date(appt.starts_at);
      const oldWhen = describe(appt);

      if (name === "cancel_my_appointment") {
        if (appt.calendar_event_id) await deleteEvent(biz.calendar_id, appt.calendar_event_id);
        await supabase!.from("appointments").update({ status: "cancelled", reminder_status: "cancelled" }).eq("id", appt.id);
        const offer = await offerWaitlist(biz, oldStart);
        console.log(`[tools] appointment ${appt.id} cancelled by caller; waitlist: ${offer}`);
        await sendAppointmentChangeAlert({ businessId: biz.id, change: "cancelled", via: "inbound", customerName: appt.customer_name, callerNumber, oldWhen: describe(appt) });
        return ok(`${describe(appt)} randevusu iptal edildi.`);
      }

      const bad = validDate(args.new_date) ?? (TIME.test(args.new_time) ? null : "Yeni saat SS:DD biçiminde olmalı.");
      if (bad) return ok(bad);
      if (!slotInHours(args.new_date, args.new_time, hours)) {
        return ok(`${args.new_date} ${args.new_time} randevu verilebilen bir saat değil. Önce check_availability ile o günün boş saatlerine bak.`);
      }
      const moved = await moveAppointment(appt, biz.calendar_id, args.new_date, args.new_time);
      if (moved.error === "taken") {
        const left = (await freeSlots(biz.calendar_id, args.new_date, hours)) ?? [];
        return ok(`${args.new_time} dolu. ${args.new_date} için uygun saatler: ${left.join(", ") || "yok"}. Eski randevu olduğu gibi duruyor.`);
      }
      if (moved.error) return fail("Randevu değiştirilemedi; eski randevu olduğu gibi duruyor. Talebi not al, ekibin döneceğini söyle.");
      const offer = await offerWaitlist(biz, oldStart);
      console.log(`[tools] appointment ${appt.id} moved by caller; waitlist for old slot: ${offer}`);
      await sendAppointmentChangeAlert({
        businessId: biz.id,
        change: "moved",
        via: "inbound",
        customerName: appt.customer_name,
        callerNumber,
        oldWhen,
        newWhen: `${args.new_date} ${trWeekday(args.new_date)} saat ${args.new_time}`,
      });
      return ok(`Randevu ${args.new_date} ${trWeekday(args.new_date)} saat ${args.new_time} olarak değiştirildi.${appt.reminder_consent ? " Hatırlatma araması yeni tarihe göre yapılacak." : ""}`);
    }

    return fail(`Bilinmeyen araç: ${name}`);
  }

  const results = await Promise.all(calls.map(handle));
  return NextResponse.json({ results });
}
