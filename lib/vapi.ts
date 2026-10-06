import type { CallRow, Outcome, Turn } from "@/lib/demo/data";

/**
 * Vapi (https://docs.vapi.ai) — server-side helpers (never import from a client component). With VAPI_API_KEY in
 * .env.local the call log reads real calls; without it callers fall back to
 * demo data (these functions return null).
 */
const VAPI_API = "https://api.vapi.ai";

export const isVapiConfigured = Boolean(process.env.VAPI_API_KEY);

async function vapi<T>(path: string): Promise<T | null> {
  const key = process.env.VAPI_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch(`${VAPI_API}${path}`, {
      headers: { Authorization: `Bearer ${key}`, "User-Agent": "solenne-app" },
      cache: "no-store",
    });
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

/* The subset of Vapi's Call / Assistant objects we read. */
interface VapiMessage {
  role: string;
  message?: string;
  secondsFromStart?: number;
}
interface VapiCall {
  id: string;
  type?: string;
  assistantId?: string;
  createdAt: string;
  startedAt?: string;
  endedAt?: string;
  endedReason?: string;
  customer?: { number?: string; name?: string };
  analysis?: { summary?: string };
  artifact?: { messages?: VapiMessage[]; recordingUrl?: string };
  messages?: VapiMessage[];
  recordingUrl?: string;
}
interface VapiAssistant {
  id: string;
  name?: string;
}

const TIME_ZONE = "Europe/Istanbul";

function outcomeOf(c: VapiCall): Outcome {
  const r = c.endedReason ?? "";
  if (!c.startedAt || /did-not-answer|no-answer|busy|failed|error/.test(r)) return "missed";
  if (/voicemail/.test(r)) return "voicemail";
  if (/forwarded|transfer/.test(r)) return "transferred";
  return "resolved";
}

/** Deterministic mini-waveform so each call keeps the same shape between renders. */
function waveFor(id: string): number[] {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return Array.from({ length: 13 }, (_, i) => 0.3 + (((h >> (i % 24)) ^ (i * 7)) % 7) / 10);
}

function formatDuration(sec: number) {
  return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
}

function toRow(c: VapiCall): CallRow {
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
  const caller = c.customer?.name || c.customer?.number || (isWeb ? "Web" : "Unknown");
  const summary = c.analysis?.summary ?? "";

  return {
    id: c.id,
    caller,
    number: c.customer?.number ?? (isWeb ? "web" : "—"),
    agentId: c.assistantId ?? "",
    time: new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE }).format(
      new Date(c.startedAt ?? c.createdAt),
    ),
    date: new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", timeZone: TIME_ZONE }).format(
      new Date(c.startedAt ?? c.createdAt),
    ),
    duration: formatDuration(durationSec),
    durationSec,
    outcome: outcomeOf(c),
    sentiment: "neutral",
    wave: waveFor(c.id),
    summary: { tr: summary, en: summary },
    actions: [],
    transcript,
    recordingUrl: c.artifact?.recordingUrl ?? c.recordingUrl,
  };
}

/**
 * Most recent calls from Vapi, newest first — null when Vapi isn't configured
 * or unreachable. Scoped to VAPI_ASSISTANT_ID when set, so other assistants on
 * the same Vapi account don't leak into this app's log.
 */
export async function getVapiCalls(limit = 100): Promise<CallRow[] | null> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (process.env.VAPI_ASSISTANT_ID) params.set("assistantId", process.env.VAPI_ASSISTANT_ID);
  const calls = await vapi<VapiCall[]>(`/call?${params}`);
  return calls ? calls.map(toRow) : null;
}

/** Assistant id → display name, for labelling the call log. */
export async function getVapiAssistantNames(): Promise<Record<string, string>> {
  const list = await vapi<VapiAssistant[]>("/assistant");
  return Object.fromEntries((list ?? []).map((a) => [a.id, a.name ?? "—"]));
}
