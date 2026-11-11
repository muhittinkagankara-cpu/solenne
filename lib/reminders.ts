/**
 * Consent-based outbound calls (server-only):
 * - day-before reminder calls for bookings whose caller said yes to a reminder;
 * - when a booking is cancelled, offer the freed slot to the first person on
 *   that day's waitlist who agreed to be called.
 * Calls use an inline (transient) assistant whose tools hit /api/vapi/tools
 * with the appointment / waitlist id. Without an outbound-capable number
 * (VAPI_OUTBOUND_PHONE_NUMBER_ID) nothing is dialled and rows stay pending.
 */
import { serverConfig } from "@/lib/assistant-template";
import { at, eventGone, freeSlots, trWeekday, TZ } from "@/lib/google-calendar";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVapiCall, outboundPhoneNumberId, startOutboundCall } from "@/lib/vapi";

/** Calls only go out in this local window. */
const CALL_HOURS = { from: 10, to: 19 };

interface BizLite {
  id: string;
  name: string;
  calendar_id: string | null;
  /** the business's own line (SIP), used for its outbound calls */
  vapi_phone_number_id?: string | null;
}

/** The line to dial out from: the business's own, else the house outbound number. */
const lineFor = (biz: BizLite) => biz.vapi_phone_number_id || outboundPhoneNumberId();

const hhmm = (d: Date) => new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(d);
const ymd = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);

export function withinCallHours(now = new Date()) {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: TZ }).format(now));
  return h >= CALL_HOURS.from && h < CALL_HOURS.to;
}

function toolServer(query: string) {
  const server = serverConfig();
  if (!server) return null;
  return { ...server, url: String(server.url).replace(/\/webhook$/, `/tools?${query}`) };
}

const VOICE = {
  provider: "azure",
  voiceId: "tr-TR-EmelNeural",
  chunkPlan: { enabled: true, formatPlan: { enabled: true, replacements: [{ type: "exact", key: "Solenne", value: "Zolen" }] } },
};

function transientAssistant(opts: { firstMessage: string; prompt: string; tools: { name: string; description: string }[]; query: string }) {
  const server = toolServer(opts.query);
  const report = serverConfig();
  return {
    // end-of-call report → usage is counted against the business, the call is
    // stored, and the appointment / waitlist row (appt= / wl=) is settled
    ...(report ? { server: { ...report, url: `${report.url}?${opts.query}&dir=outbound` }, serverMessages: ["end-of-call-report", "status-update"] } : {}),
    firstMessage: opts.firstMessage,
    model: {
      provider: "openai",
      model: "gpt-4.1-mini",
      temperature: 0.3,
      messages: [{ role: "system", content: opts.prompt }],
      tools: server
        ? opts.tools.map((t) => ({
            type: "function",
            function: { name: t.name, description: t.description, parameters: { type: "object", properties: {} } },
            server,
          }))
        : [],
    },
    voice: VOICE,
    transcriber: { provider: "deepgram", model: "nova-2", language: "tr" },
    endCallFunctionEnabled: true,
    maxDurationSeconds: 300,
    // Hang up on answering machines without leaving a message (the call then ends with reason "voicemail").
    voicemailMessage: "",
    voicemailDetection: { provider: "vapi", backoffPlan: { maxRetries: 5, startAtSeconds: 2, frequencySeconds: 2.5 }, beepMaxAwaitSeconds: 12 },
    artifactPlan: { recordingEnabled: true },
  };
}

const COMMON_RULES = `# Kurallar
- Kısa ve nazik konuş; "siz" diye hitap et. Bir seferde en fazla 2 cümle.
- Telefonu açan kişi aranan kişi değilse randevu ayrıntısı paylaşma; daha sonra tekrar aranacağını söyle ve görüşmeyi kapat.
- Kişi bir daha aranmak istemediğini söylerse stop_calls aracını çağır, özür dile ve görüşmeyi kapat.
- Sorulursa yapay zekâ olduğunu açıkça söyle.`;

export function reminderAssistant(biz: BizLite, appt: { id: string; customer_name: string; starts_at: string; service: string | null }) {
  const start = new Date(appt.starts_at);
  const when = `${trWeekday(ymd(start))} saat ${hhmm(start)}`;
  return transientAssistant({
    query: `b=${biz.id}&appt=${appt.id}`,
    firstMessage: `Merhaba, ${biz.name} adına ben Solenne, yapay zekâ asistanıyım. ${appt.customer_name} ile mi görüşüyorum?`,
    prompt: `# Rol
Sen Solenne'sin; ${biz.name} adına bir randevu hatırlatma araması yapıyorsun. Bu kişi randevu alırken hatırlatma araması için izin verdi.

# Görev
1. Doğru kişiyle konuştuğunu teyit et.
2. ${when} ${appt.service ? `(${appt.service}) ` : ""}randevusunu hatırlat ve gelip gelemeyeceğini sor.
3. Gelecekse confirm_appointment aracını çağır, teşekkür et ve görüşmeyi kapat.
4. Gelemeyecekse cancel_appointment aracını çağır, iptal edildiğini söyle; yeni randevu için işletmeyi arayabileceğini belirt.

${COMMON_RULES}`,
    tools: [
      { name: "confirm_appointment", description: "Kişi randevuya geleceğini söyledi." },
      { name: "cancel_appointment", description: "Kişi randevuya gelemeyeceğini söyledi; randevuyu iptal eder." },
      { name: "stop_calls", description: "Kişi bir daha aranmak istemiyor." },
    ],
  });
}

export function waitlistOfferAssistant(biz: BizLite, entry: { id: string; customer_name: string }, slot: Date) {
  const when = `${ymd(slot)} ${trWeekday(ymd(slot))} saat ${hhmm(slot)}`;
  return transientAssistant({
    query: `b=${biz.id}&wl=${entry.id}`,
    firstMessage: `Merhaba, ${biz.name} adına ben Solenne, yapay zekâ asistanıyım. ${entry.customer_name} ile mi görüşüyorum?`,
    prompt: `# Rol
Sen Solenne'sin; ${biz.name} adına arıyorsun. Bu kişi o gün için bekleme listesine yazılmıştı ve yer açılırsa aranmaya izin verdi.

# Görev
1. Doğru kişiyle konuştuğunu teyit et.
2. ${when} için yer açıldığını söyle ve randevuyu isteyip istemediğini sor.
3. İsterse accept_slot aracını çağır ve sonucu söyle.
4. İstemezse decline_slot aracını çağır, teşekkür et ve görüşmeyi kapat.

${COMMON_RULES}`,
    tools: [
      { name: "accept_slot", description: "Kişi açılan saati istiyor; randevuyu oluşturur." },
      { name: "decline_slot", description: "Kişi açılan saati istemiyor." },
      { name: "stop_calls", description: "Kişi bir daha aranmak istemiyor." },
    ],
  });
}

export type RunResult = { checked: number; called: number; skipped: number; pendingNoNumber: number; errors: number };

/** A reminder is tried at most this many times (the first call + one retry). */
export const MAX_REMINDER_ATTEMPTS = 2;
/** Minimum gap between two attempts. */
const RETRY_GAP_MS = 3 * 60 * 60_000;

/** Ended reasons / outcomes that mean nobody was reached. */
const unreached = (call: { outcome: string; durationSec: number }) => call.outcome === "missed" || call.outcome === "voicemail" || call.durationSec === 0;

/**
 * An outbound call ended (from the end-of-call report). If the person never
 * decided anything — the row still says the call is out — settle it:
 * - reminder: not reached → back to `pending` for one retry, then `no_answer`;
 *   reached but hung up without an answer → `no_answer`, no second call.
 * - waitlist offer: `no_answer`, and the slot goes to the next person waiting.
 */
export async function settleOutbound(ids: { apptId?: string | null; waitId?: string | null }, call: { id: string; outcome: string; durationSec: number }): Promise<string> {
  const supabase = createAdminClient();
  if (!supabase) return "no-db";

  if (ids.apptId) {
    const { data: appt } = await supabase.from("appointments").select("id, reminder_status, reminder_attempts, reminder_call_id").eq("id", ids.apptId).maybeSingle();
    if (!appt || appt.reminder_status !== "calling") return "already-settled";
    if (appt.reminder_call_id && appt.reminder_call_id !== call.id) return "other-call";
    const retry = unreached(call) && appt.reminder_attempts < MAX_REMINDER_ATTEMPTS;
    await supabase.from("appointments").update({ reminder_status: retry ? "pending" : "no_answer" }).eq("id", appt.id).eq("reminder_status", "calling");
    return retry ? "retry-later" : "no-answer";
  }

  if (ids.waitId) {
    const { data: entry } = await supabase
      .from("waitlist")
      .select("id, status, offer_call_id, offered_slot, businesses(id, name, calendar_id, vapi_phone_number_id)")
      .eq("id", ids.waitId)
      .maybeSingle();
    if (!entry || entry.status !== "offered") return "already-settled";
    if (entry.offer_call_id && entry.offer_call_id !== call.id) return "other-call";
    await supabase.from("waitlist").update({ status: "no_answer" }).eq("id", entry.id).eq("status", "offered");
    const biz = (Array.isArray(entry.businesses) ? entry.businesses[0] : entry.businesses) as BizLite | null;
    const next = biz && entry.offered_slot ? await offerWaitlist(biz, new Date(entry.offered_slot)) : "nobody";
    return `no-answer; next: ${next}`;
  }
  return "nothing-to-settle";
}

/**
 * Calls whose end-of-call report never arrived: rows still `calling` /
 * `offered` half an hour later are settled from Vapi's own record.
 */
export async function sweepStaleCalls(now = new Date()): Promise<number> {
  const supabase = createAdminClient();
  if (!supabase) return 0;
  const before = new Date(now.getTime() - 30 * 60_000).toISOString();
  let settled = 0;

  const { data: appts } = await supabase.from("appointments").select("id, reminder_call_id").eq("reminder_status", "calling").lt("reminder_attempted_at", before).limit(50);
  for (const a of appts ?? []) {
    const call = a.reminder_call_id ? await getVapiCall(a.reminder_call_id) : null;
    // Unknown to Vapi or still running: don't guess.
    if (!call || call.status !== "ended") continue;
    await settleOutbound({ apptId: a.id }, call);
    settled++;
  }

  const { data: waits } = await supabase.from("waitlist").select("id, offer_call_id").eq("status", "offered").not("offer_call_id", "is", null).limit(50);
  for (const w of waits ?? []) {
    const call = await getVapiCall(w.offer_call_id as string);
    if (!call || call.status !== "ended") continue;
    await settleOutbound({ waitId: w.id }, call);
    settled++;
  }
  return settled;
}

/**
 * Slots that opened while nobody could be called (a cancellation at night, an
 * event the owner deleted by hand): for every day someone is waiting for,
 * offer that day's first free slot to the first person in line. One offer per
 * business and day per run, and none while an earlier offer is unanswered.
 */
export async function offerOpenSlots(now = new Date()): Promise<number> {
  const supabase = createAdminClient();
  if (!supabase || !withinCallHours(now)) return 0;
  const { data: rows } = await supabase
    .from("waitlist")
    .select("business_id, wanted_date, status, businesses(id, name, calendar_id, vapi_phone_number_id, appointment_minutes, open_days, open_time, close_time)")
    .in("status", ["waiting", "offered"])
    .gte("wanted_date", ymd(now))
    .limit(500);

  type Row = NonNullable<typeof rows>[number];
  const days = new Map<string, { row: Row; offered: boolean; waiting: boolean }>();
  for (const r of rows ?? []) {
    const key = `${r.business_id}|${r.wanted_date}`;
    const d = days.get(key) ?? { row: r, offered: false, waiting: false };
    if (r.status === "offered") d.offered = true;
    else d.waiting = true;
    days.set(key, d);
  }

  let offers = 0;
  for (const { row, offered, waiting } of days.values()) {
    if (offered || !waiting) continue;
    const biz = (Array.isArray(row.businesses) ? row.businesses[0] : row.businesses) as
      | (BizLite & { appointment_minutes: number; open_days: number[]; open_time: string; close_time: string })
      | null;
    if (!biz?.calendar_id) continue;
    const free = await freeSlots(biz.calendar_id, row.wanted_date, { openDays: biz.open_days, openTime: biz.open_time, closeTime: biz.close_time, slotMinutes: biz.appointment_minutes });
    const first = free?.find((t) => at(row.wanted_date, t).getTime() > now.getTime() + 60 * 60_000);
    if (!first) continue;
    if ((await offerWaitlist(biz, at(row.wanted_date, first))) === "offered") offers++;
  }
  return offers;
}

/**
 * Reminder calls for tomorrow's consented bookings. Runs twice a day: the
 * second run retries people the first one couldn't reach. Safe to re-run —
 * only rows still `pending` with attempts left are touched.
 */
export async function runReminders(now = new Date()): Promise<RunResult> {
  const result: RunResult = { checked: 0, called: 0, skipped: 0, pendingNoNumber: 0, errors: 0 };
  const supabase = createAdminClient();
  if (!supabase) return result;

  const tomorrow = ymd(new Date(now.getTime() + 86_400_000));
  const { data: rows } = await supabase
    .from("appointments")
    .select("id, business_id, calendar_event_id, starts_at, customer_name, customer_phone, service, reminder_attempts, reminder_attempted_at, businesses(id, name, calendar_id, vapi_phone_number_id)")
    .eq("status", "booked")
    .eq("reminder_consent", true)
    .eq("reminder_status", "pending")
    .lt("reminder_attempts", MAX_REMINDER_ATTEMPTS)
    .gte("starts_at", at(tomorrow, "00:00").toISOString())
    .lte("starts_at", at(tomorrow, "23:59").toISOString());

  for (const r of rows ?? []) {
    // A retry waits a few hours after the first attempt.
    if (r.reminder_attempted_at && now.getTime() - Date.parse(r.reminder_attempted_at) < RETRY_GAP_MS) continue;
    result.checked++;
    const biz = (Array.isArray(r.businesses) ? r.businesses[0] : r.businesses) as BizLite | null;
    if (!biz || !r.customer_phone) {
      await supabase.from("appointments").update({ reminder_status: "skipped" }).eq("id", r.id);
      result.skipped++;
      continue;
    }
    // The owner may have deleted or moved the event by hand.
    if (biz.calendar_id && r.calendar_event_id && (await eventGone(biz.calendar_id, r.calendar_event_id))) {
      await supabase.from("appointments").update({ reminder_status: "skipped", status: "cancelled" }).eq("id", r.id);
      result.skipped++;
      continue;
    }
    if (!lineFor(biz) || !withinCallHours(now)) {
      result.pendingNoNumber++;
      continue;
    }
    const call = await startOutboundCall({ assistant: reminderAssistant(biz, r), customerNumber: r.customer_phone, customerName: r.customer_name, phoneNumberId: lineFor(biz) });
    if (call.error || !call.id) {
      // Couldn't even place the call: leave one retry, then give up.
      const attempts = r.reminder_attempts + 1;
      await supabase
        .from("appointments")
        .update({ reminder_status: attempts < MAX_REMINDER_ATTEMPTS ? "pending" : "failed", reminder_attempts: attempts, reminder_attempted_at: now.toISOString() })
        .eq("id", r.id);
      result.errors++;
      continue;
    }
    await supabase
      .from("appointments")
      .update({ reminder_status: "calling", reminder_call_id: call.id, reminder_attempts: r.reminder_attempts + 1, reminder_attempted_at: now.toISOString() })
      .eq("id", r.id);
    result.called++;
  }
  return result;
}

/**
 * A slot opened (cancellation): call the first consenting person waiting for
 * that day. Returns what happened, for logs/tests.
 */
export async function offerWaitlist(biz: BizLite, slot: Date): Promise<"offered" | "nobody" | "no-number" | "outside-hours" | "failed"> {
  const supabase = createAdminClient();
  if (!supabase) return "failed";
  if (slot.getTime() < Date.now() + 60 * 60_000) return "nobody"; // too soon to be useful

  const { data: entry } = await supabase
    .from("waitlist")
    .select("id, customer_name, customer_phone")
    .eq("business_id", biz.id)
    .eq("wanted_date", ymd(slot))
    .eq("status", "waiting")
    .eq("call_consent", true)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!entry) return "nobody";
  if (!lineFor(biz)) return "no-number";
  if (!withinCallHours()) return "outside-hours";

  const call = await startOutboundCall({ assistant: waitlistOfferAssistant(biz, entry, slot), customerNumber: entry.customer_phone, customerName: entry.customer_name, phoneNumberId: lineFor(biz) });
  if (call.error || !call.id) return "failed";
  await supabase.from("waitlist").update({ status: "offered", offer_call_id: call.id, offered_slot: slot.toISOString() }).eq("id", entry.id);
  return "offered";
}

