"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { CheckCircle2, CircleDashed } from "lucide-react";
import appConfig from "@/app.config";
import { Icon } from "@/components/ui/icon";
import { useLang } from "@/components/i18n/language-provider";
import { getSector } from "@/lib/sectors";
import { deleteMyAccount, type DeleteState } from "./actions";

type LL = { tr: string; en: string };

/** Settings for a business owner; admins also see integration status. */
export function SettingsView({
  email,
  business,
  usage,
  retentionDays,
  integrations,
}: {
  email: string | null;
  business: { name: string; sector: string; plan: LL; calendar: boolean; line: string | null } | null;
  usage: { used: number; limit: number; suspended: boolean } | null;
  retentionDays: number;
  integrations: Record<string, boolean> | null;
}) {
  const { lang } = useLang();
  const t = (v: LL) => v[lang];
  const [state, action, pending] = useActionState<DeleteState, FormData>(deleteMyAccount, { status: "idle" });
  const [confirm, setConfirm] = useState("");
  const pct = usage && usage.limit > 0 ? Math.min(100, Math.round((usage.used / usage.limit) * 100)) : 0;

  return (
    <div className="mx-auto w-full max-w-[760px] space-y-4 p-3 sm:p-4">
      <h1 className="font-display text-[20px] font-bold tracking-tight">{t({ tr: "Ayarlar", en: "Settings" })}</h1>

      {/* Account */}
      <Card title={t({ tr: "Hesap", en: "Account" })} icon="user">
        <Row label={t({ tr: "E-posta", en: "Email" })} value={email ?? "—"} />
        <Row
          label={t({ tr: "Şifre", en: "Password" })}
          value={
            <Link href="/sifre-yenile" className="text-violet underline-offset-4 hover:underline">
              {t({ tr: "Şifreyi değiştir", en: "Change password" })}
            </Link>
          }
        />
      </Card>

      {/* Business, plan & usage */}
      {business && (
        <Card title={t({ tr: "İşletme ve plan", en: "Business & plan" })} icon="building-2">
          <Row label={t({ tr: "İşletme", en: "Business" })} value={business.name} />
          <Row label={t({ tr: "Sektör", en: "Sector" })} value={getSector(business.sector)?.name[lang] ?? business.sector} />
          <Row label={t({ tr: "Plan", en: "Plan" })} value={t(business.plan)} />
          <Row label={t({ tr: "Takvim", en: "Calendar" })} value={business.calendar ? t({ tr: "Bağlı", en: "Connected" }) : t({ tr: "Bağlı değil", en: "Not connected" })} />
          <Row label={t({ tr: "Telefon hattı", en: "Phone line" })} value={business.line ?? t({ tr: "Bağlı değil", en: "Not connected" })} />
          {usage && (
            <div className="pt-1">
              <div className="mb-1.5 flex items-center justify-between text-[13px]">
                <span className="text-muted-foreground">{t({ tr: "Bu ay kullanılan dakika", en: "Minutes used this month" })}</span>
                <span className="font-mono font-semibold tabular-nums">
                  {usage.used} / {usage.limit}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${pct}%`, background: usage.suspended || pct >= 100 ? "var(--color-missed)" : pct >= 80 ? "var(--color-voicemail)" : "var(--color-violet)" }}
                />
              </div>
              {usage.suspended && (
                <p className="mt-2 text-[12px]" style={{ color: "var(--color-missed)" }}>
                  {t({ tr: "Limit doldu; asistan ay sonuna kadar kısa bir mesajla yanıt veriyor.", en: "Limit reached; the assistant answers with a short message until the month ends." })}
                </p>
              )}
            </div>
          )}
          <Link href="/kurulum" className="inline-flex items-center gap-1.5 pt-1 text-[13px] font-medium text-violet hover:underline">
            <Icon name="pencil" className="h-3.5 w-3.5" />
            {t({ tr: "İşletme bilgilerini düzenle", en: "Edit business details" })}
          </Link>
        </Card>
      )}

      {/* Privacy */}
      <Card title={t({ tr: "Veri ve gizlilik", en: "Data & privacy" })} icon="shield-check">
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          {t({
            tr: `Görüşme kayıtları, transkriptler ve randevu bilgileri en fazla ${retentionDays} gün saklanır, sonra otomatik olarak silinir. Takviminize yazılan randevular sizin takviminizde kalır.`,
            en: `Call recordings, transcripts and booking details are kept for at most ${retentionDays} days, then deleted automatically. Bookings written to your calendar stay in your calendar.`,
          })}
        </p>

        <div className="mt-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3">
          <p className="text-[13.5px] font-semibold text-destructive">{t({ tr: "Hesabı ve tüm verileri sil", en: "Delete account and all data" })}</p>
          <p className="mt-1 text-[12.5px] leading-snug text-muted-foreground">
            {t({
              tr: "Asistanınız, telefon hattı bağlantınız, tüm görüşme kayıtları ve transkriptler, randevu ve bekleme listesi kayıtları ve hesabınız kalıcı olarak silinir. Bu işlem geri alınamaz.",
              en: "Your assistant, phone-line connection, every call recording and transcript, bookings, waitlist and your account are permanently deleted. This can't be undone.",
            })}
          </p>
          <form action={action} className="mt-3 flex flex-wrap items-end gap-2">
            <label className="block min-w-[180px] flex-1 space-y-1">
              <span className="text-[12px] text-muted-foreground">{t({ tr: "Onaylamak için SİL yazın", en: "Type SİL to confirm" })}</span>
              <input
                name="confirm"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="off"
                className="h-9 w-full rounded-lg border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive"
              />
            </label>
            <button
              type="submit"
              disabled={pending || confirm.trim().toLocaleUpperCase("tr-TR") !== "SİL"}
              className="h-9 rounded-lg bg-destructive px-4 text-[13px] font-semibold text-destructive-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {pending ? t({ tr: "Siliniyor…", en: "Deleting…" }) : t({ tr: "Kalıcı olarak sil", en: "Delete permanently" })}
            </button>
          </form>
          {state.error && (
            <p role="alert" className="mt-2 text-[12.5px] text-destructive">
              {state.error === "confirm"
                ? t({ tr: "Onay için SİL yazmanız gerekiyor.", en: "Type SİL to confirm." })
                : t({ tr: "Silme tamamlanamadı. Lütfen tekrar deneyin ya da bize yazın.", en: "Deletion didn't complete. Please try again or contact us." })}
            </p>
          )}
        </div>
      </Card>

      {/* Admin only: integrations */}
      {integrations && (
        <Card title={t({ tr: "Entegrasyonlar (yönetici)", en: "Integrations (admin)" })} icon="plug">
          <div className="space-y-2">
            {appConfig.integrations.map((it) => (
              <div key={it.key} className="flex items-center gap-3 rounded-md border border-border px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium">{it.name}</p>
                  <p className="truncate text-[11.5px] text-muted-foreground">{it.purpose}</p>
                </div>
                {integrations[it.key] ? (
                  <span className="inline-flex items-center gap-1 text-[12px] font-medium text-success">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {t({ tr: "Bağlı", en: "Connected" })}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[12px] text-muted-foreground">
                    <CircleDashed className="h-3.5 w-3.5" /> {t({ tr: "Bağlı değil", en: "Not connected" })}
                  </span>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

function Card({ title, icon, children }: { title: string; icon: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2.5 rounded-lg border border-border bg-card/30 p-4">
      <h2 className="flex items-center gap-1.5 text-[14px] font-semibold">
        <Icon name={icon} className="h-4 w-4 text-violet" />
        {title}
      </h2>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border/50 pb-2 text-[13px] last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="truncate text-right font-medium">{value}</span>
    </div>
  );
}
