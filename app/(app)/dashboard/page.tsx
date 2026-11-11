import { LIVE_STATUSES, OUTCOME_KEYS, isInbound, needsAttention } from "@/lib/calls";
import { getCalls } from "@/lib/call-store";
import { resolveCockpit } from "@/lib/business";
import { getVapiAssistant } from "@/lib/vapi";
import { usageFor } from "@/lib/usage";
import { SetupPrompt } from "@/components/app/setup-prompt";
import { DashboardView, type DashboardStats } from "./dashboard-view";

const TIME_ZONE = "Europe/Istanbul";
const DAY_MS = 24 * 60 * 60 * 1000;

/** YYYY-MM-DD in Istanbul time, for bucketing calls by local day. */
function dayKey(d: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(d);
}

/**
 * The voice cockpit — every number here is computed from the owner's own
 * stored calls (the `calls` table). KPIs count calls customers made; our own
 * outbound calls (reminders, waitlist offers) only show in the lists.
 */
export default async function DashboardPage() {
  const scope = await resolveCockpit();
  const { assistantId, business } = scope;
  if (!assistantId) return <SetupPrompt />;
  const [stats31, calls, assistant, usage] = await Promise.all([
    // a month of calls without transcripts, for the numbers
    getCalls(scope, { sinceDays: 31, limit: 1000, lite: true }),
    // the last week in full, for the lists and the transcript drawer
    getCalls(scope, { sinceDays: 7, limit: 100 }),
    getVapiAssistant(assistantId),
    business ? usageFor(business) : Promise.resolve(null),
  ]);
  const all = calls ?? [];
  const rows = (stats31 ?? []).filter(isInbound);
  const now = new Date();

  const last7 = rows.filter((c) => now.getTime() - Date.parse(c.startedAt) < 7 * DAY_MS);
  const answered = last7.filter((c) => c.durationSec > 0);
  const scored = last7.filter((c) => c.score !== undefined);
  const avgSec = answered.length ? Math.round(answered.reduce((s, c) => s + c.durationSec, 0) / answered.length) : 0;

  const monthPrefix = dayKey(now).slice(0, 7);
  // minutes and cost include our own outbound calls
  const thisMonth = (stats31 ?? []).filter((c) => dayKey(new Date(c.startedAt)).startsWith(monthPrefix));

  const volume = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getTime() - (6 - i) * DAY_MS);
    const key = dayKey(d);
    return {
      key,
      label: new Intl.DateTimeFormat("tr-TR", { weekday: "short", timeZone: TIME_ZONE }).format(d),
      labelEn: new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: TIME_ZONE }).format(d),
      value: rows.filter((c) => dayKey(new Date(c.startedAt)) === key).length,
    };
  });

  const stats: DashboardStats = {
    calls7d: last7.length,
    avgDurationSec: avgSec,
    missed7d: last7.filter((c) => c.outcome === "missed").length,
    minutesThisMonth: Math.round(thisMonth.reduce((s, c) => s + c.durationSec, 0) / 60),
    costThisMonth: thisMonth.reduce((s, c) => s + (c.cost ?? 0), 0),
    volume,
    outcomes: OUTCOME_KEYS.map((key) => ({ key, value: last7.filter((c) => c.outcome === key).length })),
    avgScore7d: scored.length ? scored.reduce((s, c) => s + (c.score ?? 0), 0) / scored.length : null,
  };

  return (
    <DashboardView
      connected={calls !== null}
      recent={all.filter((c) => !LIVE_STATUSES.includes(c.status)).slice(0, 8)}
      live={all.filter((c) => LIVE_STATUSES.includes(c.status))}
      stats={stats}
      assistant={assistant}
      attention={all.filter(isInbound).filter(needsAttention)}
      usage={usage ? { used: usage.usedMinutes, limit: usage.limitMinutes, suspended: usage.suspended } : null}
    />
  );
}
