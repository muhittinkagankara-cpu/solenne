"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { useLang } from "@/components/i18n/language-provider";
import { cn } from "@/lib/utils";

export interface ApptRow {
  id: string;
  starts_at: string;
  customer_name: string;
  customer_phone: string | null;
  service: string | null;
  status: "booked" | "cancelled";
  reminder_consent: boolean;
  reminder_status: "pending" | "calling" | "confirmed" | "cancelled" | "no_answer" | "failed" | "skipped";
}

export interface WaitRow {
  id: string;
  created_at: string;
  wanted_date: string;
  customer_name: string;
  customer_phone: string;
  service: string | null;
  status: "waiting" | "offered";
}

type LL = { tr: string; en: string };

const REMINDER: Record<ApptRow["reminder_status"], { label: LL; tint: string }> = {
  pending: { label: { tr: "Hatırlatma bekliyor", en: "Reminder pending" }, tint: "var(--color-voicemail)" },
  calling: { label: { tr: "Hatırlatma araması yapıldı", en: "Reminder call placed" }, tint: "var(--color-transfer)" },
  confirmed: { label: { tr: "Geleceğini teyit etti", en: "Confirmed" }, tint: "var(--color-booked)" },
  cancelled: { label: { tr: "İptal etti", en: "Cancelled" }, tint: "var(--color-missed)" },
  no_answer: { label: { tr: "Ulaşılamadı", en: "No answer" }, tint: "var(--color-muted-foreground)" },
  failed: { label: { tr: "Arama başarısız", en: "Call failed" }, tint: "var(--color-missed)" },
  skipped: { label: { tr: "Hatırlatma yok", en: "No reminder" }, tint: "var(--color-muted-foreground)" },
};

/** Upcoming bookings, reminder status (only for callers who consented) and the waitlist. */
export function AppointmentsView({
  appointments,
  waitlist,
  calendarConnected,
  outboundReady,
  now,
}: {
  appointments: ApptRow[];
  waitlist: WaitRow[];
  calendarConnected: boolean;
  outboundReady: boolean;
  /** request time (ms), so past bookings can be dimmed without reading the clock in render */
  now: number;
}) {
  const { lang } = useLang();
  const t = (v: LL) => v[lang];
  const fmt = new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : "en-GB", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });
  const fmtDay = new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : "en-GB", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "Europe/Istanbul" });

  return (
    <div className="mx-auto w-full max-w-[1000px] space-y-4 p-3 sm:p-4">
      <div>
        <h1 className="font-display text-[20px] font-bold tracking-tight">{t({ tr: "Randevular", en: "Appointments" })}</h1>
        <p className="text-[13px] text-muted-foreground">
          {t({
            tr: "Asistanın takviminize yazdığı randevular. Hatırlatma araması yalnızca izin veren müşterilere yapılır.",
            en: "Bookings the assistant wrote to your calendar. Reminder calls go only to customers who agreed.",
          })}
        </p>
      </div>

      {!calendarConnected && (
        <Notice icon="calendar-x" tone="warn">
          {t({ tr: "Takvim bağlı değil — asistan şu an sadece randevu talebi not alıyor.", en: "No calendar connected — the assistant only takes requests for now." })}{" "}
          <Link href="/kurulum" className="font-semibold underline underline-offset-2">{t({ tr: "Takvimi bağla", en: "Connect calendar" })}</Link>
        </Notice>
      )}
      {!outboundReady && (
        <Notice icon="phone-off" tone="info">
          {t({
            tr: "Hatırlatma ve bekleme listesi aramaları, Türkiye'yi arayabilen bir numara tanımlanınca başlayacak. O zamana kadar izinler kaydediliyor, kimse aranmıyor.",
            en: "Reminder and waitlist calls start once a number that can dial Turkey is configured. Until then consents are recorded and nobody is called.",
          })}
        </Notice>
      )}

      <section className="rounded-lg border border-border bg-card/30">
        <header className="flex items-center justify-between border-b border-border px-3 py-2">
          <h2 className="flex items-center gap-1.5 text-[13px] font-semibold">
            <Icon name="calendar-check" className="h-3.5 w-3.5 text-violet" />
            {t({ tr: "Randevular", en: "Bookings" })}
          </h2>
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{appointments.length}</span>
        </header>
        {appointments.length === 0 ? (
          <div className="grid place-items-center px-6 py-12 text-center text-[13px] text-muted-foreground">
            {t({ tr: "Asistanın oluşturduğu randevular burada görünecek.", en: "Bookings the assistant makes will show up here." })}
          </div>
        ) : (
          <ul className="divide-y divide-border/60">
            {appointments.map((a) => {
              const r = REMINDER[a.reminder_status];
              const past = Date.parse(a.starts_at) < now;
              return (
                <li key={a.id} className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2.5", (past || a.status === "cancelled") && "opacity-60")}>
                  <span className="w-[150px] font-mono text-[12px] tabular-nums">{fmt.format(new Date(a.starts_at))}</span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("text-[13px] font-medium", a.status === "cancelled" && "line-through")}>{a.customer_name}</span>
                    {a.service && <span className="text-[12px] text-muted-foreground"> · {a.service}</span>}
                    {a.customer_phone && <span className="block font-mono text-[11px] text-muted-foreground">{a.customer_phone}</span>}
                  </span>
                  <span
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[10.5px] font-semibold"
                    style={{ color: r.tint, background: `color-mix(in oklch, ${r.tint} 14%, transparent)` }}
                  >
                    <Icon name={a.reminder_consent ? "bell" : "bell-off"} className="h-2.5 w-2.5" />
                    {t(r.label)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-border bg-card/30">
        <header className="flex items-center justify-between border-b border-border px-3 py-2">
          <h2 className="flex items-center gap-1.5 text-[13px] font-semibold">
            <Icon name="list-ordered" className="h-3.5 w-3.5 text-cyan" />
            {t({ tr: "Bekleme listesi", en: "Waitlist" })}
          </h2>
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{waitlist.length}</span>
        </header>
        {waitlist.length === 0 ? (
          <div className="grid place-items-center px-6 py-8 text-center text-[12.5px] text-muted-foreground">
            {t({ tr: "Dolu günler için bekleyen kimse yok. İptal olunca listedeki ilk kişi aranır.", en: "Nobody waiting. When a booking is cancelled, the first person on the list is called." })}
          </div>
        ) : (
          <ul className="divide-y divide-border/60">
            {waitlist.map((w) => (
              <li key={w.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2.5">
                <span className="w-[150px] font-mono text-[12px] tabular-nums">{fmtDay.format(new Date(`${w.wanted_date}T12:00:00+03:00`))}</span>
                <span className="min-w-0 flex-1 text-[13px]">
                  {w.customer_name}
                  {w.service && <span className="text-[12px] text-muted-foreground"> · {w.service}</span>}
                  <span className="block font-mono text-[11px] text-muted-foreground">{w.customer_phone}</span>
                </span>
                <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10.5px]">
                  {w.status === "offered" ? t({ tr: "Arandı, yer teklif edildi", en: "Called with an offer" }) : t({ tr: "Bekliyor", en: "Waiting" })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Notice({ icon, tone, children }: { icon: string; tone: "warn" | "info"; children: React.ReactNode }) {
  const tint = tone === "warn" ? "var(--color-voicemail)" : "var(--color-transfer)";
  return (
    <p className="flex items-start gap-2 rounded-lg border px-3 py-2 text-[12.5px] leading-snug" style={{ borderColor: `color-mix(in oklch, ${tint} 40%, transparent)`, background: `color-mix(in oklch, ${tint} 8%, transparent)` }}>
      <Icon name={icon} className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: tint }} />
      <span>{children}</span>
    </p>
  );
}
