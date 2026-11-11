"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { useLang } from "@/components/i18n/language-provider";
import { PLANS, planById } from "@/lib/plans";
import { getSector } from "@/lib/sectors";
import { cn } from "@/lib/utils";
import { importVapiHistory, rebuildAssistants, updatePlan, type MaintenanceState, type PlanState } from "./actions";

export interface AdminRow {
  id: string;
  name: string;
  sector: string;
  ownerEmail: string;
  createdAt: string;
  plan: string;
  limit: number;
  usedMinutes: number;
  calls: number;
  costUsd: number;
  suspended: boolean;
  hasAssistant: boolean;
  hasCalendar: boolean;
  line: string | null;
}

export interface PendingUser {
  email: string;
  createdAt: string;
  confirmed: boolean;
}

export interface AdminTotals {
  businesses: number;
  activeThisMonth: number;
  minutes: number;
  costUsd: number;
  mrrTl: number;
  pendingSignups: number;
  applications: number;
}

type LL = { tr: string; en: string };

/** Admin console: KPIs, every business with setup + usage + plan controls, and sign-ups that never finished setup. */
export function AdminView({ rows, pending, totals }: { rows: AdminRow[]; pending: PendingUser[]; totals: AdminTotals }) {
  const { lang } = useLang();
  const t = (v: LL) => v[lang];
  const [filter, setFilter] = useState<"all" | "attention" | "suspended">("all");
  const date = new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : "en-GB", { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "Europe/Istanbul" });

  const needsAttention = (r: AdminRow) => r.suspended || (r.limit > 0 && r.usedMinutes / r.limit >= 0.8) || !r.hasAssistant;
  const shown = rows.filter((r) => (filter === "all" ? true : filter === "suspended" ? r.suspended : needsAttention(r)));

  const kpis = [
    { label: t({ tr: "İşletme", en: "Businesses" }), value: String(totals.businesses), icon: "building-2" },
    { label: t({ tr: "Bu ay aktif", en: "Active this month" }), value: String(totals.activeThisMonth), icon: "activity" },
    { label: t({ tr: "Dakika · bu ay", en: "Minutes · this month" }), value: totals.minutes.toLocaleString("tr-TR"), icon: "timer" },
    { label: t({ tr: "Vapi maliyeti · bu ay", en: "Vapi cost · this month" }), value: `$${totals.costUsd.toFixed(2)}`, icon: "receipt" },
    { label: t({ tr: "Plan geliri (aylık)", en: "Plan revenue (monthly)" }), value: `${totals.mrrTl.toLocaleString("tr-TR")} ₺`, icon: "wallet" },
  ];

  return (
    <div className="mx-auto w-full max-w-[1300px] space-y-4 p-3 sm:p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[20px] font-bold tracking-tight">{t({ tr: "Yönetim", en: "Admin" })}</h1>
          <p className="text-[13px] text-muted-foreground">{t({ tr: "Tüm işletmeler, kurulum durumları, planlar ve bu ayki kullanım.", en: "Every business, setup status, plan and this month's usage." })}</p>
        </div>
        <Link href="/basvurular" className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-[13px] font-medium transition-colors hover:bg-muted">
          <Icon name="inbox" className="h-4 w-4 text-violet" />
          {t({ tr: "Pilot başvuruları", en: "Pilot applications" })} ({totals.applications})
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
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
      <p className="-mt-2 text-[11px] text-muted-foreground">
        {t({ tr: "Plan geliri, işletmelere atanmış planların liste fiyatlarının toplamıdır (KDV hariç); tahsilat değildir.", en: "Plan revenue is the sum of list prices of assigned plans (excl. VAT), not collected payments." })}
      </p>

      <section className="rounded-lg border border-border bg-card/30">
        <header className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
          <h2 className="flex items-center gap-1.5 text-[13px] font-semibold">
            <Icon name="building-2" className="h-3.5 w-3.5 text-violet" />
            {t({ tr: "İşletmeler", en: "Businesses" })}
          </h2>
          <div className="ml-auto flex gap-1">
            {(
              [
                ["all", { tr: "Tümü", en: "All" }],
                ["attention", { tr: "Dikkat", en: "Attention" }],
                ["suspended", { tr: "Limit doldu", en: "Over limit" }],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setFilter(k)}
                className={cn("rounded-md px-2 py-1 text-[11.5px] font-medium transition-colors", filter === k ? "bg-violet-soft text-violet" : "text-muted-foreground hover:text-foreground")}
              >
                {t(label)}
              </button>
            ))}
          </div>
        </header>

        {shown.length === 0 ? (
          <div className="grid place-items-center px-6 py-12 text-center text-[13px] text-muted-foreground">
            {rows.length === 0 ? t({ tr: "Henüz kurulumu tamamlayan işletme yok.", en: "No business has finished setup yet." }) : t({ tr: "Bu filtrede işletme yok.", en: "No businesses match." })}
          </div>
        ) : (
          <ul className="divide-y divide-border/60">
            {shown.map((r) => (
              <BusinessRow key={r.id} r={r} lang={lang} date={date} />
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-border bg-card/30">
        <header className="border-b border-border px-3 py-2">
          <h2 className="flex items-center gap-1.5 text-[13px] font-semibold">
            <Icon name="wrench" className="h-3.5 w-3.5 text-violet" />
            {t({ tr: "Bakım", en: "Maintenance" })}
          </h2>
        </header>
        <div className="divide-y divide-border/60">
          <MaintenanceRow
            action={rebuildAssistants}
            icon="refresh-cw"
            title={t({ tr: "Tüm asistanları yeniden kur", en: "Rebuild all assistants" })}
            body={t({
              tr: "Her işletmenin asistanını kayıtlı kurulum bilgilerinden yeniden oluşturur; yeni araçlar ve kurallar böyle devreye girer. Önce her asistanın mevcut ayarı veritabanına yedeklenir; yedeği alınamayan asistana dokunulmaz. Limiti dolmuş asistanlar yedeklenir ama yeniden kurulmaz.",
              en: "Rebuilds every business's assistant from its saved setup, so new tools and rules take effect. Each assistant's current config is backed up to the database first; one whose backup fails is left untouched. Over-limit assistants are backed up but not rebuilt.",
            })}
            confirm={t({ tr: "Tüm asistanlar yedeklenip yeniden kurulacak. Devam edilsin mi?", en: "All assistants will be backed up and rebuilt. Continue?" })}
            button={t({ tr: "Yedekle ve yeniden kur", en: "Back up and rebuild" })}
            labels={{
              rebuilt: { tr: "yeniden kuruldu", en: "rebuilt" },
              backedUp: { tr: "yedeklendi", en: "backed up" },
              skippedSuspended: { tr: "limit nedeniyle atlandı", en: "skipped (over limit)" },
              failed: { tr: "başarısız", en: "failed" },
            }}
            lang={lang}
          />
          <MaintenanceRow
            action={importVapiHistory}
            icon="download"
            title={t({ tr: "Vapi geçmişini içe aktar", en: "Import Vapi history" })}
            body={t({
              tr: "Vapi'de hâlâ duran görüşmeleri (yaklaşık son 14 gün) kendi veritabanımıza kopyalar. Tekrar çalıştırmak güvenlidir.",
              en: "Copies the calls Vapi still holds (roughly the last 14 days) into our own database. Safe to run again.",
            })}
            button={t({ tr: "İçe aktar", en: "Import" })}
            labels={{
              assistants: { tr: "asistan tarandı", en: "assistants scanned" },
              inbound: { tr: "gelen arama", en: "inbound calls" },
              outbound: { tr: "giden arama", en: "outbound calls" },
              failed: { tr: "başarısız", en: "failed" },
            }}
            lang={lang}
          />
        </div>
      </section>

      <section className="rounded-lg border border-border bg-card/30">
        <header className="flex items-center justify-between border-b border-border px-3 py-2">
          <h2 className="flex items-center gap-1.5 text-[13px] font-semibold">
            <Icon name="user-plus" className="h-3.5 w-3.5 text-cyan" />
            {t({ tr: "Kayıt olup kurulumu bitirmeyenler", en: "Signed up, setup not finished" })}
          </h2>
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{pending.length}</span>
        </header>
        {pending.length === 0 ? (
          <div className="grid place-items-center px-6 py-8 text-center text-[12.5px] text-muted-foreground">{t({ tr: "Herkes kurulumu tamamlamış.", en: "Everyone finished setup." })}</div>
        ) : (
          <ul className="divide-y divide-border/60">
            {pending.map((p) => (
              <li key={p.email + p.createdAt} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2.5 text-[13px]">
                <a href={`mailto:${p.email}`} className="min-w-0 flex-1 truncate text-violet hover:underline">{p.email}</a>
                <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10.5px]">
                  {p.confirmed ? t({ tr: "E-posta doğrulandı", en: "Email confirmed" }) : t({ tr: "E-posta doğrulanmadı", en: "Email not confirmed" })}
                </span>
                <span className="font-mono text-[11.5px] tabular-nums text-muted-foreground">{date.format(new Date(p.createdAt))}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** One admin maintenance action with its result counts. */
function MaintenanceRow({
  action,
  icon,
  title,
  body,
  button,
  confirm,
  labels,
  lang,
}: {
  action: (prev: MaintenanceState) => Promise<MaintenanceState>;
  icon: string;
  title: string;
  body: string;
  button: string;
  /** asked before running, for actions that change live assistants */
  confirm?: string;
  labels: Record<string, LL>;
  lang: "tr" | "en";
}) {
  const [state, run, pending] = useActionState<MaintenanceState>(action, { status: "idle" });
  return (
    <form
      action={run}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className="flex flex-wrap items-center gap-3 px-3 py-3"
    >
      <div className="min-w-0 flex-1 basis-[320px]">
        <p className="flex items-center gap-1.5 text-[13px] font-semibold">
          <Icon name={icon} className="h-3.5 w-3.5 text-muted-foreground" />
          {title}
        </p>
        <p className="mt-0.5 text-[12px] leading-snug text-muted-foreground">{body}</p>
        {state.counts && (
          <p className="mt-1 font-mono text-[11.5px] tabular-nums" style={{ color: state.status === "ok" ? "var(--color-booked)" : "var(--color-missed)" }}>
            {Object.entries(state.counts)
              .map(([k, v]) => `${v} ${labels[k]?.[lang] ?? k}`)
              .join(" · ")}
          </p>
        )}
        {state.status === "error" && !state.counts && (
          <p className="mt-1 text-[11.5px] text-destructive">{lang === "tr" ? "Çalıştırılamadı." : "Couldn't run."}</p>
        )}
      </div>
      <button type="submit" disabled={pending} className="h-8 rounded-md border border-border bg-card px-3 text-[12.5px] font-semibold transition-colors hover:bg-muted disabled:opacity-50">
        {pending ? "…" : button}
      </button>
    </form>
  );
}

function Check({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px]", ok ? "bg-violet-soft text-violet" : "bg-muted text-muted-foreground")}>
      <Icon name={ok ? "check" : "minus"} className="h-2.5 w-2.5" />
      {label}
    </span>
  );
}

function BusinessRow({ r, lang, date }: { r: AdminRow; lang: "tr" | "en"; date: Intl.DateTimeFormat }) {
  const t = (v: LL) => v[lang];
  const [state, action, pending] = useActionState<PlanState, FormData>(updatePlan, { status: "idle" });
  const [plan, setPlan] = useState(r.plan);
  const [minutes, setMinutes] = useState(String(r.limit));
  const ratio = r.limit > 0 ? r.usedMinutes / r.limit : 1;
  const pct = Math.min(100, Math.round(ratio * 100));
  const tint = r.suspended || ratio >= 1 ? "var(--color-missed)" : ratio >= 0.8 ? "var(--color-voicemail)" : "var(--color-violet)";

  return (
    <li className="grid gap-3 px-3 py-3 lg:grid-cols-[1.4fr_1fr_1.3fr]">
      <div className="min-w-0">
        <p className="flex items-center gap-2 truncate text-[13.5px] font-semibold">
          {r.name}
          {r.suspended && (
            <span className="rounded px-1.5 py-0.5 font-mono text-[9.5px] font-semibold" style={{ color: "var(--color-missed)", background: "color-mix(in oklch, var(--color-missed) 14%, transparent)" }}>
              {t({ tr: "LİMİT DOLDU", en: "OVER LIMIT" })}
            </span>
          )}
        </p>
        <p className="truncate text-[12px] text-muted-foreground">
          {getSector(r.sector)?.name[lang] ?? r.sector} · <a href={`mailto:${r.ownerEmail}`} className="hover:text-violet">{r.ownerEmail}</a> · {date.format(new Date(r.createdAt))}
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1">
          <Check ok={r.hasAssistant} label={t({ tr: "Asistan", en: "Assistant" })} />
          <Check ok={r.hasCalendar} label={t({ tr: "Takvim", en: "Calendar" })} />
          <Check ok={Boolean(r.line)} label={r.line ?? t({ tr: "Hat yok", en: "No line" })} />
        </div>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between text-[12px]">
          <span className="text-muted-foreground">{t({ tr: "Bu ay", en: "This month" })}</span>
          <span className="font-mono tabular-nums">
            {r.usedMinutes} / {r.limit} {t({ tr: "dk", en: "min" })}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full" style={{ width: `${pct}%`, background: tint }} />
        </div>
        <p className="mt-1 font-mono text-[11px] tabular-nums text-muted-foreground">
          {r.calls} {t({ tr: "arama", en: "calls" })} · ${r.costUsd.toFixed(2)} Vapi
        </p>
      </div>

      <form action={action} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="businessId" value={r.id} />
        <label className="space-y-0.5">
          <span className="block text-[10.5px] text-muted-foreground">{t({ tr: "Plan", en: "Plan" })}</span>
          <select
            name="plan"
            value={plan}
            onChange={(e) => {
              setPlan(e.target.value);
              const p = planById(e.target.value);
              if (p) setMinutes(String(p.minutes));
            }}
            className="h-8 rounded-md border border-input bg-card px-2 text-[12.5px]"
          >
            {PLANS.map((p) => (
              <option key={p.id} value={p.id}>
                {t(p.name)}
                {p.priceTl ? ` · ${p.priceTl.toLocaleString("tr-TR")} ₺` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-0.5">
          <span className="block text-[10.5px] text-muted-foreground">{t({ tr: "Dakika/ay", en: "Min/month" })}</span>
          <input name="minutes" type="number" min={0} max={100000} value={minutes} onChange={(e) => setMinutes(e.target.value)} className="h-8 w-24 rounded-md border border-input bg-card px-2 font-mono text-[12.5px]" />
        </label>
        <button
          type="submit"
          disabled={pending || (plan === r.plan && minutes === String(r.limit))}
          className="h-8 rounded-md px-3 text-[12.5px] font-semibold transition-opacity hover:opacity-90 disabled:opacity-40"
          style={{ background: "var(--color-violet)", color: "var(--color-primary-foreground)" }}
        >
          {pending ? "…" : t({ tr: "Kaydet", en: "Save" })}
        </button>
        {state.status === "ok" && <span className="text-[11.5px]" style={{ color: "var(--color-booked)" }}>{t({ tr: "Kaydedildi", en: "Saved" })}</span>}
        {state.status === "error" && <span className="text-[11.5px] text-destructive">{t({ tr: "Kaydedilemedi", en: "Couldn't save" })}</span>}
      </form>
    </li>
  );
}
