"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { useLang } from "@/components/i18n/language-provider";

export interface Gap {
  question: string;
  count: number;
  /** ISO time it was last asked */
  lastAt: string;
  lastLabel: string;
}

/** Questions callers asked that the assistant couldn't answer — add the answers in setup. */
export function GapsView({ gaps, callsScanned, days, editHref }: { gaps: Gap[]; callsScanned: number; days: number; editHref: string }) {
  const { lang } = useLang();
  const external = editHref.startsWith("http");

  return (
    <div className="mx-auto w-full max-w-[900px] space-y-4 p-3 sm:p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[20px] font-bold tracking-tight">{lang === "tr" ? "Bilgi boşlukları" : "Knowledge gaps"}</h1>
          <p className="text-[13px] text-muted-foreground">
            {lang === "tr"
              ? `Son ${days} günde arayanların sorduğu ama asistanın cevaplayamadığı sorular. Cevaplarını ekleyin, bir dahaki sefere o cevaplasın.`
              : `Questions callers asked in the last ${days} days that the assistant couldn't answer. Add the answers and it will next time.`}
          </p>
        </div>
        <Link
          href={editHref}
          {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
          className="inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-[13px] font-semibold transition-opacity hover:opacity-90"
          style={{ background: "var(--color-violet)", color: "var(--color-primary-foreground)" }}
        >
          <Icon name={external ? "external-link" : "pencil"} className="h-4 w-4" />
          {lang === "tr" ? "Cevapları ekle" : "Add answers"}
        </Link>
      </div>

      {gaps.length === 0 ? (
        <div className="grid place-items-center rounded-lg border border-border bg-card/30 px-6 py-16 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-violet-soft text-violet">
            <Icon name="lightbulb" className="h-6 w-6" />
          </span>
          <p className="mt-3 text-[14px] font-medium">{lang === "tr" ? "Şimdilik boşluk yok." : "No gaps right now."}</p>
          <p className="mt-1 max-w-sm text-[12.5px] text-muted-foreground">
            {lang === "tr"
              ? `${callsScanned} görüşme tarandı. Asistan cevaplayamadığı bir soruyla karşılaşınca burada listelenecek.`
              : `${callsScanned} calls scanned. When the assistant meets a question it can't answer, it shows up here.`}
          </p>
        </div>
      ) : (
        <section className="rounded-lg border border-border bg-card/30">
          <div className="grid grid-cols-[1fr_auto_auto] gap-3 border-b border-border px-3 py-2 font-mono text-[9.5px] uppercase tracking-wider text-muted-foreground">
            <span>{lang === "tr" ? "Soru" : "Question"}</span>
            <span className="text-right">{lang === "tr" ? "Kaç kez" : "Times"}</span>
            <span className="text-right">{lang === "tr" ? "Son" : "Last"}</span>
          </div>
          <ul className="divide-y divide-border/60">
            {gaps.map((g) => (
              <li key={g.question} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 px-3 py-2.5">
                <span className="flex items-start gap-2 text-[13px]">
                  <Icon name="help-circle" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet" />
                  {g.question}
                </span>
                <span className="rounded-md bg-violet-soft px-1.5 py-0.5 text-right font-mono text-[11px] font-semibold tabular-nums text-violet">{g.count}×</span>
                <span className="text-right font-mono text-[11px] tabular-nums text-muted-foreground">{g.lastLabel}</span>
              </li>
            ))}
          </ul>
          <p className="border-t border-border px-3 py-2 text-[11.5px] text-muted-foreground">
            {lang === "tr" ? `${callsScanned} görüşme tarandı.` : `${callsScanned} calls scanned.`}
          </p>
        </section>
      )}
    </div>
  );
}
