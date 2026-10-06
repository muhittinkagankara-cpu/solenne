"use client";

import { Icon } from "@/components/ui/icon";
import { useLang } from "@/components/i18n/language-provider";
import { getSector, typeLabel } from "@/lib/sectors";

export interface Application {
  id: string;
  created_at: string;
  sector: string;
  /** business name (column kept from the clinic-only version) */
  clinic_name: string;
  contact_name: string;
  email: string;
  phone: string | null;
  city: string | null;
  specialty: string | null;
  monthly_inquiries: string | null;
  languages: string[];
  message: string | null;
  locale: string | null;
}

const VOLUME: Record<string, string> = { lt50: "<50", "50-200": "50–200", "200-500": "200–500", gt500: "500+" };

/** Pilot applications from the /pilot sector pages, newest first. */
export function ApplicationsView({ applications, failed }: { applications: Application[]; failed: boolean }) {
  const { lang } = useLang();
  const fmt = new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : "en-GB", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  });

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-4 p-3 sm:p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[20px] font-bold tracking-tight">{lang === "tr" ? "Pilot başvuruları" : "Pilot applications"}</h1>
          <p className="text-[13px] text-muted-foreground">
            {lang === "tr" ? "/pilot sayfalarındaki formdan gelen başvurular." : "Applications from the /pilot forms."}
          </p>
        </div>
        <span className="font-mono text-[12px] tabular-nums text-muted-foreground">
          {applications.length} {lang === "tr" ? "başvuru" : "applications"}
        </span>
      </div>

      {failed ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {lang === "tr" ? "Başvurular yüklenemedi." : "Couldn't load applications."}
        </p>
      ) : applications.length === 0 ? (
        <div className="grid place-items-center rounded-lg border border-border bg-card/30 px-6 py-16 text-center text-[13px] text-muted-foreground">
          {lang === "tr" ? "Henüz başvuru yok. /pilot sayfalarının linkini paylaşın." : "No applications yet. Share the /pilot links."}
        </div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {applications.map((a) => (
            <li key={a.id} className="rounded-lg border border-border bg-card/30 p-4">
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-violet-soft text-violet">
                  <Icon name={getSector(a.sector)?.icon ?? "building-2"} className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold leading-tight">{a.clinic_name}</p>
                  <p className="truncate text-[12px] text-muted-foreground">
                    {a.contact_name}
                    {a.city ? ` · ${a.city}` : ""}
                  </p>
                </div>
                <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{fmt.format(new Date(a.created_at))}</span>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5 font-mono text-[10.5px]">
                <span className="rounded bg-violet-soft px-1.5 py-0.5 text-violet">{getSector(a.sector)?.name[lang] ?? a.sector}</span>
                {a.specialty && <span className="rounded bg-muted px-1.5 py-0.5">{typeLabel(a.sector, a.specialty)?.[lang] ?? a.specialty}</span>}
                {a.monthly_inquiries && (
                  <span className="rounded bg-muted px-1.5 py-0.5">
                    {VOLUME[a.monthly_inquiries] ?? a.monthly_inquiries} {lang === "tr" ? "talep/ay" : "inquiries/mo"}
                  </span>
                )}
                {a.languages.map((l) => (
                  <span key={l} className="rounded bg-cyan-soft px-1.5 py-0.5 uppercase text-cyan">{l}</span>
                ))}
              </div>

              {a.message && <p className="mt-3 whitespace-pre-wrap text-[12.5px] leading-snug text-foreground/90">{a.message}</p>}

              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-border/60 pt-2.5 text-[12.5px]">
                <a href={`mailto:${a.email}`} className="inline-flex items-center gap-1.5 text-violet hover:underline">
                  <Icon name="mail" className="h-3.5 w-3.5" />
                  {a.email}
                </a>
                {a.phone && (
                  <a href={`tel:${a.phone}`} className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground">
                    <Icon name="phone" className="h-3.5 w-3.5" />
                    {a.phone}
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
