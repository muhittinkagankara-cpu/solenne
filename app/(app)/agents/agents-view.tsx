"use client";

import { Icon } from "@/components/ui/icon";
import { useLang } from "@/components/i18n/language-provider";
import Link from "next/link";
import type { AssistantInfo } from "@/lib/vapi";

/** Read-only view of the live assistant. Owners edit it in the setup wizard; the house assistant in Vapi. */
export function AgentsView({
  assistant,
  connected,
  editHref,
  saved,
}: {
  assistant: AssistantInfo | null;
  connected: boolean;
  editHref: string;
  saved: boolean;
}) {
  const { lang } = useLang();

  const L = {
    title: lang === "tr" ? "Asistan" : "Assistant",
    sub: lang === "tr" ? "Telefonu açan asistanın ayarları — Vapi'den canlı okunur." : "The assistant that answers your phone — read live from Vapi.",
    edit: lang === "tr" ? "Düzenle" : "Edit",
    greeting: lang === "tr" ? "Karşılama" : "Greeting",
    voice: lang === "tr" ? "Ses" : "Voice",
    language: lang === "tr" ? "Dinleme dili" : "Listening language",
    model: lang === "tr" ? "Yapay zekâ modeli" : "AI model",
    numbers: lang === "tr" ? "Telefon numarası" : "Phone number",
    noNumber: lang === "tr" ? "Henüz numara atanmadı — pilot kurulumunda sizin için bağlıyoruz." : "No number yet — we attach one for you during pilot onboarding.",
    prompt: lang === "tr" ? "Talimatlar (sistem istemi)" : "Instructions (system prompt)",
    live: lang === "tr" ? "Yayında" : "Live",
    idle: lang === "tr" ? "Numara bekliyor" : "Awaiting a number",
  };

  if (!assistant) {
    return (
      <div className="mx-auto w-full max-w-[900px] space-y-4 p-3 sm:p-4">
        <h1 className="font-display text-[20px] font-bold tracking-tight">{L.title}</h1>
        <div className="grid place-items-center rounded-lg border border-border bg-card/30 px-6 py-16 text-center text-[13px] text-muted-foreground">
          {connected
            ? (lang === "tr" ? "Asistan bulunamadı. .env.local içinde VAPI_ASSISTANT_ID tanımlı olmalı." : "No assistant found. Set VAPI_ASSISTANT_ID in .env.local.")
            : (lang === "tr" ? "Vapi bağlı değil. .env.local dosyasına VAPI_API_KEY ve VAPI_ASSISTANT_ID ekleyin." : "Vapi isn't connected. Add VAPI_API_KEY and VAPI_ASSISTANT_ID to .env.local.")}
        </div>
      </div>
    );
  }

  const isLive = assistant.phoneNumbers.length > 0;
  const fields = [
    { label: L.voice, value: assistant.voice, icon: "audio-lines" },
    { label: L.language, value: assistant.language, icon: "languages" },
    { label: L.model, value: assistant.model, icon: "cpu" },
  ];

  return (
    <div className="mx-auto w-full max-w-[900px] space-y-4 p-3 sm:p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[20px] font-bold tracking-tight">{L.title}</h1>
          <p className="text-[13px] text-muted-foreground">{L.sub}</p>
        </div>
        <Link
          href={editHref}
          {...(editHref.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}
          className="inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-[13px] font-semibold transition-opacity hover:opacity-90"
          style={{ background: "var(--color-violet)", color: "var(--color-primary-foreground)" }}
        >
          <Icon name={editHref.startsWith("http") ? "external-link" : "pencil"} className="h-4 w-4" />
          {L.edit}
        </Link>
      </div>

      {saved && (
        <p role="status" className="flex items-center gap-2 rounded-lg border border-violet/40 bg-violet-soft px-3 py-2 text-[13px] text-violet">
          <Icon name="check" className="h-4 w-4" />
          {lang === "tr" ? "Asistanınız kaydedildi. Değişiklikler bir sonraki aramadan itibaren geçerli." : "Your assistant is saved. Changes apply from the next call."}
        </p>
      )}

      <section className="rounded-lg border border-border bg-card/30">
        <header className="flex items-center gap-2.5 border-b border-border px-4 py-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-violet-soft text-violet">
            <Icon name="bot" className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold leading-tight">{assistant.name}</p>
            <p className="truncate font-mono text-[10.5px] text-muted-foreground">{assistant.id}</p>
          </div>
          <span
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold"
            style={{
              color: isLive ? "var(--color-booked)" : "var(--color-muted-foreground)",
              background: isLive ? "color-mix(in oklch, var(--color-booked) 14%, transparent)" : "var(--color-muted)",
            }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: isLive ? "var(--color-booked)" : "var(--color-muted-foreground)" }} />
            {isLive ? L.live : L.idle}
          </span>
        </header>

        <div className="space-y-4 p-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{L.greeting}</p>
            <p className="mt-1 rounded-md border border-border bg-background/60 px-3 py-2 text-[13px] leading-snug">“{assistant.firstMessage}”</p>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-md border border-border bg-background/60 px-3 py-2">
              <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                <Icon name="phone" className="h-3 w-3" />
                {L.numbers}
              </p>
              {isLive ? (
                assistant.phoneNumbers.map((n) => <p key={n} className="mt-1 font-mono text-[13px] tabular-nums">{n}</p>)
              ) : (
                <p className="mt-1 text-[13px] text-muted-foreground">{L.noNumber}</p>
              )}
            </div>
            {fields.map((f) => (
              <div key={f.label} className="rounded-md border border-border bg-background/60 px-3 py-2">
                <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  <Icon name={f.icon} className="h-3 w-3" />
                  {f.label}
                </p>
                <p className="mt-1 truncate font-mono text-[12.5px]">{f.value || "—"}</p>
              </div>
            ))}
          </div>

          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{L.prompt}</p>
            <pre className="mt-1 max-h-[420px] overflow-auto whitespace-pre-wrap rounded-md border border-border bg-background/60 px-3 py-2 font-mono text-[12px] leading-relaxed text-foreground/90">
              {assistant.prompt || "—"}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
