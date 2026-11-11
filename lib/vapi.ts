import { connection } from "next/server";
import { callClock, formatDuration, waveFor, type CallFlags, type CallKind, type CallRow, type Outcome, type Turn } from "@/lib/calls";

/**
 * Vapi (https://docs.vapi.ai) — server-side helpers (never import from a
 * client component). Call history lives in our own `calls` table
 * (lib/call-store.ts), filled by /api/vapi/webhook; this file maps Vapi's
 * call object to that shape, reads the assistant and places outbound calls.
 */
const VAPI_API = "https://api.vapi.ai";

export const isVapiConfigured = Boolean(process.env.VAPI_API_KEY);

/** Cache lifetime of assistant config, in seconds. */
const CONFIG_TTL = 300;

/** Cache tag for one assistant's config — expired with updateTag() after an edit. */
export const assistantTag = (id: string) => `vapi-assistant-${id}`;

function headers(key: string) {
  return { Authorization: `Bearer ${key}`, "User-Agent": "solenne-app", "Content-Type": "application/json" };
}

/**
 * Cached GET. Vapi responses are cached briefly (Next data cache, shared across
 * requests; the cache key includes the path, so per-assistant reads never mix):
 * calls for a few seconds so new calls show up almost immediately, assistant
 * config for a few minutes. A fresh /call request alone takes ~1s.
 */
async function vapi<T>(path: string, revalidate: number, tags: string[] = []): Promise<T | null> {
  const key = process.env.VAPI_API_KEY;
  if (!key) return null;
  // Render per request (not at build time); the fetch itself is cached.
  await connection();
  try {
    const res = await fetch(`${VAPI_API}${path}`, { headers: headers(key), next: { revalidate, tags } });
    if (!res.ok) {
      console.error(`[vapi] ${path} → ${res.status}`);
      return null;
    }
    return (await res.json()) as T;
  } catch (err) {
    console.error(`[vapi] ${path} failed`, err);
    return null;
  }
}

/** Uncached write (POST/PATCH). Returns the parsed body, or an error message. */
async function vapiWrite<T>(method: "POST" | "PATCH", path: string, body: unknown): Promise<{ data?: T; error?: string }> {
  const key = process.env.VAPI_API_KEY;
  if (!key) return { error: "VAPI_API_KEY is not set" };
  try {
    const res = await fetch(`${VAPI_API}${path}`, { method, headers: headers(key), body: JSON.stringify(body), cache: "no-store" });
    const text = await res.text();
    if (!res.ok) {
      console.error(`[vapi] ${method} ${path} → ${res.status} ${text.slice(0, 300)}`);
      return { error: `Vapi ${res.status}` };
    }
    return { data: JSON.parse(text) as T };
  } catch (err) {
    console.error(`[vapi] ${method} ${path} failed`, err);
    return { error: "Vapi unreachable" };
  }
}

/* The subset of Vapi's Call / Assistant objects we read. */
interface VapiMessage {
  role: string;
  message?: string;
  secondsFromStart?: number;
}
export interface VapiCall {
  id: string;
  type?: string;
  status?: string;
  cost?: number;
  assistantId?: string;
  createdAt?: string;
  startedAt?: string;
  endedAt?: string;
  endedReason?: string;
  customer?: { number?: string; name?: string };
  analysis?: { summary?: string; successEvaluation?: string | number | boolean | null; structuredData?: Record<string, unknown> | null };
  artifact?: { messages?: VapiMessage[]; recordingUrl?: string };
  messages?: VapiMessage[];
  recordingUrl?: string;
}
interface VapiAssistant {
  id: string;
  name?: string;
  firstMessage?: string;
  createdAt?: string;
  updatedAt?: string;
  voice?: { provider?: string; voiceId?: string };
  transcriber?: { provider?: string; model?: string; language?: string };
  model?: { provider?: string; model?: string; messages?: { role: string; content: string }[] };
}
interface VapiPhoneNumber {
  id: string;
  number?: string;
  assistantId?: string;
  status?: string;
}

/** The assistant as the cockpit shows it. */
export interface AssistantInfo {
  id: string;
  name: string;
  firstMessage: string;
  voice: string;
  language: string;
  model: string;
  prompt: string;
  updatedAt?: string;
  phoneNumbers: string[];
}

function outcomeOf(c: VapiCall): Outcome {
  const r = c.endedReason ?? "";
  if (c.status && c.status !== "ended") return "resolved";
  if (!c.startedAt || /did-not-answer|no-answer|busy|failed|error/.test(r)) return "missed";
  if (/voicemail/.test(r)) return "voicemail";
  if (/forwarded|transfer/.test(r)) return "transferred";
  if (c.analysis?.structuredData?.appointment_requested === true) return "booked";
  return "resolved";
}

/** 1–10 quality score from the assistant's success evaluation (NumericScale rubric). */
function scoreOf(c: VapiCall): number | undefined {
  const v = c.analysis?.successEvaluation;
  const n = typeof v === "number" ? v : typeof v === "string" ? Number.parseFloat(v) : Number.NaN;
  return Number.isFinite(n) && n >= 0 && n <= 10 ? n : undefined;
}

/** Attention flags extracted after the call (structured data). */
function flagsOf(c: VapiCall): CallFlags {
  const d = c.analysis?.structuredData ?? {};
  return {
    urgent: d.urgent === true,
    complaint: d.complaint === true,
    wantsHuman: d.wants_human === true,
  };
}

/** Questions the assistant couldn't answer, as extracted after the call. */
function unansweredOf(c: VapiCall): string[] {
  const v = c.analysis?.structuredData?.unanswered_questions;
  return Array.isArray(v) ? v.filter((q): q is string => typeof q === "string" && q.trim().length > 0).map((q) => q.trim()) : [];
}

/**
 * Maps a Vapi call to the cockpit's row. `kind` is only known to the caller
 * for our outbound calls; otherwise it follows the call type.
 */
export function toRow(c: VapiCall, kind?: CallKind): CallRow {
  const durationSec =
    c.startedAt && c.endedAt
      ? Math.max(0, Math.round((Date.parse(c.endedAt) - Date.parse(c.startedAt)) / 1000))
      : 0;

  const messages = c.artifact?.messages ?? c.messages ?? [];
  const transcript: Turn[] = messages
    .filter((m) => (m.role === "bot" || m.role === "assistant" || m.role === "user") && m.message)
    .map((m) => ({
      who: m.role === "user" ? "caller" : "agent",
      at: Math.round(m.secondsFromStart ?? 0),
      text: { tr: m.message!, en: m.message! },
    }));

  const isWeb = c.type === "webCall";
  const at = new Date(c.startedAt ?? c.createdAt ?? Date.now());
  const caller = c.customer?.name || c.customer?.number || (isWeb ? "Web" : "Unknown");
  const summary = c.analysis?.summary ?? "";

  return {
    id: c.id,
    caller,
    number: c.customer?.number ?? (isWeb ? "web" : "—"),
    agentId: c.assistantId ?? "",
    kind: kind ?? (isWeb ? "web" : c.type === "outboundPhoneCall" ? "reminder" : "inbound"),
    endedReason: c.endedReason,
    startedAt: at.toISOString(),
    ...callClock(at),
    duration: formatDuration(durationSec),
    durationSec,
    status: c.status ?? "ended",
    outcome: outcomeOf(c),
    sentiment: "neutral",
    wave: waveFor(c.id),
    summary: { tr: summary, en: summary },
    actions: [],
    transcript,
    recordingUrl: c.artifact?.recordingUrl ?? c.recordingUrl,
    cost: c.cost,
    score: scoreOf(c),
    flags: flagsOf(c),
    unanswered: unansweredOf(c),
  };
}

/** One call exactly as Vapi returns it, uncached — null when unavailable. */
export async function fetchVapiCall(id: string): Promise<VapiCall | null> {
  const key = process.env.VAPI_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch(`${VAPI_API}/call/${id}`, { headers: headers(key), cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as VapiCall;
  } catch {
    return null;
  }
}

/** One call as a cockpit row, uncached. */
export async function getVapiCall(id: string, kind?: CallKind): Promise<CallRow | null> {
  const c = await fetchVapiCall(id);
  return c ? toRow(c, kind) : null;
}

/** One assistant's calls as Vapi returns them, uncached (history import). Vapi only serves its plan's window. */
export async function listVapiCalls(assistantId: string, limit = 1000): Promise<VapiCall[] | null> {
  const key = process.env.VAPI_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch(`${VAPI_API}/call?${new URLSearchParams({ assistantId, limit: String(limit) })}`, { headers: headers(key), cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as VapiCall[];
  } catch {
    return null;
  }
}

/** One assistant's full config as Vapi returns it, uncached (backups). */
export async function fetchVapiAssistantRaw(id: string): Promise<Record<string, unknown> | null> {
  const key = process.env.VAPI_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch(`${VAPI_API}/assistant/${id}`, { headers: headers(key), cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** One assistant with its phone numbers — null when unavailable. */
export async function getVapiAssistant(id: string): Promise<AssistantInfo | null> {
  const [a, numbers] = await Promise.all([
    vapi<VapiAssistant>(`/assistant/${id}`, CONFIG_TTL, [assistantTag(id)]),
    vapi<VapiPhoneNumber[]>("/phone-number", CONFIG_TTL),
  ]);
  if (!a) return null;
  return {
    id: a.id,
    name: a.name ?? "—",
    firstMessage: a.firstMessage ?? "",
    voice: [a.voice?.voiceId, a.voice?.provider].filter(Boolean).join(" · "),
    language: [a.transcriber?.language?.toUpperCase(), a.transcriber?.provider].filter(Boolean).join(" · "),
    model: [a.model?.model, a.model?.provider].filter(Boolean).join(" · "),
    prompt: a.model?.messages?.find((m) => m.role === "system")?.content ?? "",
    updatedAt: a.updatedAt,
    phoneNumbers: (numbers ?? []).filter((n) => n.assistantId === a.id && n.number).map((n) => n.number!),
  };
}

/** Creates an assistant; returns its id. */
export async function createVapiAssistant(config: Record<string, unknown>) {
  const res = await vapiWrite<{ id: string }>("POST", "/assistant", config);
  return { id: res.data?.id, error: res.error };
}

/** Updates an assistant in place. */
export async function updateVapiAssistant(id: string, config: Record<string, unknown>) {
  const res = await vapiWrite<{ id: string }>("PATCH", `/assistant/${id}`, config);
  return { error: res.error };
}

/** Phone number used for outbound calls (reminders, waitlist). Must be able to dial Turkey (e.g. an imported +90 SIP number). */
export const outboundPhoneNumberId = () => process.env.VAPI_OUTBOUND_PHONE_NUMBER_ID || null;

/** Places an outbound call with an inline (transient) assistant. Returns the call id. */
export async function startOutboundCall(opts: { assistant: Record<string, unknown>; customerNumber: string; customerName?: string; phoneNumberId?: string | null }) {
  const phoneNumberId = opts.phoneNumberId || outboundPhoneNumberId();
  if (!phoneNumberId) return { error: "no-outbound-number" as const };
  const res = await vapiWrite<{ id: string }>("POST", "/call", {
    phoneNumberId,
    customer: { number: opts.customerNumber, ...(opts.customerName ? { name: opts.customerName } : {}) },
    assistant: opts.assistant,
  });
  return { id: res.data?.id, error: res.error };
}
