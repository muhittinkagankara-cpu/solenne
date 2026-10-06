"use client";

import { useActionState, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { useLang } from "@/components/i18n/language-provider";
import { COLLECT_OPTIONS, DEFAULT_COLLECT } from "@/lib/assistant-template";
import { SECTORS, getSector } from "@/lib/sectors";
import { cn } from "@/lib/utils";
import { saveSetup, type SetupState } from "./actions";

type LL = { tr: string; en: string };

export interface SetupDefaults {
  name: string;
  sector: string;
  type: string;
  city: string;
  address: string;
  hours: string;
  services: string;
  extra: string;
  collect: string[];
  calendarId: string;
  slotMinutes: number;
  openDays: number[];
  openTime: string;
  closeTime: string;
}

const WEEKDAYS: { value: number; label: LL }[] = [
  { value: 1, label: { tr: "Pzt", en: "Mon" } },
  { value: 2, label: { tr: "Sal", en: "Tue" } },
  { value: 3, label: { tr: "Çar", en: "Wed" } },
  { value: 4, label: { tr: "Per", en: "Thu" } },
  { value: 5, label: { tr: "Cum", en: "Fri" } },
  { value: 6, label: { tr: "Cmt", en: "Sat" } },
  { value: 7, label: { tr: "Paz", en: "Sun" } },
];

const inputCls =
  "h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Plain-language business details → the business's own phone assistant. */
export function SetupForm({ defaults, calendarEmail }: { defaults: SetupDefaults | null; calendarEmail: string | null }) {
  const { lang } = useLang();
  const t = (v: LL) => v[lang];
  const editing = Boolean(defaults);
  const [sectorSlug, setSectorSlug] = useState(defaults?.sector ?? "");
  const [name, setName] = useState(defaults?.name ?? "");
  const [collect, setCollect] = useState<string[]>(defaults?.collect ?? []);
  const [openDays, setOpenDays] = useState<number[]>(defaults?.openDays ?? [1, 2, 3, 4, 5, 6]);
  const [copied, setCopied] = useState(false);
  const [state, action, pending] = useActionState<SetupState, FormData>(saveSetup, { status: "idle" });
  const sector = getSector(sectorSlug);

  function pickSector(slug: string) {
    setSectorSlug(slug);
    // Fresh setups get the sector's sensible defaults; edits keep the owner's choice.
    if (!editing) setCollect(DEFAULT_COLLECT[slug] ?? ["name", "phone"]);
  }

  const errorText =
    state.error === "invalid"
      ? t({ tr: "İşletme adı ve sektör gerekli.", en: "Business name and sector are required." })
      : state.error === "hours"
        ? t({ tr: "Açılış saati kapanıştan önce olmalı.", en: "Opening time must be before closing time." })
        : state.error === "calendar"
          ? t({ tr: "Takvime erişilemedi. Takvimi aşağıdaki adresle 'Etkinliklerde değişiklik yapma' izniyle paylaştığınızdan ve takvim kimliğini doğru yazdığınızdan emin olun.", en: "Couldn't access the calendar. Make sure it's shared with the address below with 'Make changes to events' and the calendar ID is right." })
      : state.error === "vapi"
        ? t({ tr: "Asistan oluşturulamadı. Lütfen biraz sonra tekrar deneyin.", en: "Couldn't create the assistant. Please try again shortly." })
        : state.error === "db" || state.error === "auth"
          ? t({ tr: "Kaydedilemedi. Lütfen tekrar giriş yapıp deneyin.", en: "Couldn't save. Please sign in again and retry." })
          : null;

  return (
    <div className="mx-auto w-full max-w-[860px] space-y-4 p-3 sm:p-4">
      <div>
        <h1 className="font-display text-[20px] font-bold tracking-tight">
          {editing ? t({ tr: "Asistanı düzenle", en: "Edit your assistant" }) : t({ tr: "Asistanınızı kurun", en: "Set up your assistant" })}
        </h1>
        <p className="text-[13px] text-muted-foreground">
          {t({
            tr: "İşletmenizi düz cümlelerle anlatın; Solenne bu bilgilerle telefonu açar. Bilmediği hiçbir şeyi uydurmaz.",
            en: "Describe your business in plain words — Solenne answers the phone with exactly this. It never makes up what isn't here.",
          })}
        </p>
      </div>

      <form action={action} className="space-y-4">
        {/* 1 · sector */}
        <Section n={1} title={t({ tr: "Sektörünüz", en: "Your sector" })}>
          <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {SECTORS.map((s) => (
              <label
                key={s.slug}
                className={cn(
                  "flex cursor-pointer flex-col gap-1.5 rounded-lg border p-3 text-[13px] transition-colors",
                  sectorSlug === s.slug ? "border-violet/60 bg-violet-soft" : "border-border bg-card hover:border-violet/30",
                )}
              >
                <input type="radio" name="sector" value={s.slug} checked={sectorSlug === s.slug} onChange={() => pickSector(s.slug)} className="sr-only" required />
                <Icon name={s.icon} className="h-4 w-4 text-violet" />
                <span className="font-semibold">{t(s.name)}</span>
              </label>
            ))}
          </div>
        </Section>

        {/* 2 · business */}
        <Section n={2} title={t({ tr: "İşletme bilgileri", en: "Business details" })}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t({ tr: "İşletme adı", en: "Business name" })} required>
              <input name="name" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder={t({ tr: "ör. Işıltı Güzellik Salonu", en: "e.g. Glow Beauty Studio" })} />
            </Field>
            <Field label={t({ tr: "İşletme türü", en: "Business type" })}>
              <select key={sectorSlug} name="type" defaultValue={defaults?.sector === sectorSlug ? defaults.type : ""} disabled={!sector} className={inputCls}>
                <option value="">{t({ tr: "Seçin", en: "Choose" })}</option>
                {sector?.types.map((ty) => (
                  <option key={ty.value} value={ty.value}>{t(ty.label)}</option>
                ))}
              </select>
            </Field>
            <Field label={t({ tr: "Şehir", en: "City" })}>
              <input name="city" maxLength={80} defaultValue={defaults?.city} className={inputCls} placeholder={t({ tr: "ör. İstanbul", en: "e.g. Istanbul" })} />
            </Field>
            <Field label={t({ tr: "Adres", en: "Address" })}>
              <input name="address" maxLength={300} defaultValue={defaults?.address} className={inputCls} placeholder={t({ tr: "ör. Moda Cad. No:12, Kadıköy", en: "e.g. 12 Moda St, Kadıköy" })} />
            </Field>
          </div>
          <Field label={t({ tr: "Çalışma saatleri", en: "Opening hours" })}>
            <input name="hours" maxLength={300} defaultValue={defaults?.hours} className={inputCls} placeholder={t({ tr: "ör. Pzt–Cmt 09:00–19:00, Pazar kapalı", en: "e.g. Mon–Sat 9am–7pm, closed Sunday" })} />
          </Field>
          <Field label={t({ tr: "Hizmetler ve fiyatlar", en: "Services & prices" })} hint={t({ tr: "Asistan sadece burada yazan fiyatları söyler. Boş bırakırsanız fiyat sorularını size iletir.", en: "The assistant only quotes prices written here. Leave empty and it passes price questions to you." })}>
            <textarea name="services" rows={4} maxLength={2000} defaultValue={defaults?.services} className={cn(inputCls, "h-auto py-2")} placeholder={t({ tr: "ör.\nSaç kesimi: 500 TL\nFön: 300 TL\nBoya: 1.500 TL'den başlayan fiyatlarla", en: "e.g.\nHaircut: 500 TL\nBlow-dry: 300 TL" })} />
          </Field>
          <Field label={t({ tr: "Bilmesi gereken diğer şeyler", en: "Anything else it should know" })}>
            <textarea name="extra" rows={3} maxLength={2000} defaultValue={defaults?.extra} className={cn(inputCls, "h-auto py-2")} placeholder={t({ tr: "ör. Otopark yok, karşıdaki açık otoparkı öneriyoruz. Kredi kartı geçerli.", en: "e.g. No parking — we suggest the lot opposite. Cards accepted." })} />
          </Field>
        </Section>

        {/* 3 · what to collect */}
        <Section n={3} title={t({ tr: "Arayandan hangi bilgileri alsın?", en: "What should it ask callers for?" })}>
          <div className="flex flex-wrap gap-2">
            {COLLECT_OPTIONS.map((o) => {
              const on = collect.includes(o.value);
              return (
                <label key={o.value} className={cn("inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[12.5px] transition-colors", on ? "border-violet/60 bg-violet-soft text-violet" : "border-border bg-card")}>
                  <input
                    type="checkbox"
                    name="collect"
                    value={o.value}
                    checked={on}
                    onChange={() => setCollect((c) => (on ? c.filter((x) => x !== o.value) : [...c, o.value]))}
                    className="sr-only"
                  />
                  {on && <Icon name="check" className="h-3 w-3" />}
                  {t(o.label)}
                </label>
              );
            })}
          </div>
        </Section>

        {/* 4 · hours + calendar */}
        <Section n={4} title={t({ tr: "Çalışma düzeni ve takvim", en: "Hours & calendar" })}>
          <div className="space-y-1.5">
            <span className="text-[13px] font-medium">{t({ tr: "Açık günler", en: "Open days" })}</span>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map((d) => {
                const on = openDays.includes(d.value);
                return (
                  <label key={d.value} className={cn("inline-flex w-12 cursor-pointer justify-center rounded-md border py-1.5 text-[12.5px] transition-colors", on ? "border-violet/60 bg-violet-soft text-violet" : "border-border bg-card text-muted-foreground")}>
                    <input
                      type="checkbox"
                      name="openDays"
                      value={d.value}
                      checked={on}
                      onChange={() => setOpenDays((x) => (on ? x.filter((v) => v !== d.value) : [...x, d.value].sort()))}
                      className="sr-only"
                    />
                    {t(d.label)}
                  </label>
                );
              })}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t({ tr: "Açılış", en: "Opens" })}>
              <input type="time" name="openTime" defaultValue={defaults?.openTime ?? "09:00"} className={inputCls} />
            </Field>
            <Field label={t({ tr: "Kapanış", en: "Closes" })}>
              <input type="time" name="closeTime" defaultValue={defaults?.closeTime ?? "18:00"} className={inputCls} />
            </Field>
            <Field label={t({ tr: "Randevu süresi", en: "Appointment length" })}>
              <select name="slotMinutes" defaultValue={String(defaults?.slotMinutes ?? 30)} className={inputCls}>
                {[15, 20, 30, 45, 60, 90, 120].map((m) => (
                  <option key={m} value={m}>{m} {t({ tr: "dk", en: "min" })}</option>
                ))}
              </select>
            </Field>
          </div>

          <div className="rounded-lg border border-border bg-background/60 p-3">
            <p className="flex items-center gap-1.5 text-[13px] font-semibold">
              <Icon name="calendar-check" className="h-4 w-4 text-violet" />
              {t({ tr: "Google Takvim bağla (isteğe bağlı)", en: "Connect Google Calendar (optional)" })}
            </p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              {t({
                tr: "Bağlarsanız asistan boş saatleri kontrol edip randevuyu doğrudan takviminize yazar. Bağlamazsanız sadece talebi not alır.",
                en: "Connected, the assistant checks free slots and books straight into your calendar. Otherwise it only takes requests.",
              })}
            </p>
            {calendarEmail ? (
              <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[12.5px] leading-snug">
                <li>{t({ tr: "Google Takvim'i bilgisayardan açın, sol taraftaki takviminizin yanındaki ⋮ → Ayarlar ve paylaşım.", en: "Open Google Calendar on a computer, ⋮ next to your calendar → Settings and sharing." })}</li>
                <li>
                  {t({ tr: "“Belirli kişilerle paylaş” → Kişi ekle → şu adresi yapıştırın:", en: "“Share with specific people” → Add people → paste this address:" })}
                  <span className="mt-1 flex items-center gap-2">
                    <code className="truncate rounded bg-muted px-2 py-1 font-mono text-[11.5px]">{calendarEmail}</code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(calendarEmail).then(() => setCopied(true), () => {});
                      }}
                      className="shrink-0 rounded-md border border-border px-2 py-1 text-[11.5px] transition-colors hover:bg-muted"
                    >
                      {copied ? t({ tr: "Kopyalandı", en: "Copied" }) : t({ tr: "Kopyala", en: "Copy" })}
                    </button>
                  </span>
                </li>
                <li>{t({ tr: "İzin olarak “Etkinliklerde değişiklik yapma”yı seçip Gönder'e basın.", en: "Choose “Make changes to events” and press Send." })}</li>
                <li>{t({ tr: "Aynı sayfada “Takvimi entegre et” bölümündeki Takvim kimliğini aşağıya yazın (kişisel takvimde genelde Gmail adresinizdir).", en: "Copy the Calendar ID from “Integrate calendar” on the same page (usually your Gmail address for your main calendar)." })}</li>
              </ol>
            ) : (
              <p className="mt-2 text-[12px] text-destructive">{t({ tr: "Takvim bağlantısı sunucuda yapılandırılmamış.", en: "Calendar connection isn't configured on the server." })}</p>
            )}
            <div className="mt-3">
              <Field label={t({ tr: "Takvim kimliği", en: "Calendar ID" })} hint={t({ tr: "Boş bırakırsanız takvim bağlanmaz.", en: "Leave empty to skip the calendar." })}>
                <input name="calendarId" type="email" defaultValue={defaults?.calendarId} disabled={!calendarEmail} className={inputCls} placeholder="ornek@gmail.com" />
              </Field>
            </div>
          </div>
        </Section>

        {/* preview */}
        <div className="rounded-lg border border-border bg-background/60 p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{t({ tr: "Telefonu açınca şöyle diyecek", en: "When it picks up, it will say" })}</p>
          <p className="mt-1.5 text-[13.5px] leading-snug">
            “{t({ tr: "Merhaba", en: "Merhaba" })}, {name.trim() || t({ tr: "[İşletme adı]", en: "[Business name]" })} adına ben Solenne, yapay zekâ destekli asistanınız. Görüşmemiz hizmet kalitesi için kaydedilebilir. Size nasıl yardımcı olabilirim?”
          </p>
        </div>

        {errorText && (
          <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {errorText}
          </p>
        )}

        <button
          type="submit"
          disabled={pending || !sectorSlug}
          className="flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-[15px] font-semibold transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-60 sm:w-auto sm:px-8"
          style={{ background: "var(--color-violet)", color: "var(--color-primary-foreground)" }}
        >
          {pending ? <Icon name="loader" className="h-4 w-4 animate-spin" /> : <Icon name="sparkles" className="h-4 w-4" />}
          {editing ? t({ tr: "Asistanı güncelle", en: "Update assistant" }) : t({ tr: "Asistanımı oluştur", en: "Create my assistant" })}
        </button>
      </form>
    </div>
  );
}

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-lg border border-border bg-card/30 p-4">
      <h2 className="flex items-center gap-2 text-[14px] font-semibold">
        <span className="grid h-5 w-5 place-items-center rounded-full bg-violet-soft font-mono text-[10.5px] text-violet">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[13px] font-medium">
        {label}
        {required && <span className="text-violet"> *</span>}
      </span>
      {children}
      {hint && <span className="block text-[11.5px] text-muted-foreground">{hint}</span>}
    </label>
  );
}
