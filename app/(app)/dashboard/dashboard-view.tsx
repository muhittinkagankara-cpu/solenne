"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { Waveform } from "@/components/app/waveform";
import { AreaChart, Donut } from "@/components/app/charts";
import { AttentionChips, KindChip, OutcomePill, ScoreChip, TranscriptDrawer, avatarInitials, fmt } from "@/components/app/call-ui";
import { useLang } from "@/components/i18n/language-provider";
import { OUTCOME_LABEL, OUTCOME_TINT, type CallRow, type Outcome } from "@/lib/calls";
import type { AssistantInfo } from "@/lib/vapi";
import { cn } from "@/lib/utils";

export interface DashboardStats {
  calls7d: number;
  avgDurationSec: number;
  missed7d: number;
  minutesThisMonth: number;
  costThisMonth: number;
  volume: { key: string; label: string; labelEn: string; value: number }[];
  outcomes: { key: Outcome; value: number }[];
  /** average 1–10 quality score over the last 7 days, if any call was scored */
  avgScore7d: number | null;
}

/** The voice cockpit. All figures come from the stored calls; when they can't be read it shows a "not connected" state. */
export function DashboardView({
  connected,
  recent,
  live,
  stats,
  assistant,
  attention,
  usage,
}: {
  connected: boolean;
  recent: CallRow[];
  /** calls flagged urgent / complaint / wants a person (last 7 days) */
  attention: CallRow[];
  /** this month's plan usage (businesses only; the house assistant has none) */
  usage: { used: number; limit: number; suspended: boolean } | null;
  live: CallRow[];
  stats: DashboardStats;
  assistant: AssistantInfo | null;
}) {
  const { lang, t } = useLang();
  const [openCall, setOpenCall] = useState<CallRow | null>(null);

  const L = {
    cockpit: lang === "tr" ? "Sesli asistan kokpiti" : "Voice assistant cockpit",
    live: lang === "tr" ? "Canlı" : "Live",
    offline: lang === "tr" ? "Bağlı değil" : "Not connected",
    recentCalls: lang === "tr" ? "Son aramalar" : "Recent calls",
    viewAll: lang === "tr" ? "Tümünü gör" : "View all",
    liveCalls: lang === "tr" ? "Aktif aramalar" : "Live calls",
    outcomes: lang === "tr" ? "Sonuç dağılımı · 7 gün" : "Outcomes · 7 days",
    volume: lang === "tr" ? "Günlük arama sayısı" : "Calls per day",
    last7: lang === "tr" ? "Son 7 gün" : "Last 7 days",
    caller: lang === "tr" ? "Arayan" : "Caller",
    time: lang === "tr" ? "Zaman" : "Time",
    duration: lang === "tr" ? "Süre" : "Duration",
    outcome: lang === "tr" ? "Sonuç" : "Outcome",
    none: lang === "tr" ? "Şu an aktif arama yok." : "No live calls right now.",
    noCalls: connected
      ? (lang === "tr" ? "Henüz arama yok. Numaranızı arayın, ilk görüşme burada görünecek." : "No calls yet. Call your number — the first conversation will show up here.")
      : (lang === "tr" ? "Görüşme kayıtlarına ulaşılamıyor. Sunucudaki veritabanı ayarlarını kontrol edin." : "Can't reach the call records. Check the database settings on the server."),
    noData: lang === "tr" ? "Son 7 günde arama yok." : "No calls in the last 7 days.",
  };

  const kpis = [
    { label: lang === "tr" ? "Arama · 7 gün" : "Calls · 7 days", value: String(stats.calls7d), icon: "phone-incoming" },
    { label: lang === "tr" ? "Ort. süre" : "Avg duration", value: fmt(stats.avgDurationSec), icon: "timer" },
    { label: lang === "tr" ? "Ort. puan · 7 gün" : "Avg score · 7 days", value: stats.avgScore7d === null ? "—" : `${stats.avgScore7d.toFixed(1)}/10`, icon: "star" },
    { label: lang === "tr" ? "Dakika · bu ay" : "Minutes · this month", value: String(stats.minutesThisMonth), icon: "gauge" },
  ];

  const outcomeTotal = stats.outcomes.reduce((s, o) => s + o.value, 0);
  const donutSegments = stats.outcomes.map((o) => ({ key: o.key, value: o.value, tint: OUTCOME_TINT[o.key] }));
  const volumeData = stats.volume.map((v) => ({ label: lang === "tr" ? v.label : v.labelEn, value: v.value }));

  return (
    <div className="flex min-h-full flex-col">
      <div className="mx-auto grid w-full max-w-[1500px] flex-1 grid-cols-1 gap-4 p-3 sm:p-4 xl:grid-cols-[1fr_340px]">
        {/* ════════════════ MAIN COLUMN ════════════════ */}
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-[18px] font-bold tracking-tight">{L.cockpit}</h1>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold",
                connected ? "border-violet/30 bg-violet-soft text-violet" : "border-border text-muted-foreground",
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", connected ? "pulse-dot bg-violet" : "bg-muted-foreground")} />
              {connected ? L.live : L.offline}
            </span>
          </div>

          {/* KPI summary strip */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {kpis.map((k) => (
              <div key={k.icon} className="rounded-lg border border-border bg-card/30 px-3 py-2.5">
                <div className="flex items-center justify-between">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{k.label}</p>
                  <Icon name={k.icon} className="h-3.5 w-3.5 text-muted-foreground/60" />
                </div>
                <p className="mt-1 font-mono text-[17px] font-semibold tabular-nums">{k.value}</p>
              </div>
            ))}
          </div>

          {/* Recent calls log */}
          <section className="rounded-lg border border-border bg-card/30">
            <header className="flex items-center justify-between border-b border-border px-3 py-2">
              <h2 className="flex items-center gap-1.5 text-[13px] font-semibold">
                <Icon name="phone-incoming" className="h-3.5 w-3.5 text-violet" />
                {L.recentCalls}
              </h2>
              <Link href="/calls" className="font-mono text-[10px] uppercase tracking-wider text-violet transition-opacity hover:opacity-70">
                {L.viewAll} →
              </Link>
            </header>

            {recent.length === 0 ? (
              <div className="grid place-items-center px-6 py-12 text-center text-[13px] text-muted-foreground">{L.noCalls}</div>
            ) : (
              <>
                <div className="hidden grid-cols-[1.4fr_0.8fr_0.7fr_1fr] gap-2 border-b border-border/60 px-3 py-1.5 font-mono text-[9.5px] uppercase tracking-wider text-muted-foreground sm:grid">
                  <span>{L.caller}</span>
                  <span>{L.time}</span>
                  <span>{L.duration}</span>
                  <span>{L.outcome}</span>
                </div>
                <ul className="divide-y divide-border/60">
                  {recent.map((c) => (
                    <li key={c.id}>
                      <button
                        onClick={() => setOpenCall(c)}
                        className="grid w-full grid-cols-[1.4fr_0.8fr_0.7fr_1fr] items-center gap-2 px-3 py-2.5 text-left transition-colors hover:bg-card/70"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-soft font-mono text-[10px] font-bold text-violet">
                            {avatarInitials(c.caller)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium leading-tight">{c.caller}</p>
                            <p className="truncate text-[11px] text-muted-foreground">{t(c.summary) || c.number}</p>
                          </div>
                        </div>
                        <span className="font-mono text-[12px] tabular-nums text-muted-foreground">
                          <span className="mr-1 text-muted-foreground/70">{c.date}</span>
                          {c.time}
                        </span>
                        <div className="flex items-center gap-2">
                          <Waveform data={c.wave} width={40} height={18} color="var(--color-muted-foreground)" className="hidden md:block" />
                          <span className="font-mono text-[12px] tabular-nums">{c.duration}</span>
                        </div>
                        <span className="flex flex-wrap items-center gap-1">
                          <KindChip call={c} lang={lang} />
                          <OutcomePill outcome={c.outcome} lang={lang} />
                          <ScoreChip score={c.score} />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          {/* Charts row: call volume + outcomes donut */}
          <div className="grid gap-3 lg:grid-cols-[1.5fr_1fr]">
            <section className="rounded-lg border border-border bg-card/30 p-3">
              <div className="mb-1 flex items-center justify-between">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{L.volume}</p>
                  <p className="font-mono text-[18px] font-semibold tabular-nums">{stats.calls7d}</p>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{L.last7}</span>
              </div>
              <AreaChart data={volumeData} height={172} />
            </section>

            <section className="rounded-lg border border-border bg-card/30 p-3">
              <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{L.outcomes}</p>
              {outcomeTotal === 0 ? (
                <div className="grid h-[150px] place-items-center text-[12.5px] text-muted-foreground">{L.noData}</div>
              ) : (
                <div className="flex items-center gap-4">
                  <Donut segments={donutSegments} size={150} thickness={20} centerTop={String(outcomeTotal)} centerLabel={lang === "tr" ? "ARAMA" : "CALLS"} />
                  <ul className="flex-1 space-y-1.5">
                    {stats.outcomes.map((o) => (
                      <li key={o.key} className="flex items-center gap-2 font-mono text-[11px]">
                        <span className="h-2 w-2 rounded-[3px]" style={{ background: OUTCOME_TINT[o.key] }} />
                        <span className="flex-1 text-muted-foreground">{t(OUTCOME_LABEL[o.key])}</span>
                        <span className="tabular-nums text-foreground">{Math.round((o.value / outcomeTotal) * 100)}%</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </div>

          {/* Plan usage */}
          {usage && <UsageMeter usage={usage} lang={lang} />}

          {/* Usage this month */}
          <section className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-lg border border-border bg-card/30 p-3">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{lang === "tr" ? "Bu ayki kullanım" : "Usage this month"}</p>
            <p className="font-mono text-[12px] tabular-nums">
              <span className="font-semibold">{stats.minutesThisMonth}</span> {lang === "tr" ? "dakika" : "minutes"}
            </p>
            <p className="font-mono text-[12px] tabular-nums">
              <span className="font-semibold">${stats.costThisMonth.toFixed(2)}</span> {lang === "tr" ? "Vapi maliyeti" : "Vapi cost"}
            </p>
          </section>
        </div>

        {/* ════════════════ RIGHT RAIL ════════════════ */}
        <aside className="space-y-3">
          {/* Needs attention */}
          <section className={cn("rounded-lg border bg-card/30", attention.length > 0 ? "border-missed/40" : "border-border")}>
            <header className="flex items-center justify-between border-b border-border px-3 py-2">
              <h2 className="flex items-center gap-1.5 text-[13px] font-semibold">
                <Icon name="alert-triangle" className="h-3.5 w-3.5" style={{ color: attention.length > 0 ? "var(--color-missed)" : "var(--color-muted-foreground)" }} />
                {lang === "tr" ? "Dikkat gerektiren" : "Needs attention"}
              </h2>
              <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{attention.length}</span>
            </header>
            {attention.length === 0 ? (
              <div className="grid place-items-center px-4 py-6 text-center text-[12px] text-muted-foreground">
                {lang === "tr" ? "Son 7 günde acil, şikâyet ya da yetkili isteyen arama yok." : "No urgent, complaint or escalation calls in the last 7 days."}
              </div>
            ) : (
              <ul className="divide-y divide-border/60">
                {attention.slice(0, 6).map((c) => (
                  <li key={c.id}>
                    <button onClick={() => setOpenCall(c)} className="w-full px-3 py-2.5 text-left transition-colors hover:bg-card/70">
                      <div className="flex items-center gap-1.5">
                        <AttentionChips call={c} lang={lang} />
                        <span className="ml-auto font-mono text-[10.5px] tabular-nums text-muted-foreground">{c.date} {c.time}</span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-foreground/90">{t(c.summary) || c.caller}</p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Live calls */}
          <section className="rounded-lg border border-violet/30 bg-card/30">
            <header className="flex items-center justify-between border-b border-border px-3 py-2">
              <h2 className="flex items-center gap-1.5 text-[13px] font-semibold">
                <span className="relative grid h-4 w-4 place-items-center">
                  {live.length > 0 && <span className="absolute h-3.5 w-3.5 rounded-full bg-violet/40 ping-ring" />}
                  <span className={cn("h-1.5 w-1.5 rounded-full", live.length > 0 ? "bg-violet" : "bg-muted-foreground")} />
                </span>
                {L.liveCalls}
              </h2>
              <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{live.length}</span>
            </header>
            {live.length === 0 ? (
              <div className="grid place-items-center py-8 text-[12px] text-muted-foreground">{L.none}</div>
            ) : (
              <ul className="divide-y divide-border/60">
                {live.map((lc) => (
                  <li key={lc.id} className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{lc.number}</span>
                      <span className="ml-auto font-mono text-[11px] font-semibold text-violet">{lc.time}</span>
                    </div>
                    <Waveform data={lc.wave} animated playing width={150} height={22} className="mt-1.5" />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* The assistant */}
          <section className="rounded-lg border border-border bg-card/30">
            <header className="flex items-center justify-between border-b border-border px-3 py-2">
              <h2 className="flex items-center gap-1.5 text-[13px] font-semibold">
                <Icon name="bot" className="h-3.5 w-3.5 text-cyan" />
                {lang === "tr" ? "Asistan" : "Assistant"}
              </h2>
              <Link href="/agents" className="font-mono text-[10px] uppercase tracking-wider text-violet transition-opacity hover:opacity-70">
                {lang === "tr" ? "Detay" : "Details"} →
              </Link>
            </header>
            {assistant ? (
              <div className="space-y-2.5 p-3">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-cyan-soft text-cyan">
                    <Icon name="bot" className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold leading-tight">{assistant.name}</p>
                    <p className="truncate font-mono text-[10.5px] text-muted-foreground">{assistant.voice}</p>
                  </div>
                </div>
                <p className="rounded-md bg-background/60 px-2.5 py-2 text-[12px] leading-snug text-foreground/90">“{assistant.firstMessage}”</p>
                {assistant.phoneNumbers.map((n) => (
                  <p key={n} className="flex items-center gap-1.5 font-mono text-[11.5px] tabular-nums">
                    <Icon name="phone" className="h-3.5 w-3.5 text-violet" />
                    {n}
                  </p>
                ))}
              </div>
            ) : (
              <p className="p-3 text-[12px] text-muted-foreground">
                {lang === "tr" ? "Asistan bulunamadı. .env.local içinde VAPI_ASSISTANT_ID tanımlı olmalı." : "No assistant found. Set VAPI_ASSISTANT_ID in .env.local."}
              </p>
            )}
          </section>
        </aside>
      </div>

      {openCall && (
        <TranscriptDrawer call={openCall} onClose={() => setOpenCall(null)} lang={lang} t={t} agentName={assistant?.name ?? "—"} />
      )}
    </div>
  );
}

/** Minutes used vs the plan's monthly allowance, with warnings at 80 % and when paused. */
function UsageMeter({ usage, lang }: { usage: { used: number; limit: number; suspended: boolean }; lang: "tr" | "en" }) {
  const ratio = usage.limit > 0 ? usage.used / usage.limit : 1;
  const pct = Math.min(100, Math.round(ratio * 100));
  const tint = usage.suspended || ratio >= 1 ? "var(--color-missed)" : ratio >= 0.8 ? "var(--color-voicemail)" : "var(--color-violet)";
  return (
    <section className="rounded-lg border bg-card/30 p-3" style={{ borderColor: ratio >= 0.8 ? `color-mix(in oklch, ${tint} 45%, transparent)` : undefined }}>
      <div className="mb-2 flex items-center justify-between">
        <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{lang === "tr" ? "Aylık dakika" : "Monthly minutes"}</p>
        <p className="font-mono text-[12px] font-semibold tabular-nums">
          {usage.used} / {usage.limit} {lang === "tr" ? "dk" : "min"}
        </p>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: tint }} />
      </div>
      {(usage.suspended || ratio >= 0.8) && (
        <p className="mt-2 flex items-start gap-1.5 text-[12px]" style={{ color: tint }}>
          <Icon name="alert-triangle" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {usage.suspended || ratio >= 1
            ? lang === "tr"
              ? "Bu ayki dakikalarınız doldu. Asistan ay sonuna kadar arayanlara kısa bir mesajla yanıt veriyor. Limitinizi artırmak için bize yazın."
              : "This month's minutes are used up. Until the month ends the assistant answers with a short message. Contact us to raise your limit."
            : lang === "tr"
              ? `Dakikalarınızın %${pct}'i kullanıldı.`
              : `${pct}% of your minutes are used.`}
        </p>
      )}
    </section>
  );
}
