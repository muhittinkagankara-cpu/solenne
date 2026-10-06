"use client";

import Link from "next/link";
import { useLang } from "@/components/i18n/language-provider";

/** Footer status bar: whether the voice provider (Vapi) is connected + links. */
export function StatusBar({ vapiConnected }: { vapiConnected: boolean }) {
  const { lang } = useLang();
  const tint = vapiConnected ? "var(--color-booked)" : "var(--color-muted-foreground)";

  return (
    <footer className="z-20 flex h-9 shrink-0 items-center gap-3 border-t border-border bg-background/90 px-3 font-mono text-[11px] text-muted-foreground backdrop-blur sm:px-4">
      <span className="inline-flex items-center gap-1.5">
        <span className={vapiConnected ? "h-1.5 w-1.5 rounded-full pulse-dot" : "h-1.5 w-1.5 rounded-full"} style={{ background: tint }} />
        <span style={{ color: tint }}>
          {vapiConnected ? (lang === "tr" ? "Vapi bağlı" : "Vapi connected") : (lang === "tr" ? "Vapi bağlı değil" : "Vapi not connected")}
        </span>
      </span>
      <span className="text-border">|</span>
      <span>V1.0</span>

      <div className="ml-auto flex items-center gap-3">
        <Link href="/calls" className="transition-colors hover:text-foreground">{lang === "tr" ? "Aramalar" : "Calls"}</Link>
        <Link href="/settings" className="transition-colors hover:text-foreground">{lang === "tr" ? "Ayarlar" : "Settings"}</Link>
      </div>
    </footer>
  );
}
