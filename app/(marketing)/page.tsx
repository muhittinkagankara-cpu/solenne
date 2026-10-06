"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import appConfig from "@/app.config";
import { Icon } from "@/components/ui/icon";
import { LogoMark } from "@/components/ui/logo";
import { Waveform } from "@/components/app/waveform";
import { useLang } from "@/components/i18n/language-provider";
import { TESTIMONIALS, USE_CASES, COMPARE, HOW_STEPS, DEMO_SCRIPT, type CompareRow } from "@/lib/marketing";
import { cn } from "@/lib/utils";

type LL = { tr: string; en: string };

export default function LandingPage() {
  const { t, lang } = useLang();
  const m = appConfig.marketing;
  const tt = (v: LL) => v[lang];

  return (
    <>
      <Hero t={t} tt={tt} m={m} lang={lang} />
      <LiveDemo lang={lang} />
      <Features t={t} m={m} />
      <HowItWorks lang={lang} t={t} />
      <BuilderShowcase lang={lang} />
      <UseCases lang={lang} t={t} />
      <Comparison lang={lang} t={t} />
      <Testimonials t={t} lang={lang} />
      <Pricing t={t} tt={tt} m={m} lang={lang} />
      <Faq t={t} lang={lang} />
      <FinalCta lang={lang} />
    </>
  );
}

/* ════════════════════════════════ HERO ════════════════════════════════ */
function Hero({ t, tt, m, lang }: { t: (v: LL) => string; tt: (v: LL) => string; m: typeof appConfig.marketing; lang: string }) {
  const benefits: LL[] = [
    { tr: "İlk çalışta açar, 7/24 — mesai dışında ve tatilde de", en: "Answers on the first ring, 24/7 — after hours and on holidays too" },
    { tr: "Randevu taleplerini ve mesajları eksiksiz not alır", en: "Takes appointment requests and messages in full" },
    { tr: "Her görüşme transkript, ses kaydı ve özetle panelinizde", en: "Every call in your cockpit with transcript, recording and summary" },
  ];

  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10" style={{ background: "var(--grad-hero)" }} />
      <div className="cockpit-grid pointer-events-none absolute inset-0 -z-10 opacity-[0.35]" />
      <span className="blob -left-20 top-0 -z-10 h-80 w-80 bg-violet/25" aria-hidden />
      <span className="blob -right-16 top-40 -z-10 h-72 w-72 bg-cyan/15" aria-hidden />

      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 lg:grid-cols-[1.05fr_1fr] lg:py-24">
        {/* Left copy */}
        <div>
          {/* trusted-by pill */}
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/60 px-3 py-1 text-[12.5px] backdrop-blur">
            <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-violet" />
            <span className="text-muted-foreground">{t(m.badge).replace(/^★\s*/, "")}</span>
          </div>

          <h1 className="mt-5 font-display text-[40px] font-bold leading-[1.04] tracking-tight sm:text-[54px]">
            {t(m.heroTitle)}<br />
            <span className="display-accent">{t(m.heroAccent)}</span>
          </h1>

          <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-muted-foreground">{t(m.heroSubtitle)}</p>

          <ul className="mt-6 space-y-2.5">
            {benefits.map((b) => (
              <li key={b.en} className="flex items-start gap-2.5 text-[14px]">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-violet-soft text-violet">
                  <Icon name="check" className="h-3 w-3" />
                </span>
                <span className="text-foreground/90">{tt(b)}</span>
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/signup" className="inline-flex items-center justify-center gap-2 rounded-lg px-6 py-3 text-[15px] font-semibold transition-all hover:opacity-90 active:scale-[0.98]" style={{ background: "var(--color-violet)", color: "var(--color-primary-foreground)" }}>
              <Icon name="phone" className="h-4 w-4" />
              {t(m.heroCtaPrimary)}
            </Link>
            <a href="#demo" className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-card px-6 py-3 text-[15px] font-semibold transition-colors hover:bg-muted">
              <Icon name="play" className="h-4 w-4" />
              {t(m.heroCtaSecondary)}
            </a>
          </div>

          {/* mini stats */}
          <div className="mt-10 grid max-w-md grid-cols-4 gap-px overflow-hidden rounded-xl border border-border bg-border">
            {m.stats.map((s) => (
              <div key={s.value} className="bg-card/60 px-3 py-4 text-center">
                <div className="font-mono text-[15px] font-bold tabular-nums text-violet">{s.value}</div>
                <div className="mt-0.5 text-[10px] leading-tight text-muted-foreground">{t(s.label)}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: floating product preview — a live call */}
        <div className="relative">
          <CallPreview lang={lang} />
        </div>
      </div>
    </section>
  );
}

function CallPreview({ lang }: { lang: string }) {
  return (
    <div className="glow-pulse relative rounded-2xl border border-border bg-card/70 p-2 shadow-pop backdrop-blur">
      {/* window chrome */}
      <div className="flex items-center gap-1.5 px-2 py-1.5">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: "var(--color-missed)" }} />
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: "var(--color-voicemail)" }} />
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: "var(--color-booked)" }} />
        <span className="ml-auto rounded border border-border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-muted-foreground">
          {lang === "tr" ? "Örnek görüşme" : "Example call"}
        </span>
      </div>

      <div className="rounded-xl border border-border bg-background/60 p-3">
        {/* caller header */}
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-violet-soft text-violet"><Icon name="user" className="h-4 w-4" /></span>
          <div className="min-w-0">
            <p className="text-[12.5px] font-semibold leading-none">{lang === "tr" ? "Arayan" : "Caller"}</p>
            <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">0:37</p>
          </div>
          <Waveform data={[0.4, 0.8, 0.5, 0.9, 0.6, 0.3, 0.7, 0.5, 0.8, 0.4, 0.6, 0.9, 0.5, 0.7]} animated width={90} height={24} className="ml-auto" />
        </div>

        {/* transcript snippet */}
        <ul className="space-y-2.5 py-3">
          <li className="flex flex-col items-start">
            <span className="mb-0.5 font-mono text-[8.5px] uppercase tracking-wider text-muted-foreground">Solenne</span>
            <span className="max-w-[88%] rounded-xl rounded-tl-sm bg-violet-soft px-2.5 py-1.5 text-[11.5px] leading-snug">{lang === "tr" ? "Hangi gün ve saat aralığı size uygun?" : "Which day and time suit you?"}</span>
          </li>
          <li className="flex flex-col items-end">
            <span className="mb-0.5 font-mono text-[8.5px] uppercase tracking-wider text-muted-foreground">{lang === "tr" ? "Arayan" : "Caller"}</span>
            <span className="max-w-[88%] rounded-xl rounded-tr-sm bg-muted px-2.5 py-1.5 text-[11.5px] leading-snug">{lang === "tr" ? "Salı sabahı olursa harika olur." : "Tuesday morning would be great."}</span>
          </li>
        </ul>

        {/* outcome chip */}
        <div className="flex items-center gap-2 rounded-lg border px-2.5 py-2" style={{ borderColor: "color-mix(in oklch, var(--color-booked) 35%, transparent)", background: "color-mix(in oklch, var(--color-booked) 10%, transparent)" }}>
          <span className="grid h-6 w-6 place-items-center rounded-md" style={{ background: "color-mix(in oklch, var(--color-booked) 18%, transparent)" }}>
            <Icon name="calendar-check" className="h-3.5 w-3.5" style={{ color: "var(--color-booked)" }} />
          </span>
          <span className="font-mono text-[11px] font-semibold" style={{ color: "var(--color-booked)" }}>{lang === "tr" ? "✓ Randevu talebi alındı · Salı sabah" : "✓ Appointment request taken · Tue morning"}</span>
        </div>
      </div>

    </div>
  );
}

/* ═══════════════════════════ INTERACTIVE LIVE DEMO ═══════════════════════════ */
function LiveDemo({ lang }: { lang: "tr" | "en" }) {
  const [calling, setCalling] = useState(false);
  const [shown, setShown] = useState(0);     // how many turns revealed
  const [typed, setTyped] = useState("");    // current turn being typed
  const [done, setDone] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  function clearAll() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }

  function start() {
    clearAll();
    setCalling(true);
    setDone(false);
    setShown(0);
    setTyped("");
    // Reveal each turn sequentially; type the latest, then commit it.
    let acc = 600;
    DEMO_SCRIPT.forEach((turn, idx) => {
      const full = turn.text[lang];
      timers.current.push(
        setTimeout(() => {
          setShown(idx);
          // type char by char
          let ci = 0;
          const typeStep = () => {
            ci++;
            setTyped(full.slice(0, ci));
            if (ci < full.length) timers.current.push(setTimeout(typeStep, 22));
            else {
              timers.current.push(
                setTimeout(() => {
                  setShown(idx + 1);
                  setTyped("");
                  if (idx === DEMO_SCRIPT.length - 1) {
                    setDone(true);
                    setCalling(false);
                  }
                }, 380),
              );
            }
          };
          typeStep();
        }, acc),
      );
      acc += full.length * 22 + 900;
    });
  }

  useEffect(() => () => clearAll(), []);

  return (
    <section id="demo" className="relative overflow-hidden border-y border-border bg-card/20 py-20">
      <span className="blob left-1/3 top-0 -z-10 h-72 w-72 bg-violet/15" aria-hidden />
      <div className="mx-auto max-w-3xl px-4 text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-violet">{lang === "tr" ? "Örnek görüşme" : "Example call"}</p>
        <h2 className="mt-2 font-display text-[30px] font-bold tracking-tight sm:text-[38px]">
          {lang === "tr" ? "“Ara” bas ve dinle." : "Press “call” and listen in."}
        </h2>
        <p className="mt-3 text-[15px] text-muted-foreground">
          {lang === "tr" ? "Solenne'in bir randevu talebini nasıl karşıladığını gösteren canlandırılmış bir örnek." : "An animated example of how Solenne handles an appointment request."}
        </p>

        <div className="mx-auto mt-8 max-w-lg rounded-2xl border border-border bg-background/70 p-4 text-left shadow-pop backdrop-blur">
          {/* call control */}
          <div className="flex items-center gap-3 border-b border-border pb-3">
            <span className="relative grid h-10 w-10 place-items-center">
              {calling && <span className="absolute h-9 w-9 rounded-full bg-violet/40 ping-ring" />}
              <span className="grid h-10 w-10 place-items-center rounded-full" style={{ background: "var(--color-violet)", color: "var(--color-primary-foreground)" }}>
                <Icon name="phone" className="h-4 w-4" />
              </span>
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-semibold leading-none">Solenne</p>
              <p className="mt-1 font-mono text-[10.5px] text-muted-foreground">
                {calling ? (lang === "tr" ? "Konuşuyor…" : "On the call…") : done ? (lang === "tr" ? "Arama bitti" : "Call ended") : (lang === "tr" ? "Aramaya hazır" : "Ready to call")}
              </p>
            </div>
            <Waveform data={[0.3, 0.7, 0.5, 0.9, 0.4, 0.8, 0.6, 0.3, 0.7, 0.5]} animated playing={calling} width={70} height={22} color={calling ? "var(--color-violet)" : "var(--color-muted-foreground)"} />
          </div>

          {/* transcript */}
          <div className="min-h-[180px] space-y-2.5 py-3">
            {DEMO_SCRIPT.slice(0, shown).map((turn, i) => (
              <Bubble key={i} who={turn.who} text={turn.text[lang]} lang={lang} />
            ))}
            {calling && shown < DEMO_SCRIPT.length && typed && (
              <Bubble who={DEMO_SCRIPT[shown].who} text={typed} lang={lang} typing />
            )}
            {shown === 0 && !calling && (
              <p className="grid h-[160px] place-items-center text-center text-[12.5px] text-muted-foreground">
                {lang === "tr" ? "Demoyu başlatmak için “Ara”ya bas." : "Hit “Call” to start the demo."}
              </p>
            )}
            {done && (
              <div className="animate-float-up flex items-center gap-2 rounded-lg border px-2.5 py-2" style={{ borderColor: "color-mix(in oklch, var(--color-booked) 35%, transparent)", background: "color-mix(in oklch, var(--color-booked) 10%, transparent)" }}>
                <Icon name="calendar-check" className="h-4 w-4" style={{ color: "var(--color-booked)" }} />
                <span className="font-mono text-[11.5px] font-semibold" style={{ color: "var(--color-booked)" }}>{lang === "tr" ? "✓ Randevu talebi alındı · ekibe iletildi" : "✓ Request taken · passed to the team"}</span>
              </div>
            )}
          </div>

          <button
            onClick={start}
            disabled={calling}
            className="flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[14px] font-semibold transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-60"
            style={{ background: "var(--color-violet)", color: "var(--color-primary-foreground)" }}
          >
            <Icon name={calling ? "loader" : "phone-call"} className={cn("h-4 w-4", calling && "animate-spin")} />
            {calling ? (lang === "tr" ? "Konuşuyor…" : "Calling…") : done ? (lang === "tr" ? "Tekrar ara" : "Call again") : (lang === "tr" ? "Ara" : "Call")}
          </button>
        </div>
      </div>
    </section>
  );
}

function Bubble({ who, text, lang, typing }: { who: "agent" | "caller"; text: string; lang: "tr" | "en"; typing?: boolean }) {
  return (
    <div className={cn("flex flex-col", who === "agent" ? "items-start" : "items-end")}>
      <span className="mb-0.5 font-mono text-[8.5px] uppercase tracking-wider text-muted-foreground">
        {who === "agent" ? "Solenne" : lang === "tr" ? "Arayan" : "Caller"}
      </span>
      <span className={cn("max-w-[86%] rounded-xl px-3 py-2 text-[12.5px] leading-snug", who === "agent" ? "rounded-tl-sm bg-violet-soft" : "rounded-tr-sm bg-muted")}>
        {text}
        {typing && <span className="cursor-blink ml-0.5 inline-block h-3 w-px align-middle bg-violet" />}
      </span>
    </div>
  );
}

/* ═══════════════════════════ FEATURES ═══════════════════════════ */
function Features({ t, m }: { t: (v: LL) => string; m: typeof appConfig.marketing }) {
  const { lang } = useLang();
  return (
    <section id="features" className="mx-auto max-w-6xl px-4 py-20">
      <div className="mx-auto max-w-2xl text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-violet">{lang === "tr" ? "Özellikler" : "Features"}</p>
        <h2 className="mt-2 font-display text-[30px] font-bold tracking-tight sm:text-[38px]">
          {lang === "tr" ? "Tam donanımlı bir resepsiyon ekibi," : "A full reception team,"}{" "}
          <span className="display-accent">{lang === "tr" ? "yapay zekâdan." : "powered by AI."}</span>
        </h2>
      </div>
      <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {m.features.map((f) => (
          <div key={f.title.en} className="group rounded-xl border border-border bg-card/30 p-5 transition-colors hover:border-violet/40">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-violet-soft text-violet transition-transform group-hover:scale-110">
              <Icon name={f.icon} className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-[15px] font-semibold">{t(f.title)}</h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{t(f.body)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ═══════════════════════════ HOW IT WORKS ═══════════════════════════ */
function HowItWorks({ lang, t }: { lang: "tr" | "en"; t: (v: LL) => string }) {
  return (
    <section id="how" className="relative overflow-hidden border-y border-border bg-card/20 py-20">
      <div className="cockpit-grid pointer-events-none absolute inset-0 -z-10 opacity-[0.25]" />
      <div className="mx-auto max-w-6xl px-4">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-violet">{lang === "tr" ? "Nasıl çalışır" : "How it works"}</p>
          <h2 className="mt-2 font-display text-[30px] font-bold tracking-tight sm:text-[38px]">
            {lang === "tr" ? "Üç adımda yayında." : "Live in three steps."}
          </h2>
        </div>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {HOW_STEPS.map((s, i) => (
            <div key={s.title.en} className="relative rounded-xl border border-border bg-background/50 p-6">
              <span className="absolute right-4 top-4 font-mono text-[28px] font-bold text-violet/20">{i + 1}</span>
              <span className="grid h-11 w-11 place-items-center rounded-lg bg-violet-soft text-violet">
                <Icon name={s.icon} className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-[16px] font-semibold">{t(s.title)}</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{t(s.body)}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════ USE CASES ═══════════════════════════ */
function UseCases({ lang, t }: { lang: "tr" | "en"; t: (v: LL) => string }) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-20">
      <div className="mx-auto max-w-2xl text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-violet">{lang === "tr" ? "Kullanım alanları" : "Use cases"}</p>
        <h2 className="mt-2 font-display text-[30px] font-bold tracking-tight sm:text-[38px]">
          {lang === "tr" ? "Telefonu çalan her işletme için." : "For every business with a phone."}
        </h2>
      </div>
      <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {USE_CASES.map((u) => (
          <Link key={u.title.en} href={u.href} className="rounded-xl border border-border bg-card/30 p-5 transition-colors hover:border-cyan/40">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-cyan-soft text-cyan">
              <Icon name={u.icon} className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-[15px] font-semibold">{t(u.title)}</h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{t(u.body)}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}

/* ═══════════════════════════ COMPARISON ═══════════════════════════ */
function Comparison({ lang, t }: { lang: "tr" | "en"; t: (v: LL) => string }) {
  const cols = [
    { key: "callCenter", label: lang === "tr" ? "Çağrı merkezi" : "Call center" },
    { key: "voicemail", label: lang === "tr" ? "Sesli mesaj" : "Voicemail" },
    { key: "vox", label: "Solenne", featured: true },
  ] as const;

  function cell(v: boolean | LL) {
    if (typeof v === "boolean") {
      return v ? (
        <Icon name="check" className="mx-auto h-4 w-4" style={{ color: "var(--color-booked)" }} />
      ) : (
        <Icon name="x" className="mx-auto h-4 w-4 text-muted-foreground/40" />
      );
    }
    return <span className="font-mono text-[12px] text-muted-foreground">{t(v)}</span>;
  }

  return (
    <section className="border-y border-border bg-card/20 py-20">
      <div className="mx-auto max-w-4xl px-4">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-violet">{lang === "tr" ? "Karşılaştırma" : "Comparison"}</p>
          <h2 className="mt-2 font-display text-[30px] font-bold tracking-tight sm:text-[38px]">
            {lang === "tr" ? "Neden Solenne?" : "Why Solenne?"}
          </h2>
        </div>

        <div className="mt-10 overflow-hidden rounded-xl border border-border">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border bg-background/40">
                <th className="px-4 py-3 text-left text-[12px] font-medium text-muted-foreground"> </th>
                {cols.map((c) => (
                  <th key={c.key} className={cn("px-4 py-3 text-center text-[13px] font-semibold", "featured" in c && c.featured ? "text-violet" : "text-foreground")}>
                    {"featured" in c && c.featured ? (
                      <span className="inline-flex items-center gap-1.5">
                        <LogoMark className="h-4 w-4" />
                        {c.label}
                      </span>
                    ) : c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARE.map((row: CompareRow, i) => (
                <tr key={i} className="border-b border-border/60 last:border-0">
                  <td className="px-4 py-3 text-[12.5px] text-foreground/90">{t(row.label)}</td>
                  <td className="px-4 py-3 text-center">{cell(row.callCenter)}</td>
                  <td className="px-4 py-3 text-center">{cell(row.voicemail)}</td>
                  <td className="px-4 py-3 text-center" style={{ background: "color-mix(in oklch, var(--color-violet) 6%, transparent)" }}>{cell(row.vox)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════ TESTIMONIALS ═══════════════════════════ */
function Testimonials({ t, lang }: { t: (v: LL) => string; lang: "tr" | "en" }) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-20">
      <div className="mx-auto max-w-2xl text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-violet">{lang === "tr" ? "Kullanım örnekleri" : "In practice"}</p>
        <h2 className="mt-2 font-display text-[30px] font-bold tracking-tight sm:text-[38px]">
          {lang === "tr" ? "Solenne bir günde neler yapar?" : "What Solenne handles in a day."}
        </h2>
      </div>
      <div className="mt-12 columns-1 gap-3 sm:columns-2 lg:columns-3">
        {TESTIMONIALS.map((tm) => (
          <figure key={tm.initials} className="mb-3 break-inside-avoid rounded-xl border border-border bg-card/30 p-5">
            <blockquote className="text-[13.5px] leading-relaxed text-foreground/90">{t(tm.quote)}</blockquote>
            <figcaption className="mt-4 flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-violet-soft font-mono text-[10px] font-bold text-violet">{tm.initials}</span>
              <div>
                <p className="text-[12.5px] font-semibold leading-none">{t(tm.name)}</p>
                <p className="mt-0.5 font-mono text-[10.5px] text-muted-foreground">{t(tm.role)}</p>
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

/* ═══════════════════════════ PRICING ═══════════════════════════ */
function Pricing({ t, tt, m, lang }: { t: (v: LL) => string; tt: (v: LL) => string; m: typeof appConfig.marketing; lang: "tr" | "en" }) {
  return (
    <section id="pricing" className="mx-auto max-w-6xl px-4 py-20">
      <div className="mx-auto max-w-2xl text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-violet">{lang === "tr" ? "Fiyatlar" : "Pricing"}</p>
        <h2 className="mt-2 font-display text-[30px] font-bold tracking-tight sm:text-[38px]">
          {lang === "tr" ? "Dakikaya göre, basit." : "Simple, by the minute."}
        </h2>
        <p className="mt-3 text-[15px] text-muted-foreground">
          {lang === "tr"
            ? "1 ay veya 200 dakikalık ücretsiz pilotla başlayın. Kurulum ücreti yok. Fiyatlara KDV dahil değildir."
            : "Start with a free pilot — one month or 200 minutes. No setup fees."}
        </p>
      </div>

      <div className="mt-12 grid gap-4 lg:grid-cols-3">
        {m.pricing.map((tier) => (
          <div
            key={tier.name.en}
            className={cn(
              "relative flex flex-col rounded-2xl border bg-card/30 p-6",
              tier.featured ? "border-violet/60 shadow-pop" : "border-border",
            )}
          >
            {tier.featured && (
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider" style={{ background: "var(--color-violet)", color: "var(--color-primary-foreground)" }}>
                {lang === "tr" ? "En popüler" : "Most popular"}
              </span>
            )}
            <h3 className="font-display text-[17px] font-bold">{t(tier.name)}</h3>
            <p className="mt-1 text-[12.5px] text-muted-foreground">{t(tier.tagline)}</p>
            <p className="mt-4 flex items-end gap-1">
              <span className="font-mono text-[34px] font-bold tabular-nums">{t(tier.price)}</span>
              {tier.period && <span className="mb-1.5 font-mono text-[13px] text-muted-foreground">{t(tier.period)}</span>}
            </p>
            <ul className="mb-6 mt-5 space-y-2.5">
              {tier.features.map((f, i) => (
                <li key={i} className="flex items-start gap-2 text-[13px]">
                  <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-violet" />
                  <span className="text-foreground/90">{t(f)}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/pilot"
              className={cn(
                "mt-auto inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[14px] font-semibold transition-all hover:opacity-90 active:scale-[0.98]",
                tier.featured ? "" : "border border-border bg-card hover:bg-muted",
              )}
              style={tier.featured ? { background: "var(--color-violet)", color: "var(--color-primary-foreground)" } : undefined}
            >
              {t(tier.cta)}
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ═══════════════════════════ FAQ ═══════════════════════════ */
function Faq({ t, lang }: { t: (v: LL) => string; lang: "tr" | "en" }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="border-t border-border py-20">
      <div className="mx-auto max-w-3xl px-4">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-violet">{lang === "tr" ? "S.S.S." : "FAQ"}</p>
          <h2 className="mt-2 font-display text-[30px] font-bold tracking-tight sm:text-[38px]">
            {lang === "tr" ? "Sık sorulan sorular" : "Frequently asked"}
          </h2>
        </div>
        <div className="mt-10 divide-y divide-border overflow-hidden rounded-xl border border-border">
          {appConfig.marketing.faq.map((item, i) => (
            <div key={i} className="bg-card/30">
              <button
                onClick={() => setOpen((o) => (o === i ? null : i))}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
                aria-expanded={open === i}
              >
                <span className="text-[14px] font-medium">{t(item.q)}</span>
                <Icon name="chevron-down" className={cn("ml-auto h-4 w-4 shrink-0 text-muted-foreground transition-transform", open === i && "rotate-180")} />
              </button>
              {open === i && (
                <p className="animate-float-up px-4 pb-4 text-[13px] leading-relaxed text-muted-foreground">{t(item.a)}</p>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════ BUILDER SHOWCASE ═══════════════════════════ */
function BuilderShowcase({ lang }: { lang: "tr" | "en" }) {
  const lines = lang === "tr"
    ? [
        "Sen bir diş kliniğinin resepsiyonistisin.",
        "Arayanları sıcak karşıla ve randevu al.",
        "Ad, telefon ve tercih edilen saati sor.",
        "Bilmediğin bilgiyi uydurma, ekibe ilet.",
        "Görüşmeyi nazikçe kapat.",
      ]
    : [
        "You are the receptionist for a dental clinic.",
        "Greet callers warmly and book appointments.",
        "Ask for name, phone and preferred time.",
        "Never make things up — pass it to the team.",
        "Close the call politely.",
      ];
  return (
    <section className="mx-auto max-w-6xl px-4 py-20">
      <div className="grid items-center gap-12 lg:grid-cols-2">
        {/* prompt editor mock */}
        <div className="order-2 rounded-2xl border border-border bg-background/60 p-2 shadow-pop lg:order-1">
          <div className="flex items-center gap-1.5 px-2 py-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: "var(--color-missed)" }} />
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: "var(--color-voicemail)" }} />
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: "var(--color-booked)" }} />
            <span className="ml-2 font-mono text-[11px] text-muted-foreground">agent.prompt</span>
          </div>
          <div className="rounded-xl border border-border bg-background/80 p-4">
            <ol className="space-y-1.5 font-mono text-[12.5px] leading-relaxed">
              {lines.map((l, i) => (
                <li key={i} className="flex gap-3">
                  <span className="select-none text-muted-foreground/40">{i + 1}</span>
                  <span className={cn(i === 0 ? "text-violet" : "text-foreground/90")}>{l}</span>
                </li>
              ))}
              <li className="flex gap-3">
                <span className="select-none text-muted-foreground/40">{lines.length + 1}</span>
                <span className="cursor-blink inline-block h-4 w-2 bg-violet" />
              </li>
            </ol>
          </div>
        </div>

        <div className="order-1 lg:order-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-violet">{lang === "tr" ? "Ajan oluşturucu" : "Agent builder"}</p>
          <h2 className="mt-2 font-display text-[30px] font-bold leading-tight tracking-tight sm:text-[38px]">
            {lang === "tr" ? "Düz cümlelerle tarif et," : "Describe it in plain words,"}{" "}
            <span className="display-accent">{lang === "tr" ? "kodla değil." : "not code."}</span>
          </h2>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted-foreground">
            {lang === "tr"
              ? "Asistanın ne yapacağını, nasıl karşılayacağını ve neleri soracağını düz cümlelerle yazın. Solenne bu talimatlarla her aramayı aynı özenle karşılar."
              : "Write in plain words what the assistant should do, how to greet and what to ask. Solenne follows those instructions on every call."}
          </p>
          <Link href="/signup" className="mt-6 inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-[14px] font-semibold transition-all hover:opacity-90 active:scale-[0.98]" style={{ background: "var(--color-violet)", color: "var(--color-primary-foreground)" }}>
            {lang === "tr" ? "Ajanını oluştur" : "Build your agent"}
            <Icon name="arrow-right" className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════ FINAL CTA ═══════════════════════════ */
function FinalCta({ lang }: { lang: "tr" | "en" }) {
  return (
    <section className="relative overflow-hidden border-t border-border py-24">
      <div className="pointer-events-none absolute inset-0 -z-10" style={{ background: "var(--grad-hero)" }} />
      <span className="blob left-1/2 top-0 -z-10 h-80 w-80 -translate-x-1/2 bg-violet/20" aria-hidden />
      <div className="mx-auto max-w-2xl px-4 text-center">
        <div className="relative mx-auto grid h-16 w-16 place-items-center">
          <span className="absolute h-14 w-14 rounded-full bg-violet/30 ping-ring" />
          <span className="grid h-16 w-16 place-items-center rounded-full border border-violet/40 bg-violet-soft">
            <LogoMark className="h-9 w-9" />
          </span>
        </div>
        <h2 className="mt-6 font-display text-[32px] font-bold tracking-tight sm:text-[42px]">
          {lang === "tr" ? "Bir sonraki aramayı kaçırma." : "Never miss another call."}
        </h2>
        <p className="mt-3 text-[15px] text-muted-foreground">
          {lang === "tr" ? "Hesabınızı açın, asistanınızı birlikte kuralım." : "Create your account and we'll set up your assistant together."}
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/signup" className="inline-flex items-center justify-center gap-2 rounded-lg px-7 py-3 text-[15px] font-semibold transition-all hover:opacity-90 active:scale-[0.98]" style={{ background: "var(--color-violet)", color: "var(--color-primary-foreground)" }}>
            <Icon name="phone" className="h-4 w-4" />
            {lang === "tr" ? "Ücretsiz deneyin" : "Try it free"}
          </Link>
          <Link href="/login" className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-card px-7 py-3 text-[15px] font-semibold transition-colors hover:bg-muted">
            {lang === "tr" ? "Giriş yap" : "Sign in"}
          </Link>
        </div>
      </div>
    </section>
  );
}
