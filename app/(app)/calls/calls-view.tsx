"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { Waveform } from "@/components/app/waveform";
import { AttentionChips, KindChip, OutcomePill, ScoreChip, TranscriptDrawer, avatarInitials } from "@/components/app/call-ui";
import { useLang } from "@/components/i18n/language-provider";
import { KIND_KEYS, KIND_LABEL, OUTCOME_KEYS, OUTCOME_LABEL, OUTCOME_TINT, needsAttention, type CallKind, type CallRow, type Outcome } from "@/lib/calls";
import { cn } from "@/lib/utils";

/** The call log, from our own stored calls. `live` = the call store is reachable; otherwise the page shows a "not connected" state. */
export function CallsView({
  calls,
  live,
  agentNames = {},
}: {
  calls: CallRow[];
  live: boolean;
  agentNames?: Record<string, string>;
}) {
  const { lang, t } = useLang();
  const [filter, setFilter] = useState<Outcome | "all" | "attention">("all");
  const [kind, setKind] = useState<CallKind | "all">("all");
  const [query, setQuery] = useState("");
  const [openCall, setOpenCall] = useState<CallRow | null>(null);

  const agentName = (id: string) => agentNames[id] ?? "—";

  const outcomeCount = (k: Outcome) => calls.filter((c) => c.outcome === k).length;

  const rows = useMemo(() => {
    let r = kind === "all" ? calls : calls.filter((c) => c.kind === kind);
    if (filter === "attention") r = r.filter(needsAttention);
    else if (filter !== "all") r = r.filter((c) => c.outcome === filter);
    if (query.trim()) {
      const q = query.toLowerCase();
      r = r.filter((c) => c.caller.toLowerCase().includes(q) || c.number.includes(q));
    }
    return r;
  }, [calls, filter, kind, query]);
  const kindsPresent = KIND_KEYS.filter((k) => calls.some((c) => c.kind === k));

  const L = {
    title: lang === "tr" ? "Aramalar" : "Calls",
    sub: lang === "tr" ? "Her aramanın kaydı, transkripti ve sonucu." : "A log, transcript and outcome for every call.",
    all: lang === "tr" ? "Tümü" : "All",
    search: lang === "tr" ? "Arayan veya numara ara…" : "Search caller or number…",
    caller: lang === "tr" ? "Arayan" : "Caller",
    agent: lang === "tr" ? "Asistan" : "Assistant",
    time: lang === "tr" ? "Saat" : "Time",
    duration: lang === "tr" ? "Süre" : "Duration",
    outcome: lang === "tr" ? "Sonuç" : "Outcome",
    empty: !live
      ? (lang === "tr" ? "Görüşme kayıtlarına ulaşılamıyor. Sunucudaki veritabanı ayarlarını kontrol edin." : "Can't reach the call records. Check the database settings on the server.")
      : calls.length === 0
        ? (lang === "tr" ? "Henüz arama yok. Numaranızı arayın, ilk görüşme burada görünecek." : "No calls yet. Call your number — the first conversation will show up here.")
        : (lang === "tr" ? "Eşleşen arama yok." : "No matching calls."),
    live: lang === "tr" ? "Canlı" : "Live",
    offline: lang === "tr" ? "Bağlı değil" : "Not connected",
  };

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-4 p-3 sm:p-4">
      {/* header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-[20px] font-bold tracking-tight">
            {L.title}
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              <span className={cn("h-1.5 w-1.5 rounded-full", live ? "pulse-dot bg-booked" : "bg-muted-foreground")} />
              {live ? L.live : L.offline}
            </span>
          </h1>
          <p className="text-[13px] text-muted-foreground">{L.sub}</p>
        </div>
        <div className="flex h-9 w-full max-w-xs items-center gap-2 rounded-md border border-border bg-card px-2.5 text-[13px] text-muted-foreground">
          <Icon name="search" className="h-3.5 w-3.5" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={L.search}
            className="w-full bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
          />
        </div>
      </div>

      {/* outcome stat chips */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {OUTCOME_KEYS.map((k) => {
          return (
            <button
              key={k}
              onClick={() => setFilter((f) => (f === k ? "all" : k))}
              className={cn(
                "rounded-lg border bg-card/30 px-3 py-2.5 text-left transition-colors",
                filter === k ? "border-violet/50" : "border-border hover:border-border",
              )}
            >
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ background: OUTCOME_TINT[k] }} />
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{t(OUTCOME_LABEL[k])}</span>
              </span>
              <p className="mt-1 font-mono text-[18px] font-semibold tabular-nums">{outcomeCount(k)}</p>
            </button>
          );
        })}
      </div>

      {/* filter row */}
      <div className="flex items-center gap-2">
        <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{lang === "tr" ? "Filtre" : "Filter"}:</span>
        <button
          onClick={() => setFilter("all")}
          className={cn("rounded-md px-2 py-1 text-[11.5px] font-medium transition-colors", filter === "all" ? "bg-violet-soft text-violet" : "text-muted-foreground hover:text-foreground")}
        >
          {L.all}
        </button>
        <button
          onClick={() => setFilter("attention")}
          className={cn("inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-medium transition-colors", filter === "attention" ? "bg-violet-soft text-violet" : "text-muted-foreground hover:text-foreground")}
        >
          <Icon name="alert-triangle" className="h-3 w-3" style={{ color: "var(--color-missed)" }} />
          {lang === "tr" ? "Dikkat" : "Attention"} ({calls.filter(needsAttention).length})
        </button>
        {OUTCOME_KEYS.map((k) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={cn("rounded-md px-2 py-1 text-[11.5px] font-medium transition-colors", filter === k ? "bg-violet-soft text-violet" : "text-muted-foreground hover:text-foreground")}
          >
            {t(OUTCOME_LABEL[k])}
          </button>
        ))}
      </div>

      {/* call kind: inbound vs our own outbound calls */}
      {kindsPresent.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{lang === "tr" ? "Tür" : "Type"}:</span>
          {(["all", ...kindsPresent] as const).map((k) => (
            <button
              key={k}
              onClick={() => setKind(k)}
              className={cn("rounded-md px-2 py-1 text-[11.5px] font-medium transition-colors", kind === k ? "bg-violet-soft text-violet" : "text-muted-foreground hover:text-foreground")}
            >
              {k === "all" ? L.all : t(KIND_LABEL[k])} ({k === "all" ? calls.length : calls.filter((c) => c.kind === k).length})
            </button>
          ))}
        </div>
      )}

      {/* table */}
      <section className="rounded-lg border border-border bg-card/30">
        <div className="hidden grid-cols-[1.6fr_0.9fr_0.9fr_0.8fr_1fr] gap-2 border-b border-border px-3 py-2 font-mono text-[9.5px] uppercase tracking-wider text-muted-foreground md:grid">
          <span>{L.caller}</span>
          <span>{L.agent}</span>
          <span>{L.time}</span>
          <span>{L.duration}</span>
          <span>{L.outcome}</span>
        </div>
        {rows.length === 0 ? (
          <div className="grid place-items-center py-16 text-[13px] text-muted-foreground">{L.empty}</div>
        ) : (
          <ul className="divide-y divide-border/60">
            {rows.map((c) => (
              <li key={c.id}>
                <button
                  onClick={() => setOpenCall(c)}
                  className="grid w-full grid-cols-[1.6fr_0.9fr_0.9fr_0.8fr_1fr] items-center gap-2 px-3 py-2.5 text-left transition-colors hover:bg-card/70"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-soft font-mono text-[10px] font-bold text-violet">
                      {avatarInitials(c.caller)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium leading-tight">{c.caller}</p>
                      <p className="truncate font-mono text-[10.5px] text-muted-foreground">{c.number}</p>
                    </div>
                  </div>
                  <span className="truncate font-mono text-[11px] text-muted-foreground">{agentName(c.agentId)}</span>
                  <span className="font-mono text-[12px] tabular-nums text-muted-foreground">
                    <span className="mr-1 text-muted-foreground/70">{c.date}</span>
                    {c.time}
                  </span>
                  <div className="flex items-center gap-2">
                    <Waveform data={c.wave} width={32} height={16} color="var(--color-muted-foreground)" className="hidden lg:block" />
                    <span className="font-mono text-[12px] tabular-nums">{c.duration}</span>
                  </div>
                  <span className="flex flex-wrap items-center gap-1">
                    <KindChip call={c} lang={lang} />
                    <OutcomePill outcome={c.outcome} lang={lang} />
                    <ScoreChip score={c.score} />
                    <AttentionChips call={c} lang={lang} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {openCall && <TranscriptDrawer call={openCall} onClose={() => setOpenCall(null)} lang={lang} t={t} agentName={agentName(openCall.agentId)} />}
    </div>
  );
}

