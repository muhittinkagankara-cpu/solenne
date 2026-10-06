/**
 * Monthly minute limits (server-only). Every finished call is recorded in
 * `call_usage`; when a business reaches its plan's minutes, its assistant is
 * switched to a short "can't help right now" message (calls of a few seconds)
 * until the next month or a higher limit. Owners are warned at 80 % and 100 %.
 * The house assistant (no business) is never limited.
 */
import { updateTag } from "next/cache";
import { answersFromBusiness, buildAssistantConfig } from "@/lib/assistant-template";
import { esc, ownerEmails, sendEmail } from "@/lib/alerts";
import type { Business } from "@/lib/business";
import type { CallRow } from "@/lib/calls";
import { createAdminClient } from "@/lib/supabase/admin";
import { assistantTag, updateVapiAssistant } from "@/lib/vapi";

export const WARN_AT = 0.8;
const TZ = "Europe/Istanbul";

/** "YYYY-MM" in Istanbul. */
export const monthKey = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit" }).format(d);
/** First instant of this Istanbul month (Turkey is UTC+3 all year). */
export const monthStart = (d = new Date()) => new Date(`${monthKey(d)}-01T00:00:00+03:00`);

export interface Usage {
  usedSeconds: number;
  usedMinutes: number;
  limitMinutes: number;
  /** 0–1+ */
  ratio: number;
  suspended: boolean;
}

export async function usageFor(b: Pick<Business, "id" | "monthly_minutes_limit" | "suspended_at">, now = new Date()): Promise<Usage> {
  const supabase = createAdminClient();
  let usedSeconds = 0;
  if (supabase) {
    const { data } = await supabase.from("call_usage").select("seconds").eq("business_id", b.id).gte("started_at", monthStart(now).toISOString());
    usedSeconds = (data ?? []).reduce((s, r) => s + (r.seconds as number), 0);
  }
  const limitMinutes = b.monthly_minutes_limit;
  const usedMinutes = Math.ceil(usedSeconds / 60);
  return { usedSeconds, usedMinutes, limitMinutes, ratio: limitMinutes > 0 ? usedSeconds / (limitMinutes * 60) : 1, suspended: Boolean(b.suspended_at) };
}

/** Records one finished call. Idempotent (Vapi may retry the webhook). */
export async function recordCall(businessId: string, call: CallRow, direction: "inbound" | "outbound") {
  const supabase = createAdminClient();
  if (!supabase) return;
  const { error } = await supabase.from("call_usage").upsert(
    { call_id: call.id, business_id: businessId, started_at: call.startedAt, seconds: call.durationSec, cost_usd: call.cost ?? null, direction },
    { onConflict: "call_id" },
  );
  if (error) console.error("[usage] record failed", error.message);
}

/** The short config used while a business is over its limit. */
function limitReachedConfig(name: string): Record<string, unknown> {
  return {
    firstMessage: `Merhaba, ${name}. Şu anda telefonla yardımcı olamıyoruz; lütfen daha sonra tekrar arayın. İyi günler dileriz.`,
    model: {
      provider: "openai",
      model: "gpt-4.1-mini",
      messages: [{ role: "system", content: "Karşılama mesajından sonra görüşmeyi nazikçe ve hemen sonlandır. Başka hiçbir şey söyleme." }],
      tools: [],
    },
    endCallFunctionEnabled: true,
    // Hard stop: the message takes ~8 s; nothing billable beyond that.
    maxDurationSeconds: 15,
  };
}

async function suspend(b: Business) {
  if (!b.vapi_assistant_id) return;
  const { error } = await updateVapiAssistant(b.vapi_assistant_id, limitReachedConfig(b.name));
  if (error) return console.error("[usage] suspend failed", error);
  await createAdminClient()!.from("businesses").update({ suspended_at: new Date().toISOString() }).eq("id", b.id);
  safeUpdateTag(assistantTag(b.vapi_assistant_id));
}

/** Puts the business's normal assistant back. */
export async function restore(b: Business) {
  if (!b.vapi_assistant_id) return;
  const { error } = await updateVapiAssistant(b.vapi_assistant_id, buildAssistantConfig(answersFromBusiness(b), { businessId: b.id }));
  if (error) return console.error("[usage] restore failed", error);
  await createAdminClient()!.from("businesses").update({ suspended_at: null }).eq("id", b.id);
  safeUpdateTag(assistantTag(b.vapi_assistant_id));
}

/** updateTag only works inside server actions; elsewhere the 5-minute cache simply expires. */
function safeUpdateTag(tag: string) {
  try {
    updateTag(tag);
  } catch {
    /* not in a server action */
  }
}

export type EnforceResult = "ok" | "warned" | "suspended" | "already-suspended";

/** After each call: warn at 80 %, suspend at 100 %. */
export async function enforceLimit(b: Business, now = new Date()): Promise<EnforceResult> {
  const u = await usageFor(b, now);
  const to = await ownerEmails({ businessId: b.id });

  if (u.ratio >= 1) {
    if (u.suspended) return "already-suspended";
    await suspend(b);
    await sendEmail(
      to,
      "Solenne · Aylık dakika limitiniz doldu",
      `<h2 style="margin:0 0 12px;font-size:18px">Aylık dakika limitiniz doldu</h2>
       <p style="margin:0;line-height:1.5">${esc(b.name)} için bu ayki ${u.limitMinutes} dakikanın tamamı kullanıldı. Ay sonuna kadar asistanınız arayanlara kısa bir "şu an yardımcı olamıyoruz" mesajı verecek. Limitinizi artırmak için bize yazın.</p>`,
      { label: "Kullanımı görüntüle", path: "/settings" },
    );
    return "suspended";
  }

  if (u.ratio >= WARN_AT && b.usage_warned_month !== monthKey(now)) {
    await createAdminClient()!.from("businesses").update({ usage_warned_month: monthKey(now) }).eq("id", b.id);
    await sendEmail(
      to,
      "Solenne · Dakika limitinizin %80'ine ulaştınız",
      `<h2 style="margin:0 0 12px;font-size:18px">Dakika limitinizin %${Math.floor(u.ratio * 100)}'i kullanıldı</h2>
       <p style="margin:0;line-height:1.5">${esc(b.name)} bu ay ${u.usedMinutes} / ${u.limitMinutes} dakika kullandı. Limit dolduğunda asistan ay sonuna kadar kısa bir mesajla yanıt verecek.</p>`,
      { label: "Kullanımı görüntüle", path: "/settings" },
    );
    return "warned";
  }
  return "ok";
}

/** Daily: lift suspensions once a new month starts or the limit was raised. */
export async function liftSuspensions(now = new Date()): Promise<number> {
  const supabase = createAdminClient();
  if (!supabase) return 0;
  const { data } = await supabase.from("businesses").select("*").not("suspended_at", "is", null);
  let lifted = 0;
  for (const b of (data ?? []) as Business[]) {
    const u = await usageFor(b, now);
    if (u.ratio < 1) {
      await restore(b);
      lifted++;
    }
  }
  return lifted;
}
