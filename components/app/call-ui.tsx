"use client";

import { Icon } from "@/components/ui/icon";
import { KIND_LABEL, OUTCOME_LABEL, OUTCOME_TINT, isInbound, type CallRow, type Outcome } from "@/lib/calls";
import { cn } from "@/lib/utils";

/* Call-log pieces shared by the dashboard and the calls page. */

export function avatarInitials(name: string) {
  if (name === "Unknown" || name === "Incoming") return "?";
  if (name.startsWith("+")) return name.slice(-2);
  return name.split(" ").map((p) => p[0]).join("").slice(0, 2);
}

export function OutcomePill({ outcome, lang }: { outcome: Outcome; lang: "tr" | "en" }) {
  const tint = OUTCOME_TINT[outcome];
  return (
    <span
      className="inline-flex w-fit items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[10.5px] font-semibold"
      style={{ color: tint, background: `color-mix(in oklch, ${tint} 14%, transparent)` }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: tint }} />
      {OUTCOME_LABEL[outcome][lang]}
    </span>
  );
}

/** Marks our own outbound calls (reminder, waitlist offer) and browser test calls. */
export function KindChip({ call, lang }: { call: Pick<CallRow, "kind">; lang: "tr" | "en" }) {
  if (call.kind === "inbound") return null;
  return (
    <span className="inline-flex w-fit items-center gap-1 rounded-md border border-border px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-muted-foreground">
      <Icon name={isInbound(call) ? "globe" : "phone-outgoing"} className="h-2.5 w-2.5" />
      {KIND_LABEL[call.kind][lang]}
    </span>
  );
}

const FLAG_LABEL = {
  urgent: { tr: "Acil", en: "Urgent" },
  complaint: { tr: "Şikâyet", en: "Complaint" },
  wantsHuman: { tr: "Yetkili istiyor", en: "Wants a person" },
} as const;

/** 1–10 quality score from the post-call evaluation. */
export function ScoreChip({ score }: { score?: number }) {
  if (score === undefined) return null;
  const tint = score >= 8 ? "var(--color-booked)" : score >= 5 ? "var(--color-voicemail)" : "var(--color-missed)";
  return (
    <span
      title="AI quality score"
      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[10.5px] font-semibold tabular-nums"
      style={{ color: tint, background: `color-mix(in oklch, ${tint} 14%, transparent)` }}
    >
      <Icon name="star" className="h-2.5 w-2.5" />
      {Math.round(score)}/10
    </span>
  );
}

/** Red chips for calls that need the owner's attention. */
export function AttentionChips({ call, lang }: { call: Pick<CallRow, "flags">; lang: "tr" | "en" }) {
  if (!call.flags) return null;
  const on = (Object.keys(FLAG_LABEL) as (keyof typeof FLAG_LABEL)[]).filter((k) => call.flags![k]);
  if (on.length === 0) return null;
  return (
    <>
      {on.map((k) => (
        <span
          key={k}
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[10.5px] font-semibold"
          style={{ color: "var(--color-missed)", background: "color-mix(in oklch, var(--color-missed) 14%, transparent)" }}
        >
          <Icon name="alert-triangle" className="h-2.5 w-2.5" />
          {FLAG_LABEL[k][lang]}
        </span>
      ))}
    </>
  );
}

export function TranscriptDrawer({
  call,
  onClose,
  lang,
  t,
  agentName,
}: {
  call: CallRow;
  onClose: () => void;
  lang: "tr" | "en";
  t: (v: { tr: string; en: string }) => string;
  agentName: string;
}) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/55 backdrop-blur-sm" />
      <div className="animate-float-up relative flex h-full w-full max-w-md flex-col border-l border-border bg-popover shadow-pop">
        <header className="flex items-center gap-3 border-b border-border px-4 py-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-violet-soft font-mono text-[11px] font-bold text-violet">
            {avatarInitials(call.caller)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-semibold leading-tight">{call.caller}</p>
            <p className="truncate font-mono text-[11px] text-muted-foreground">{call.number} · {call.date} {call.time}</p>
          </div>
          <OutcomePill outcome={call.outcome} lang={lang} />
          <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
            <Icon name="x" className="h-4 w-4" />
          </button>
        </header>

        {(call.score !== undefined || call.flags) && (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-4 py-2">
            <KindChip call={call} lang={lang} />
            <ScoreChip score={call.score} />
            <AttentionChips call={call} lang={lang} />
          </div>
        )}
        <div className="border-b border-border px-4 py-3">
          {call.recordingUrl ? (
            <audio controls preload="none" src={call.recordingUrl} className="h-9 w-full" />
          ) : (
            <p className="font-mono text-[11px] text-muted-foreground">
              {lang === "tr" ? "Bu görüşmenin ses kaydı yok." : "No recording for this call."} · {call.duration}
            </p>
          )}
          {call.recordingUrl && (
            <p className="mt-1 text-[10.5px] text-muted-foreground">
              {lang === "tr"
                ? "Ses kaydı sağlayıcıda sınırlı süre tutulur; süre dolunca dinlenemez. Transkript ve özet saklama süresi boyunca burada kalır."
                : "The recording is kept by the provider for a limited time and then stops playing. The transcript and summary stay here for the retention period."}
            </p>
          )}
          <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            {lang === "tr" ? "Asistan" : "Assistant"}: <span className="text-violet">{agentName}</span>{t(call.summary) && <> · {t(call.summary)}</>}
          </p>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3">
          <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{lang === "tr" ? "Transkript" : "Transcript"}</p>
          {call.transcript.length === 0 && (
            <p className="text-[12.5px] text-muted-foreground">{lang === "tr" ? "Transkript yok." : "No transcript."}</p>
          )}
          <ul className="space-y-3">
            {call.transcript.map((turn, i) => (
              <li key={i} className={cn("flex flex-col", turn.who === "agent" ? "items-start" : "items-end")}>
                <span className="mb-0.5 flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-wider text-muted-foreground">
                  {turn.who === "agent" ? <Icon name="bot" className="h-2.5 w-2.5 text-violet" /> : <Icon name="user" className="h-2.5 w-2.5" />}
                  {turn.who === "agent" ? "Solenne" : (lang === "tr" ? "Arayan" : "Caller")} · {fmt(turn.at)}
                </span>
                <span className={cn("max-w-[85%] rounded-xl px-3 py-2 text-[12.5px] leading-snug", turn.who === "agent" ? "rounded-tl-sm bg-violet-soft text-foreground" : "rounded-tr-sm bg-muted text-foreground")}>
                  {t(turn.text)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {call.actions.length > 0 && (
        <footer className="border-t border-border px-4 py-3">
          <p className="mb-2 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            <Icon name="list-checks" className="h-3 w-3 text-violet" />
            {lang === "tr" ? "Çıkarılan eylemler" : "Extracted action items"}
          </p>
          <ul className="space-y-1.5">
            {call.actions.map((a, i) => (
              <li key={i} className="flex items-start gap-2 text-[12px]">
                <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full" style={{ background: "color-mix(in oklch, var(--color-booked) 16%, transparent)" }}>
                  <Icon name="check" className="h-2.5 w-2.5" style={{ color: "var(--color-booked)" }} />
                </span>
                <span className="text-foreground/90">{t(a)}</span>
              </li>
            ))}
          </ul>
        </footer>
        )}
      </div>
    </div>
  );
}

export function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}
