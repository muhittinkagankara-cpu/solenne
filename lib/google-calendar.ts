/**
 * Google Calendar via Solenne's service account (server-only). A business
 * shares its calendar with `serviceAccountEmail()` ("make changes to events");
 * we then read busy times and insert bookings. Auth is a self-signed JWT
 * exchanged for an access token — no Google SDK needed.
 */
import { createSign } from "node:crypto";

interface ServiceAccount {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

function serviceAccount(): ServiceAccount | null {
  const b64 = process.env.GOOGLE_SERVICE_ACCOUNT_JSON_B64;
  if (!b64) return null;
  try {
    return JSON.parse(Buffer.from(b64, "base64").toString("utf8")) as ServiceAccount;
  } catch {
    console.error("[gcal] GOOGLE_SERVICE_ACCOUNT_JSON_B64 is not valid base64 JSON");
    return null;
  }
}

/** The address businesses share their calendar with. */
export function serviceAccountEmail(): string | null {
  return serviceAccount()?.client_email ?? null;
}

let cached: { token: string; exp: number } | null = null;

async function accessToken(): Promise<string | null> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const sa = serviceAccount();
  if (!sa) return null;

  const now = Math.floor(Date.now() / 1000);
  const tokenUri = sa.token_uri ?? "https://oauth2.googleapis.com/token";
  const b64url = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = `${b64url({ alg: "RS256", typ: "JWT" })}.${b64url({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/calendar",
    aud: tokenUri,
    iat: now,
    exp: now + 3600,
  })}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign(sa.private_key).toString("base64url");

  const res = await fetch(tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${signature}` }),
    cache: "no-store",
  });
  if (!res.ok) {
    console.error("[gcal] token exchange failed", res.status, (await res.text()).slice(0, 200));
    return null;
  }
  const data = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: data.access_token, exp: Date.now() + data.expires_in * 1000 };
  return data.access_token;
}

async function gcal<T>(path: string, init: { method: string; body?: unknown }): Promise<{ data?: T; status: number }> {
  const token = await accessToken();
  if (!token) return { status: 0 };
  const res = await fetch(`https://www.googleapis.com/calendar/v3${path}`, {
    method: init.method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const text = await res.text();
  if (!res.ok) console.error(`[gcal] ${init.method} ${path} → ${res.status} ${text.slice(0, 200)}`);
  return { status: res.status, data: res.ok && text ? (JSON.parse(text) as T) : undefined };
}

/* ── Time helpers. Turkey is UTC+3 all year (no DST since 2016). ─────────── */
export const TZ = "Europe/Istanbul";
const OFFSET = "+03:00";

/** "YYYY-MM-DD" + "HH:MM" (Istanbul) → Date */
export const at = (date: string, hhmm: string) => new Date(`${date}T${hhmm}:00${OFFSET}`);

/** Today's date in Istanbul, "YYYY-MM-DD". */
export const todayIstanbul = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());

/** ISO weekday (1 = Monday … 7 = Sunday) of an Istanbul date. */
export function isoWeekday(date: string) {
  const d = new Date(`${date}T12:00:00${OFFSET}`).getUTCDay();
  return d === 0 ? 7 : d;
}

const TR_DAYS = ["", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
export const trWeekday = (date: string) => TR_DAYS[isoWeekday(date)];

const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const toHHMM = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/* ── Calendar operations ────────────────────────────────────────────────── */

/** Busy intervals of one calendar in a window; `null` if we can't read it (not shared / wrong id). */
export async function busyTimes(calendarId: string, from: Date, to: Date): Promise<{ start: Date; end: Date }[] | null> {
  const { data } = await gcal<{ calendars: Record<string, { busy?: { start: string; end: string }[]; errors?: unknown[] }> }>("/freeBusy", {
    method: "POST",
    body: { timeMin: from.toISOString(), timeMax: to.toISOString(), timeZone: TZ, items: [{ id: calendarId }] },
  });
  const cal = data?.calendars?.[calendarId];
  if (!cal || (cal.errors && cal.errors.length > 0)) return null;
  return (cal.busy ?? []).map((b) => ({ start: new Date(b.start), end: new Date(b.end) }));
}

/** Can we read *and write* this calendar? Reads events (needs sharing) — writes are checked on first booking. */
export async function canAccessCalendar(calendarId: string): Promise<boolean> {
  const { status } = await gcal(`/calendars/${encodeURIComponent(calendarId)}/events?maxResults=1`, { method: "GET" });
  return status === 200;
}

export interface Hours {
  openDays: number[];
  openTime: string;
  closeTime: string;
  slotMinutes: number;
}

/** Free slot start times ("HH:MM") on a date; `null` if the calendar can't be read. */
export async function freeSlots(calendarId: string, date: string, hours: Hours): Promise<string[] | null> {
  if (!hours.openDays.includes(isoWeekday(date))) return [];
  const open = toMin(hours.openTime);
  const close = toMin(hours.closeTime);
  const busy = await busyTimes(calendarId, at(date, hours.openTime), at(date, hours.closeTime));
  if (busy === null) return null;

  const earliest = Date.now() + 30 * 60_000; // no bookings in the next 30 minutes
  const slots: string[] = [];
  for (let m = open; m + hours.slotMinutes <= close; m += hours.slotMinutes) {
    const start = at(date, toHHMM(m));
    const end = new Date(start.getTime() + hours.slotMinutes * 60_000);
    if (start.getTime() < earliest) continue;
    if (busy.some((b) => b.start < end && b.end > start)) continue;
    slots.push(toHHMM(m));
  }
  return slots;
}

/**
 * Is `time` on `date` a bookable start: an open day, inside opening hours, on
 * the slot grid and not in the next 30 minutes? Says nothing about the calendar.
 */
export function slotInHours(date: string, time: string, hours: Hours): boolean {
  if (!hours.openDays.includes(isoWeekday(date))) return false;
  const m = toMin(time);
  const open = toMin(hours.openTime);
  if (m < open || m + hours.slotMinutes > toMin(hours.closeTime)) return false;
  if ((m - open) % hours.slotMinutes !== 0) return false;
  return at(date, time).getTime() >= Date.now() + 30 * 60_000;
}

/**
 * Is the calendar free between `start` and `end` right now? `null` if it can't
 * be read. `ignore` is the caller's own appointment being moved: busy time
 * that lies inside it doesn't count.
 */
export async function isFree(calendarId: string, start: Date, end: Date, ignore?: { start: Date; end: Date }): Promise<boolean | null> {
  const busy = await busyTimes(calendarId, start, end);
  if (busy === null) return null;
  return busy.every((b) => {
    if (!(b.start < end && b.end > start)) return true;
    if (!ignore) return false;
    const from = Math.max(b.start.getTime(), start.getTime());
    const to = Math.min(b.end.getTime(), end.getTime());
    return from >= ignore.start.getTime() && to <= ignore.end.getTime();
  });
}

/** Moves an existing event to a new time; false on failure. */
export async function moveEvent(calendarId: string, eventId: string, start: Date, end: Date): Promise<boolean> {
  const { status } = await gcal(`/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`, {
    method: "PATCH",
    body: { start: { dateTime: start.toISOString(), timeZone: TZ }, end: { dateTime: end.toISOString(), timeZone: TZ } },
  });
  return status === 200;
}

/** Inserts a booking; returns the event id, or null on failure. */
export async function createBooking(
  calendarId: string,
  b: { date: string; time: string; minutes: number; title: string; description: string },
): Promise<string | null> {
  const start = at(b.date, b.time);
  const end = new Date(start.getTime() + b.minutes * 60_000);
  const { data } = await gcal<{ id: string }>(`/calendars/${encodeURIComponent(calendarId)}/events`, {
    method: "POST",
    body: {
      summary: b.title,
      description: b.description,
      start: { dateTime: start.toISOString(), timeZone: TZ },
      end: { dateTime: end.toISOString(), timeZone: TZ },
    },
  });
  return data?.id ?? null;
}

export interface CalendarEvent {
  id: string;
  summary?: string;
  description?: string;
  start: Date;
}

/** Events in a window, optionally full-text filtered (`q`). Used for reminders and cleanup. */
export async function listEvents(calendarId: string, from: Date, to: Date, q?: string): Promise<CalendarEvent[] | null> {
  const params = new URLSearchParams({ timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "250" });
  if (q) params.set("q", q);
  const { data } = await gcal<{ items?: { id: string; summary?: string; description?: string; start?: { dateTime?: string } }[] }>(
    `/calendars/${encodeURIComponent(calendarId)}/events?${params}`,
    { method: "GET" },
  );
  if (!data) return null;
  return (data.items ?? [])
    .filter((e) => e.start?.dateTime)
    .map((e) => ({ id: e.id, summary: e.summary, description: e.description, start: new Date(e.start!.dateTime!) }));
}

/** Does this event still exist (and isn't cancelled)? */
export async function eventExists(calendarId: string, eventId: string): Promise<boolean> {
  const { data } = await gcal<{ status?: string }>(`/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`, { method: "GET" });
  return Boolean(data && data.status !== "cancelled");
}

/**
 * Is this event definitely gone (deleted or cancelled)? False when Google
 * can't be reached — an outage must never look like a deleted event.
 */
export async function eventGone(calendarId: string, eventId: string): Promise<boolean> {
  const { data, status } = await gcal<{ status?: string }>(`/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`, { method: "GET" });
  return status === 404 || status === 410 || data?.status === "cancelled";
}

/** Deletes an event (used by tests / cancellations). */
export async function deleteEvent(calendarId: string, eventId: string) {
  const { status } = await gcal(`/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`, { method: "DELETE" });
  return status === 204 || status === 200;
}
