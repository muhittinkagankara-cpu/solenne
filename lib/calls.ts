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
