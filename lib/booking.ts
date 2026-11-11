/**
 * Writing, moving and finding appointments (server-only). Used by the tools
 * the assistant calls mid-call.
 *
 * No double booking: the appointment row is inserted (or moved) first — the
 * database rejects a second booked row that overlaps it — then the calendar is
 * checked once more, and only then is the event written. Anything that fails
 * after the row was reserved rolls the row back.
 */
import { at, createBooking, eventGone, isFree, moveEvent } from "@/lib/google-calendar";
import { toE164TR } from "@/lib/phone";
import { createAdminClient } from "@/lib/supabase/admin";

/** Postgres exclusion-constraint violation: the slot overlaps another booked appointment. */
const OVERLAP = "23P01";

export type BookError = "taken" | "calendar" | "db";

export interface BookInput {
  businessId: string;
  calendarId: string;
  date: string;
  time: string;
  minutes: number;
  name: string;
  /** as given by the caller; stored normalised when it is a dialable number */
  phone: string | null;
  service: string | null;
  notes: string | null;
  reminderConsent: boolean;
  /** the call the booking (and the consent) was made in */
  callId: string | null;
  /** last line of the calendar event's description */
  source: string;
}

/** A reservation without a calendar event older than this was left behind by a failed request. */
const STALE_RESERVATION_MS = 2 * 60_000;

/**
 * Booked rows overlapping a window that no longer hold the slot for real: the
 * owner deleted the event in Google Calendar, or a request died between
 * reserving the row and writing the event. Without this the database would
 * keep such a slot blocked forever. Returns how many were cleared.
 */
async function clearGhosts(businessId: string, calendarId: string, start: Date, end: Date, exceptId?: string): Promise<number> {
  const supabase = createAdminClient();
  if (!supabase) return 0;
  const { data } = await supabase
    .from("appointments")
    .select("id, calendar_event_id, created_at")
    .eq("business_id", businessId)
    .eq("status", "booked")
    .lt("starts_at", end.toISOString())
    .gt("ends_at", start.toISOString());
  let cleared = 0;
  for (const r of data ?? []) {
    if (r.id === exceptId) continue;
    if (!r.calendar_event_id) {
      // an in-flight reservation of another call is left alone
      if (Date.now() - Date.parse(r.created_at as string) < STALE_RESERVATION_MS) continue;
      await supabase.from("appointments").delete().eq("id", r.id);
      cleared++;
    } else if (await eventGone(calendarId, r.calendar_event_id as string)) {
      await supabase.from("appointments").update({ status: "cancelled", reminder_status: "skipped" }).eq("id", r.id);
      cleared++;
    }
  }
  return cleared;
}

/** Books one slot. Returns the appointment id, or why it couldn't be booked. */
export async function bookSlot(b: BookInput): Promise<{ id?: string; error?: BookError }> {
  const supabase = createAdminClient();
  if (!supabase) return { error: "db" };
  const start = at(b.date, b.time);
  const end = new Date(start.getTime() + b.minutes * 60_000);
  const phone = toE164TR(b.phone);
  const consent = b.reminderConsent && Boolean(phone);

  // 1. Reserve the slot in the database.
  const reserve = () =>
    supabase
      .from("appointments")
      .insert({
        business_id: b.businessId,
        starts_at: start.toISOString(),
        ends_at: end.toISOString(),
        customer_name: b.name,
        customer_phone: phone ?? (b.phone || null),
        service: b.service,
        notes: b.notes,
        reminder_consent: consent,
        consent_call_id: consent ? b.callId : null,
        call_id: b.callId,
        reminder_status: consent ? "pending" : "skipped",
      })
      .select("id")
      .single();
  let { data: row, error } = await reserve();
  // The slot may be held by a row whose calendar event no longer exists; clear those and try once more.
  if (error?.code === OVERLAP && (await clearGhosts(b.businessId, b.calendarId, start, end)) > 0) ({ data: row, error } = await reserve());
  if (error || !row) {
    if (error?.code === OVERLAP) return { error: "taken" };
    console.error("[booking] reserve failed", error?.message);
    return { error: "db" };
  }
  const rowId = row.id as string;
  const release = () => supabase.from("appointments").delete().eq("id", rowId);

  // 2. Look at the calendar once more, right before writing to it.
  const free = await isFree(b.calendarId, start, end);
  if (!free) {
    await release();
    return { error: free === null ? "calendar" : "taken" };
  }

  // 3. Write the event.
  const eventId = await createBooking(b.calendarId, {
    date: b.date,
    time: b.time,
    minutes: b.minutes,
    title: `${b.service ? `${b.service} — ` : ""}${b.name}`,
    description: [
      `Ad: ${b.name}`,
      ...(b.phone ? [`Telefon: ${b.phone}`] : []),
      ...(b.service ? [`Hizmet: ${b.service}`] : []),
      ...(b.notes ? [`Not: ${b.notes}`] : []),
      `Hatırlatma araması izni: ${consent ? "evet" : "hayır"}`,
      "",
      b.source,
    ].join("\n"),
  });
  if (!eventId) {
    await release();
    return { error: "calendar" };
  }
  await supabase.from("appointments").update({ calendar_event_id: eventId }).eq("id", rowId);
  return { id: rowId };
}

export interface Appt {
  id: string;
  business_id: string;
  calendar_event_id: string | null;
  starts_at: string;
  ends_at: string;
  customer_name: string;
  service: string | null;
  reminder_consent: boolean;
}

/** Moves a booked appointment to a new start. Same order as bookSlot: database first, calendar re-check, then the event. */
export async function moveAppointment(appt: Appt, calendarId: string, date: string, time: string): Promise<{ ok?: true; error?: BookError }> {
  const supabase = createAdminClient();
  if (!supabase) return { error: "db" };
  const old = { start: new Date(appt.starts_at), end: new Date(appt.ends_at) };
  const start = at(date, time);
  const end = new Date(start.getTime() + (old.end.getTime() - old.start.getTime()));

  const move = () =>
    supabase
      .from("appointments")
      .update({
        starts_at: start.toISOString(),
        ends_at: end.toISOString(),
        // a new day means a new reminder
        reminder_status: appt.reminder_consent ? "pending" : "skipped",
        reminder_attempts: 0,
        reminder_call_id: null,
        reminder_attempted_at: null,
      })
      .eq("id", appt.id)
      .eq("status", "booked");
  let { error } = await move();
  if (error?.code === OVERLAP && (await clearGhosts(appt.business_id, calendarId, start, end, appt.id)) > 0) ({ error } = await move());
  if (error) {
    if (error.code === OVERLAP) return { error: "taken" };
    console.error("[booking] move failed", error.message);
    return { error: "db" };
  }
  const revert = () => supabase.from("appointments").update({ starts_at: appt.starts_at, ends_at: appt.ends_at }).eq("id", appt.id);

  const free = await isFree(calendarId, start, end, old);
  if (!free) {
    await revert();
    return { error: free === null ? "calendar" : "taken" };
  }
  if (appt.calendar_event_id && !(await moveEvent(calendarId, appt.calendar_event_id, start, end))) {
    await revert();
    return { error: "calendar" };
  }
  return { ok: true };
}

/* ── Caller verification ────────────────────────────────────────────────── */

/** Lower-case, Turkish letters folded to ASCII, punctuation dropped → name tokens. */
function nameTokens(name: string): string[] {
  return name
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

/**
 * Does the name the caller gave match the name on the booking? Every part of
 * the shorter name must appear in the other, and a full name on file needs at
 * least two matching parts — "Ayşe" alone doesn't unlock "Ayşe Yılmaz".
 */
export function namesMatch(given: string, onFile: string): boolean {
  const a = nameTokens(given);
  const b = nameTokens(onFile);
  if (a.length === 0 || b.length === 0) return false;
  const shared = a.filter((t) => b.includes(t)).length;
  return shared >= Math.min(2, b.length) && shared >= Math.min(a.length, b.length);
}

/**
 * The caller's own upcoming appointments — only those booked with the number
 * they are calling from *and* under the name they gave. An empty list means
 * "not verified"; callers must not learn whether a booking exists.
 */
export async function verifiedAppointments(businessId: string, callerNumber: string | null | undefined, givenName: string): Promise<Appt[]> {
  const phone = toE164TR(callerNumber);
  const supabase = createAdminClient();
  if (!phone || !givenName || !supabase) return [];
  const { data } = await supabase
    .from("appointments")
    .select("id, business_id, calendar_event_id, starts_at, ends_at, customer_name, service, reminder_consent")
    .eq("business_id", businessId)
    .eq("status", "booked")
    .eq("customer_phone", phone)
    .gt("starts_at", new Date().toISOString())
    .order("starts_at", { ascending: true })
    .limit(10);
  return ((data ?? []) as Appt[]).filter((a) => namesMatch(givenName, a.customer_name));
}
