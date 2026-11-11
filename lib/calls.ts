/**
 * Call-log types and labels shared by the cockpit (dashboard, calls page) and
 * the Vapi mapper in lib/vapi.ts. Labels are bilingual ({ tr, en }).
 */
import type { L } from "@/lib/i18n/config";

export type Outcome = "booked" | "transferred" | "voicemail" | "resolved" | "missed";
export type Sentiment = "positive" | "neutral" | "negative";

export const OUTCOME_KEYS: Outcome[] = ["booked", "resolved", "transferred", "voicemail", "missed"];

export const OUTCOME_LABEL: Record<Outcome, L> = {
  booked: { tr: "Randevu", en: "Booked" },
  transferred: { tr: "Transfer", en: "Transferred" },
  voicemail: { tr: "Sesli mesaj", en: "Voicemail" },
  resolved: { tr: "Tamamlandı", en: "Completed" },
  missed: { tr: "Kaçırıldı", en: "Missed" },
};

/** CSS var per outcome — drives the outcome pills + donut. */
export const OUTCOME_TINT: Record<Outcome, string> = {
  booked: "var(--color-booked)",
  resolved: "var(--color-violet)",
  transferred: "var(--color-transfer)",
  voicemail: "var(--color-voicemail)",
  missed: "var(--color-missed)",
};

export const SENTIMENT_LABEL: Record<Sentiment, L> = {
  positive: { tr: "Olumlu", en: "Positive" },
  neutral: { tr: "Nötr", en: "Neutral" },
  negative: { tr: "Olumsuz", en: "Negative" },
};

/** What a call was: an inbound phone call, a browser test call, or one of our outbound calls. */
export type CallKind = "inbound" | "web" | "reminder" | "waitlist_offer";

export const KIND_KEYS: CallKind[] = ["inbound", "reminder", "waitlist_offer", "web"];

export const KIND_LABEL: Record<CallKind, L> = {
  inbound: { tr: "Gelen", en: "Inbound" },
  web: { tr: "Web", en: "Web" },
  reminder: { tr: "Hatırlatma", en: "Reminder" },
  waitlist_offer: { tr: "Bekleme teklifi", en: "Waitlist offer" },
};

/** Calls a customer made to the business (not our own outbound calls). */
export const isInbound = (c: Pick<CallRow, "kind">) => c.kind === "inbound" || c.kind === "web";

export interface Turn {
  who: "agent" | "caller";
  /** seconds offset into the call */
  at: number;
  text: L;
}

export interface CallRow {
  id: string;
  caller: string;
  number: string;
  agentId: string;
  kind: CallKind;
  /** why Vapi says the call ended (e.g. customer-did-not-answer) */
  endedReason?: string;
  /** ISO timestamp the call started (or was created) */
  startedAt: string;
  time: string;        // HH:MM (Europe/Istanbul)
  date: string;        // DD.MM (Europe/Istanbul)
  duration: string;    // M:SS
  durationSec: number;
  /** Vapi call status — queued | ringing | in-progress | forwarding | ended */
  status: string;
  outcome: Outcome;
  sentiment: Sentiment;
  /** waveform amplitude samples (0..1) for the mini-viz */
  wave: number[];
  summary: L;
  actions: L[];
  transcript: Turn[];
  /** call recording — the drawer plays it when present */
  recordingUrl?: string;
  /** what the call cost on Vapi, in USD */
  cost?: number;
  /** 1–10 quality score from Vapi's post-call evaluation */
  score?: number;
  /** attention flags extracted after the call */
  flags?: CallFlags;
  /** questions the assistant couldn't answer (knowledge gaps) */
  unanswered?: string[];
}

export interface CallFlags {
  urgent: boolean;
  complaint: boolean;
  wantsHuman: boolean;
}

/** True when a call needs the owner's attention. */
export const needsAttention = (c: Pick<CallRow, "flags">) =>
  Boolean(c.flags && (c.flags.urgent || c.flags.complaint || c.flags.wantsHuman));

export const LIVE_STATUSES = ["queued", "ringing", "in-progress", "forwarding"];

export const CALL_TZ = "Europe/Istanbul";

/** Deterministic mini-waveform so each call keeps the same shape between renders. */
export function waveFor(id: string): number[] {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return Array.from({ length: 13 }, (_, i) => 0.3 + (((h >> (i % 24)) ^ (i * 7)) % 7) / 10);
}

export function formatDuration(sec: number) {
  return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
}

/** "HH:MM" and "DD.MM" (Istanbul) for a call's start. */
export function callClock(at: Date) {
  return {
    time: new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: CALL_TZ }).format(at),
    date: new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", timeZone: CALL_TZ }).format(at).replace(/\//g, "."),
  };
}
