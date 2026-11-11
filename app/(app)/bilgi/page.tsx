import { resolveCockpit } from "@/lib/business";
import type { CallRow } from "@/lib/calls";
import { getCalls } from "@/lib/call-store";
import { SetupPrompt } from "@/components/app/setup-prompt";
import { GapsView, type Gap } from "./gaps-view";

const DAYS = 30;

/** Fold case, Turkish dotted/dotless i and punctuation so near-identical questions group together. */
function normalize(q: string) {
  return q
    .toLocaleLowerCase("tr-TR")
    .replace(/[?!.,;:'"()]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Group the unanswered questions of the last DAYS days, most frequent first. */
function collectGaps(calls: CallRow[]) {
  const since = Date.now() - DAYS * 24 * 60 * 60 * 1000;
  const recent = calls.filter((c) => Date.parse(c.startedAt) >= since);
  const groups = new Map<string, Gap>();

  for (const c of recent) {
    for (const q of c.unanswered ?? []) {
      const key = normalize(q);
      if (!key) continue;
      const g = groups.get(key);
      if (g) {
        g.count += 1;
        if (c.startedAt > g.lastAt) {
          g.lastAt = c.startedAt;
          g.lastLabel = `${c.date} ${c.time}`;
        }
      } else {
        groups.set(key, { question: q, count: 1, lastAt: c.startedAt, lastLabel: `${c.date} ${c.time}` });
      }
    }
  }

  const gaps = [...groups.values()].sort((x, y) => y.count - x.count || y.lastAt.localeCompare(x.lastAt));
  return { gaps, scanned: recent.length };
}

/** Knowledge gaps: questions the assistant couldn't answer over the last 30 days. */
export default async function KnowledgeGapsPage() {
  const scope = await resolveCockpit();
  const { assistantId, business } = scope;
  if (!assistantId) return <SetupPrompt />;

  const { gaps, scanned } = collectGaps((await getCalls(scope, { sinceDays: DAYS, limit: 1000, lite: true })) ?? []);
  return (
    <GapsView
      gaps={gaps}
      callsScanned={scanned}
      days={DAYS}
      editHref={business ? "/kurulum" : `https://dashboard.vapi.ai/assistants/${assistantId}`}
    />
  );
}
