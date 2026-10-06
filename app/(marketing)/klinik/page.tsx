"use client";

import { useActionState } from "react";
import { Icon } from "@/components/ui/icon";
import { useLang } from "@/components/i18n/language-provider";
import { cn } from "@/lib/utils";
import { submitPilot, type PilotState } from "./actions";

type LL = { tr: string; en: string };

/** USHAŞ 2025 figures (via Paraanaliz, 2026); per-patient average is our own division. */
const MARKET: { value: string; label: LL }[] = [
  { value: "1,4M", label: { tr: "yabancı hasta · 2025", en: "international patients · 2025" } },
  { value: "$3,02B", label: { tr: "sağlık turizmi geliri · 2025", en: "health-tourism revenue · 2025" } },
  { value: "~$2.160", label: { tr: "hasta başına ortalama", en: "average per patient" } },
];

const TODAY: { icon: string; title: LL; body: LL }[] = [
  { icon: "phone-incoming", title: { tr: "7/24 telefonu açar", en: "Answers 24/7" }, body: { tr: "Gece, hafta sonu, ameliyattayken — her arama ilk çalışta karşılanır.", en: "Nights, weekends, mid-surgery — every call is picked up on the first ring." } },
  { icon: "calendar-check", title: { tr: "Randevu talebi alır", en: "Takes consultation requests" }, body: { tr: "Ad, telefon, ilgilendiği tedavi ve uygun zamanı alır; talebi tekrar edip onaylar.", en: "Collects name, phone, treatment of interest and a good time, then reads it back." } },
  { icon: "file-text", title: { tr: "Her görüşme panelinizde", en: "Every call in your cockpit" }, body: { tr: "Transkript, ses kaydı ve kısa bir özet — koordinatörünüz sabah kaldığı yerden devam eder.", en: "Transcript, recording and a short summary — your coordinator picks up in the morning." } },
  { icon: "shield-check", title: { tr: "Tıbbi tavsiye vermez", en: "Never gives medical advice" }, body: { tr: "Bilgi toplar ve ekibinize iletir; teşhis ya da fiyat uydurmaz.", en: "It gathers details and hands them to your team — no diagnoses, no invented prices." } },
];

const PILOT_FOCUS: LL[] = [
  { tr: "Kliniğinizin dillerinde konuşma (İngilizce, Arapça, Almanca…)", en: "Speaking your patients' languages (English, Arabic, German…)" },
  { tr: "Görüşme sonrası WhatsApp ile devam", en: "Following up on WhatsApp after the call" },
  { tr: "Tedavi ve paketlerinize özel bilgi", en: "Knowledge of your treatments and packages" },
];

const SPECIALTIES: { value: string; label: LL }[] = [
  { value: "hair", label: { tr: "Saç ekimi", en: "Hair transplant" } },
  { value: "dental", label: { tr: "Diş", en: "Dental" } },
  { value: "aesthetic", label: { tr: "Estetik cerrahi", en: "Aesthetic surgery" } },
  { value: "eye", label: { tr: "Göz", en: "Eye" } },
  { value: "other", label: { tr: "Diğer", en: "Other" } },
];

const VOLUMES: { value: string; label: LL }[] = [
  { value: "lt50", label: { tr: "50'den az", en: "Under 50" } },
  { value: "50-200", label: { tr: "50 – 200", en: "50 – 200" } },
  { value: "200-500", label: { tr: "200 – 500", en: "200 – 500" } },
  { value: "gt500", label: { tr: "500'den fazla", en: "Over 500" } },
];

const LANGUAGES: { value: string; label: LL }[] = [
  { value: "tr", label: { tr: "Türkçe", en: "Turkish" } },
  { value: "en", label: { tr: "İngilizce", en: "English" } },
  { value: "ar", label: { tr: "Arapça", en: "Arabic" } },
  { value: "de", label: { tr: "Almanca", en: "German" } },
  { value: "ru", label: { tr: "Rusça", en: "Russian" } },
  { value: "fr", label: { tr: "Fransızca", en: "French" } },
  { value: "other", label: { tr: "Diğer", en: "Other" } },
];

const inputCls =
  "h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default function ClinicPilotPage() {
  const { lang } = useLang();
  const t = (v: LL) => v[lang];
  const [state, action, pending] = useActionState<PilotState, FormData>(submitPilot, { status: "idle" });

  const errorText =
    state.error === "consent"
      ? t({ tr: "Devam etmek için KVKK onayını işaretleyin.", en: "Please tick the data-processing consent to continue." })
      : state.error === "invalid"
        ? t({ tr: "Klinik adı, ad soyad ve geçerli bir e-posta gerekli.", en: "Clinic name, your name and a valid email are required." })
        : state.error === "server"
          ? t({ tr: "Başvuru şu an kaydedilemedi. Lütfen biraz sonra tekrar deneyin.", en: "We couldn't save your application right now. Please try again shortly." })
          : null;

  return (
    <>
      {/* ═══════════════ HERO ═══════════════ */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 -z-10" style={{ background: "var(--grad-hero)" }} />
        <div className="cockpit-grid pointer-events-none absolute inset-0 -z-10 opacity-[0.3]" />
        <div className="mx-auto max-w-4xl px-4 py-16 text-center lg:py-24">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/60 px-3 py-1 text-[12.5px] text-muted-foreground backdrop-blur">
            <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-violet" />
            {t({ tr: "Klinikler için ücretsiz pilot programı", en: "Free pilot program for clinics" })}
          </span>
          <h1 className="mt-5 font-display text-[36px] font-bold leading-[1.06] tracking-tight sm:text-[52px]">
            {t({ tr: "Gece 3'te arayan hasta da", en: "The patient calling at 3 AM" })}
            <br />
            <span className="display-accent">{t({ tr: "karşılansın.", en: "deserves an answer too." })}</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-[16px] leading-relaxed text-muted-foreground">
            {t({
              tr: "Hastalarınız farklı saat dilimlerinden arıyor. Solenne, koordinatörünüz yokken telefonu sıcak bir sesle açar, talebi eksiksiz alır ve sabah her şeyi panelinizde hazır bulursunuz.",
              en: "Your patients call from different time zones. When your coordinator is away, Solenne answers warmly, captures the request in full, and everything is waiting in your cockpit in the morning.",
            })}
          </p>
          <a
            href="#basvuru"
            className="mt-8 inline-flex items-center gap-2 rounded-lg px-6 py-3 text-[15px] font-semibold transition-all hover:opacity-90 active:scale-[0.98]"
            style={{ background: "var(--color-violet)", color: "var(--color-primary-foreground)" }}
          >
            {t({ tr: "Pilot için başvurun", en: "Apply for the pilot" })}
            <Icon name="arrow-down" className="h-4 w-4" />
          </a>

          <div className="mx-auto mt-12 grid max-w-2xl grid-cols-3 gap-px overflow-hidden rounded-xl border border-border bg-border">
            {MARKET.map((m) => (
              <div key={m.value} className="bg-card/60 px-3 py-4">
                <div className="font-mono text-[18px] font-bold tabular-nums text-violet">{m.value}</div>
                <div className="mt-0.5 text-[11px] leading-tight text-muted-foreground">{t(m.label)}</div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground/80">
            {t({ tr: "Kaynak: USHAŞ 2025 verileri. Hasta başına ortalama, gelirin hasta sayısına bölünmesiyle hesaplanmıştır.", en: "Source: USHAŞ 2025 data. Per-patient average = revenue ÷ patient count." })}
          </p>
        </div>
      </section>

      {/* ═══════════════ WHAT IT DOES TODAY ═══════════════ */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-violet">{t({ tr: "Bugün hazır olanlar", en: "Ready today" })}</p>
          <h2 className="mt-2 font-display text-[28px] font-bold tracking-tight sm:text-[34px]">
            {t({ tr: "Hiçbir hasta talebi cevapsız kalmasın.", en: "No patient inquiry left unanswered." })}
          </h2>
        </div>
        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {TODAY.map((f) => (
            <div key={f.title.en} className="rounded-xl border border-border bg-card/30 p-5">
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-violet-soft text-violet">
                <Icon name={f.icon} className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-[15px] font-semibold">{t(f.title)}</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{t(f.body)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ═══════════════ PILOT ═══════════════ */}
      <section id="basvuru" className="scroll-mt-20 border-y border-border bg-card/20 py-16">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-violet">{t({ tr: "Pilot programı", en: "Pilot program" })}</p>
            <h2 className="mt-2 font-display text-[28px] font-bold leading-tight tracking-tight sm:text-[34px]">
              {t({ tr: "1 ay ücretsiz, birlikte kuralım.", en: "One month free — we set it up together." })}
            </h2>
            <ul className="mt-6 space-y-2.5">
              {[
                { tr: "Kurulum ücreti yok, kredi kartı gerekmez", en: "No setup fee, no credit card" },
                { tr: "Asistanı kliniğinizin bilgileriyle birlikte hazırlıyoruz", en: "We prepare the assistant with your clinic's details" },
                { tr: "Ay sonunda kaç talebin kurtarıldığını birlikte görüyoruz", en: "At month end we review how many inquiries were saved" },
                { tr: "Sınırlı sayıda klinikle çalışıyoruz", en: "We're working with a limited number of clinics" },
              ].map((b) => (
                <li key={b.en} className="flex items-start gap-2.5 text-[14px]">
                  <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-violet" />
                  <span className="text-foreground/90">{t(b)}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 rounded-xl border border-border bg-background/50 p-5">
              <p className="font-mono text-[10.5px] uppercase tracking-wider text-muted-foreground">
                {t({ tr: "Pilotta ihtiyacınıza göre önceliklendireceklerimiz", en: "What we'll prioritise with you during the pilot" })}
              </p>
              <ul className="mt-3 space-y-2">
                {PILOT_FOCUS.map((p) => (
                  <li key={p.en} className="flex items-start gap-2.5 text-[13.5px] text-muted-foreground">
                    <Icon name="sparkles" className="mt-0.5 h-4 w-4 shrink-0 text-cyan" />
                    {t(p)}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[12px] text-muted-foreground/80">
                {t({ tr: "Solenne şu an Türkçe konuşuyor; diğer diller pilot kapsamında kliniğinize göre ayarlanır.", en: "Solenne speaks Turkish today; other languages are configured for your clinic during the pilot." })}
              </p>
            </div>
          </div>

          {/* form */}
          <div className="rounded-2xl border border-border bg-background/70 p-5 shadow-pop sm:p-6">
            {state.status === "ok" ? (
              <div className="grid min-h-[420px] place-items-center text-center">
                <div>
                  <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-violet-soft text-violet">
                    <Icon name="check" className="h-7 w-7" />
                  </span>
                  <h3 className="mt-4 font-display text-[22px] font-bold">{t({ tr: "Başvurunuz alındı.", en: "Application received." })}</h3>
                  <p className="mt-2 max-w-sm text-[14px] text-muted-foreground">
                    {t({ tr: "Teşekkürler! Kısa süre içinde e-posta ile size dönüş yapacağız.", en: "Thank you! We'll get back to you by email shortly." })}
                  </p>
                </div>
              </div>
            ) : (
              <form action={action} className="space-y-4">
                <input type="hidden" name="locale" value={lang} />
                {/* honeypot — hidden from people, tempting for bots */}
                <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                  <label>
                    Website
                    <input name="website" tabIndex={-1} autoComplete="off" />
                  </label>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t({ tr: "Klinik adı", en: "Clinic name" })} required>
                    <input name="clinic" required maxLength={200} className={inputCls} />
                  </Field>
                  <Field label={t({ tr: "Ad soyad", en: "Your name" })} required>
                    <input name="contact" required maxLength={200} autoComplete="name" className={inputCls} />
                  </Field>
                  <Field label={t({ tr: "E-posta", en: "Email" })} required>
                    <input name="email" type="email" required autoComplete="email" className={inputCls} />
                  </Field>
                  <Field label={t({ tr: "Telefon", en: "Phone" })}>
                    <input name="phone" type="tel" autoComplete="tel" className={inputCls} />
                  </Field>
                  <Field label={t({ tr: "Şehir", en: "City" })}>
                    <input name="city" maxLength={80} className={inputCls} />
                  </Field>
                  <Field label={t({ tr: "Alan", en: "Specialty" })}>
                    <select name="specialty" defaultValue="" className={inputCls}>
                      <option value="" disabled>{t({ tr: "Seçin", en: "Choose" })}</option>
                      {SPECIALTIES.map((s) => (
                        <option key={s.value} value={s.value}>{t(s.label)}</option>
                      ))}
                    </select>
                  </Field>
                </div>

                <Field label={t({ tr: "Aylık hasta talebi (telefon + mesaj)", en: "Monthly patient inquiries (calls + messages)" })}>
                  <select name="volume" defaultValue="" className={inputCls}>
                    <option value="" disabled>{t({ tr: "Seçin", en: "Choose" })}</option>
                    {VOLUMES.map((v) => (
                      <option key={v.value} value={v.value}>{t(v.label)}</option>
                    ))}
                  </select>
                </Field>

                <fieldset>
                  <legend className="text-[13px] font-medium">{t({ tr: "Hastalarınız hangi dilleri konuşuyor?", en: "Which languages do your patients speak?" })}</legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {LANGUAGES.map((l) => (
                      <label key={l.value} className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-[12.5px] has-[:checked]:border-violet/60 has-[:checked]:bg-violet-soft has-[:checked]:text-violet">
                        <input type="checkbox" name="languages" value={l.value} className="sr-only" />
                        {t(l.label)}
                      </label>
                    ))}
                  </div>
                </fieldset>

                <Field label={t({ tr: "Eklemek istedikleriniz", en: "Anything else?" })}>
                  <textarea name="message" rows={3} maxLength={2000} className={cn(inputCls, "h-auto py-2")} />
                </Field>

                <label className="flex items-start gap-2.5 text-[12.5px] leading-snug text-muted-foreground">
                  <input type="checkbox" name="kvkk" className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-violet)]" />
                  <span>
                    {t({
                      tr: "Bu formdaki bilgilerimin, pilot başvurumla ilgili benimle iletişime geçilmesi amacıyla Solenne tarafından işlenmesini ve saklanmasını kabul ediyorum.",
                      en: "I agree that Solenne may process and store the details in this form to contact me about my pilot application.",
                    })}
                  </span>
                </label>

                {errorText && (
                  <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {errorText}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={pending}
                  className="flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-[15px] font-semibold transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-60"
                  style={{ background: "var(--color-violet)", color: "var(--color-primary-foreground)" }}
                >
                  {pending && <Icon name="loader" className="h-4 w-4 animate-spin" />}
                  {t({ tr: "Başvuruyu gönder", en: "Send application" })}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[13px] font-medium">
        {label}
        {required && <span className="text-violet"> *</span>}
      </span>
      {children}
    </label>
  );
}
