"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { useLang } from "@/components/i18n/language-provider";

/** Shown in the cockpit until the signed-in owner has set up their assistant. */
export function SetupPrompt() {
  const { lang } = useLang();
  return (
    <div className="mx-auto grid w-full max-w-[720px] place-items-center p-4 py-16 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-full bg-violet-soft text-violet">
        <Icon name="sparkles" className="h-7 w-7" />
      </span>
      <h1 className="mt-4 font-display text-[24px] font-bold tracking-tight">
        {lang === "tr" ? "Asistanınızı kuralım" : "Let's set up your assistant"}
      </h1>
      <p className="mt-2 max-w-md text-[14px] text-muted-foreground">
        {lang === "tr"
          ? "İşletmenizi birkaç cümleyle anlatın; Solenne telefonunuzu bu bilgilerle açsın. Aramalarınız ve özetleri burada görünecek."
          : "Describe your business in a few sentences and Solenne will answer your phone with it. Your calls and summaries will show up here."}
      </p>
      <Link
        href="/kurulum"
        className="mt-6 inline-flex items-center gap-2 rounded-lg px-6 py-3 text-[15px] font-semibold transition-all hover:opacity-90 active:scale-[0.98]"
        style={{ background: "var(--color-violet)", color: "var(--color-primary-foreground)" }}
      >
        {lang === "tr" ? "Kurulumu başlat" : "Start setup"}
        <Icon name="arrow-right" className="h-4 w-4" />
      </Link>
    </div>
  );
}
