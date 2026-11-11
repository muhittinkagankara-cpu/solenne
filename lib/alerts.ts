/**
 * Owner notifications by email (server-only): attention alerts for flagged
 * calls and usage warnings. Email goes through Resend (RESEND_API_KEY);
 * without a key, messages are logged and skipped.
 */
import type { CallRow } from "@/lib/calls";
import { createAdminClient } from "@/lib/supabase/admin";

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");

/** The owner's email for a business, or the admins for the house assistant. */
export async function ownerEmails(opts: { businessId?: string | null; assistantId?: string | null }): Promise<string[]> {
  if (!opts.businessId && opts.assistantId && opts.assistantId === process.env.VAPI_ASSISTANT_ID) {
    return (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim()).filter(Boolean);
  }
  const supabase = createAdminClient();
  if (!supabase) return [];
  const query = supabase.from("businesses").select("owner_id");
  const { data: business } = opts.businessId
    ? await query.eq("id", opts.businessId).maybeSingle()
    : opts.assistantId
      ? await query.eq("vapi_assistant_id", opts.assistantId).maybeSingle()
      : { data: null };
  if (!business) return [];
  const { data } = await supabase.auth.admin.getUserById(business.owner_id);
  return data.user?.email ? [data.user.email] : [];
}

/** @deprecated kept for callers that only know the assistant */
export const alertRecipients = (assistantId: string) => ownerEmails({ assistantId });

export type EmailResult = { sent: boolean; skipped?: "no-recipients" | "no-email-provider"; recipients: string[]; error?: string };

/** One branded email. */
export async function sendEmail(to: string[], subject: string, bodyHtml: string, cta?: { label: string; path: string }): Promise<EmailResult> {
  if (to.length === 0) return { sent: false, skipped: "no-recipients", recipients: [] };
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn(`[email] RESEND_API_KEY not set — would send "${subject}" to ${to.join(", ")}`);
    return { sent: false, skipped: "no-email-provider", recipients: to };
  }
  const base = appUrl();
  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:560px">
      <p style="font-size:13px;color:#9C7B45;margin:0 0 8px">Solenne</p>
      ${bodyHtml}
      ${cta && base ? `<p style="margin-top:16px"><a href="${esc(base + cta.path)}" style="display:inline-block;background:#C9A96E;color:#0E0C0A;padding:10px 16px;border-radius:8px;text-decoration:none;font-weight:600">${esc(cta.label)}</a></p>` : ""}
    </div>`;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.ALERT_FROM_EMAIL ?? "Solenne <onboarding@resend.dev>", to, subject, html }),
    });
    if (!res.ok) {
      console.error(`[email] resend ${res.status} ${(await res.text()).slice(0, 300)}`);
      return { sent: false, recipients: to, error: `resend ${res.status}` };
    }
    return { sent: true, recipients: to };
  } catch (err) {
    console.error("[email] send failed", err);
    return { sent: false, recipients: to, error: "network" };
  }
}

function reasons(call: CallRow): string[] {
  const f = call.flags;
  if (!f) return [];
  return [f.urgent && "Acil", f.complaint && "Şikâyet", f.wantsHuman && "Yetkiliyle görüşmek istiyor"].filter(Boolean) as string[];
}

export type AlertResult = { sent: boolean; skipped?: "no-flags" | "no-recipients" | "no-email-provider"; recipients: string[]; error?: string };

/** Emails the owner when a call was flagged urgent / complaint / wants a person. */
export async function sendCallAlert(call: CallRow, businessId?: string | null): Promise<AlertResult> {
  const why = reasons(call);
  if (why.length === 0) return { sent: false, skipped: "no-flags", recipients: [] };
  const to = await ownerEmails({ businessId, assistantId: call.agentId });
  const body = `
    <h2 style="margin:0 0 12px;font-size:18px">${esc(why.join(" · "))}</h2>
    <p style="margin:0 0 4px"><b>Arayan:</b> ${esc(call.caller)} ${call.number && call.number !== "web" ? `(${esc(call.number)})` : ""}</p>
    <p style="margin:0 0 12px"><b>Zaman:</b> ${esc(call.date)} ${esc(call.time)} · ${esc(call.duration)}</p>
    <p style="margin:0;line-height:1.5">${esc(call.summary.tr || "Özet henüz hazır değil.")}</p>`;
  return sendEmail(to, `Solenne · ${why.join(", ")} — ${call.caller}`, body, { label: "Görüşmeyi panelde aç", path: "/calls" });
}

/**
 * Emails the owner whenever a caller cancels or moves an appointment. The
 * caller is verified by the number they call from and their name, and a
 * calling number can be spoofed — so every change is made visible to the
 * clinic right away.
 */
export async function sendAppointmentChangeAlert(opts: {
  businessId: string;
  change: "cancelled" | "moved";
  /** where the change was made */
  via: "inbound" | "reminder";
  customerName: string;
  /** the number the call came from / went to, when known */
  callerNumber: string | null;
  /** human-readable old time, e.g. "2026-11-14 Cuma saat 10:00" */
  oldWhen: string;
  newWhen?: string;
}): Promise<EmailResult> {
  const to = await ownerEmails({ businessId: opts.businessId });
  const title = opts.change === "cancelled" ? "Bir randevu iptal edildi" : "Bir randevu değiştirildi";
  const how = opts.via === "reminder" ? "Hatırlatma aramasında, aranan kişi tarafından" : "Gelen bir aramada, arayan tarafından";
  const body = `
    <h2 style="margin:0 0 12px;font-size:18px">${title}</h2>
    <p style="margin:0 0 4px"><b>Hasta:</b> ${esc(opts.customerName)}</p>
    <p style="margin:0 0 4px"><b>${opts.change === "moved" ? "Eski randevu" : "Randevu"}:</b> ${esc(opts.oldWhen)}</p>
    ${opts.newWhen ? `<p style="margin:0 0 4px"><b>Yeni randevu:</b> ${esc(opts.newWhen)}</p>` : ""}
    <p style="margin:0 0 12px"><b>Nasıl:</b> ${how}${opts.callerNumber ? ` (${esc(opts.callerNumber)})` : ""}</p>
    <p style="margin:0;line-height:1.5">Bu değişikliği beklemiyorsanız hastayı kayıtlı numarasından arayıp teyit edin.</p>`;
  return sendEmail(to, `Solenne · ${title} — ${opts.customerName}`, body, { label: "Randevuları aç", path: "/randevular" });
}
