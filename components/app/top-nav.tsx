"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import appConfig from "@/app.config";
import { Logo } from "@/components/ui/logo";
import { Icon } from "@/components/ui/icon";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { useLang } from "@/components/i18n/language-provider";
import { cn } from "@/lib/utils";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";

/**
 * The dark cockpit top nav: logo + tab nav + search + number + user.
 * `showApplications` adds the admin-only pilot applications tab; `phone` is the
 * signed-in business's own number.
 */
export function TopNav({ showApplications = false, phone = null }: { showApplications?: boolean; phone?: string | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t, lang, ui } = useLang();
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    createClient()
      .auth.getUser()
      .then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);

  async function logout() {
    if (isSupabaseConfigured) await createClient().auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const displayName = email ? email.split("@")[0] : ui.account;
  const initials = email ? email.slice(0, 2).toUpperCase() : "·";

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="flex h-14 items-center gap-1 px-3 sm:px-4">
        {/* Left: brand */}
        <Link href="/dashboard" className="mr-2 flex items-center">
          <Logo />
        </Link>

        {/* Tab nav */}
        <nav className="hidden items-center lg:flex">
          {[
            ...appConfig.nav,
            ...(showApplications
              ? [
                  { label: { tr: "Yönetim", en: "Admin" }, href: "/yonetim", icon: "shield" },
                  { label: { tr: "Başvurular", en: "Applications" }, href: "/basvurular", icon: "inbox" },
                ]
              : []),
          ].map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon name={item.icon} className="h-3.5 w-3.5" />
                {t(item.label)}
                {active && <span className="absolute inset-x-2 -bottom-[7px] h-0.5 rounded-full bg-violet" />}
              </Link>
            );
          })}
        </nav>

        {/* Right cluster */}
        <div className="ml-auto flex items-center gap-1.5">
          {/* Search */}
          <div className="hidden h-8 w-56 items-center gap-2 rounded-md border border-border bg-card px-2.5 text-[13px] text-muted-foreground xl:flex">
            <Icon name="search" className="h-3.5 w-3.5" />
            <span>{lang === "tr" ? "Arama veya ajan ara…" : "Search calls or agents…"}</span>
            <kbd className="ml-auto rounded border border-border bg-muted px-1.5 text-[10px] font-semibold">/</kbd>
          </div>

          <LanguageToggle className="hidden sm:inline-flex" />

          {/* Active number pill */}
          {phone && (
          <span className="hidden items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 font-mono text-[12.5px] font-semibold sm:inline-flex">
            <Icon name="phone" className="h-3.5 w-3.5 text-violet" />
            <span className="tabular-nums">{phone}</span>
          </span>
          )}

          {/* User pill */}
          <Link
            href="/settings"
            className="flex items-center gap-1.5 rounded-md border border-border bg-card py-1 pl-1 pr-2 text-[13px] font-medium transition-colors hover:bg-muted"
          >
            <span className="grid h-6 w-6 place-items-center rounded bg-violet-soft font-mono text-[11px] font-bold text-violet">{initials}</span>
            <span className="hidden max-w-[10rem] truncate sm:inline">{displayName}</span>
          </Link>

          {isSupabaseConfigured && (
            <button
              onClick={logout}
              aria-label={ui.logout}
              title={ui.logout}
              className="grid h-8 w-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Icon name="log-out" className="h-[17px] w-[17px]" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
