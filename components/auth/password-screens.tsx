"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useLang } from "@/components/i18n/language-provider";
import { Logo } from "@/components/ui/logo";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { createClient } from "@/lib/supabase/client";

type LL = { tr: string; en: string };
const MIN_PASSWORD = 8;

function Shell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="relative grid min-h-dvh place-items-center px-6 py-12">
      <div className="absolute right-5 top-5">
        <LanguageToggle />
      </div>
      <div className="w-full max-w-sm space-y-6">
        <Link href="/" className="inline-flex">
          <Logo />
        </Link>
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Step 1: ask for a reset link. Always answers the same way, so it can't be used to probe which emails exist. */
export function ForgotPassword({ expired }: { expired: boolean }) {
  const { lang } = useLang();
  const t = (v: LL) => v[lang];
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    const { error } = await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/sifre-yenile`,
    });
    setLoading(false);
    // Rate limits are the only error worth surfacing; everything else looks like success.
    if (error && error.status === 429) {
      setError(t({ tr: "Çok fazla deneme yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.", en: "Too many attempts. Please try again in a few minutes." }));
      return;
    }
    setSent(true);
  }

  return (
    <Shell
      title={t({ tr: "Şifrenizi mi unuttunuz?", en: "Forgot your password?" })}
      subtitle={t({ tr: "E-posta adresinizi yazın, şifre yenileme bağlantısı gönderelim.", en: "Enter your email and we'll send you a reset link." })}
    >
      {expired && !sent && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {t({ tr: "Bağlantının süresi dolmuş ya da daha önce kullanılmış. Yeni bir bağlantı isteyin.", en: "That link has expired or was already used. Request a new one." })}
        </p>
      )}
      {sent ? (
        <div className="space-y-4">
          <p role="status" className="rounded-lg border border-primary/40 bg-primary/10 px-3 py-3 text-sm text-primary">
            {t({
              tr: "Bu adrese kayıtlı bir hesap varsa şifre yenileme bağlantısı birkaç dakika içinde gelecek. Gelmezse spam klasörünü kontrol edin.",
              en: "If an account exists for this address, a reset link is on its way. Check your spam folder if it doesn't arrive.",
            })}
          </p>
          <Link href="/login" className="block text-center text-sm text-muted-foreground hover:text-primary">
            ← {t({ tr: "Girişe dön", en: "Back to sign in" })}
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">{t({ tr: "E-posta", en: "Email" })}</Label>
            <Input id="email" name="email" type="email" required autoComplete="email" placeholder="you@company.com" />
          </div>
          {error && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={loading} className="w-full gap-2">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {t({ tr: "Bağlantı gönder", en: "Send link" })}
          </Button>
          <Link href="/login" className="block text-center text-sm text-muted-foreground hover:text-primary">
            ← {t({ tr: "Girişe dön", en: "Back to sign in" })}
          </Link>
        </form>
      )}
    </Shell>
  );
}

/** Step 2 (after the email link signs the user in): choose a new password. Also used from Settings. */
export function ResetPassword() {
  const { lang } = useLang();
  const t = (v: LL) => v[lang];
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password.length < MIN_PASSWORD) return setError(t({ tr: `Şifre en az ${MIN_PASSWORD} karakter olmalı.`, en: `Password must be at least ${MIN_PASSWORD} characters.` }));
    if (password !== String(form.get("confirm") ?? "")) return setError(t({ tr: "Şifreler eşleşmiyor.", en: "Passwords don't match." }));

    setLoading(true);
    const supabase = createClient();
    const { data: session } = await supabase.auth.getSession();
    if (!session.session) {
      setLoading(false);
      return setError(t({ tr: "Oturum bulunamadı. Lütfen yeni bir şifre yenileme bağlantısı isteyin.", en: "No session found. Please request a new reset link." }));
    }
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      return setError(
        error.code === "same_password"
          ? t({ tr: "Yeni şifre eskisiyle aynı olamaz.", en: "The new password must differ from the old one." })
          : t({ tr: "Şifre güncellenemedi. Lütfen tekrar deneyin.", en: "Couldn't update the password. Please try again." }),
      );
    }
    setDone(true);
    setTimeout(() => router.push("/dashboard"), 1200);
  }

  return (
    <Shell
      title={t({ tr: "Yeni şifre belirleyin", en: "Choose a new password" })}
      subtitle={t({ tr: `En az ${MIN_PASSWORD} karakter kullanın.`, en: `Use at least ${MIN_PASSWORD} characters.` })}
    >
      {done ? (
        <p role="status" className="rounded-lg border border-primary/40 bg-primary/10 px-3 py-3 text-sm text-primary">
          {t({ tr: "Şifreniz güncellendi. Panele yönlendiriliyorsunuz…", en: "Password updated. Taking you to your cockpit…" })}
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="password">{t({ tr: "Yeni şifre", en: "New password" })}</Label>
            <Input id="password" name="password" type="password" required minLength={MIN_PASSWORD} autoComplete="new-password" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm">{t({ tr: "Yeni şifre (tekrar)", en: "Confirm new password" })}</Label>
            <Input id="confirm" name="confirm" type="password" required minLength={MIN_PASSWORD} autoComplete="new-password" />
          </div>
          {error && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={loading} className="w-full gap-2">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {t({ tr: "Şifreyi güncelle", en: "Update password" })}
          </Button>
        </form>
      )}
    </Shell>
  );
}
