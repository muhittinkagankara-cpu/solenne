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
import { at, eventExists, trWeekday, TZ } from "@/lib/google-calendar";
import { createAdminClient } from "@/lib/supabase/admin";
import { outboundPhoneNumberId, startOutboundCall } from "@/lib/vapi";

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
  const businessQuery = opts.query.split("&")[0]; // "b=<id>"
  return {
    // end-of-call report → usage is counted against the business
    ...(report ? { server: { ...report, url: `${report.url}?${businessQuery}&dir=outbound` }, serverMessages: ["end-of-call-report"] } : {}),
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
    voicemailMessage: "",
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

/**
 * Daily job: reminder calls for tomorrow's consented bookings. Safe to re-run —
 * only rows still `pending` are touched.
 */
export async function runReminders(now = new Date()): Promise<RunResult> {
  const result: RunResult = { checked: 0, called: 0, skipped: 0, pendingNoNumber: 0, errors: 0 };
  const supabase = createAdminClient();
  if (!supabase) return result;

  const tomorrow = ymd(new Date(now.getTime() + 86_400_000));
  const { data: rows } = await supabase
    .from("appointments")
    .select("id, business_id, calendar_event_id, starts_at, customer_name, customer_phone, service, businesses(id, name, calendar_id, vapi_phone_number_id)")
    .eq("status", "booked")
    .eq("reminder_consent", true)
    .eq("reminder_status", "pending")
    .gte("starts_at", at(tomorrow, "00:00").toISOString())
    .lte("starts_at", at(tomorrow, "23:59").toISOString());

  for (const r of rows ?? []) {
    result.checked++;
    const biz = (Array.isArray(r.businesses) ? r.businesses[0] : r.businesses) as BizLite | null;
    if (!biz || !r.customer_phone) {
      await supabase.from("appointments").update({ reminder_status: "skipped" }).eq("id", r.id);
      result.skipped++;
      continue;
    }
    // The owner may have deleted or moved the event by hand.
    if (biz.calendar_id && r.calendar_event_id && !(await eventExists(biz.calendar_id, r.calendar_event_id))) {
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
      await supabase.from("appointments").update({ reminder_status: "failed", reminder_attempted_at: now.toISOString() }).eq("id", r.id);
      result.errors++;
      continue;
    }
    await supabase
      .from("appointments")
      .update({ reminder_status: "calling", reminder_call_id: call.id, reminder_attempted_at: now.toISOString() })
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

