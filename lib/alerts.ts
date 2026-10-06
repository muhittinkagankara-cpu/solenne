/**
 * Attention alerts: when a call is flagged urgent / complaint / wants a person,
 * email the owner of that assistant. Server-only. Email goes through Resend
 * (RESEND_API_KEY); without a key, alerts are logged and skipped.
 */
import type { CallRow } from "@/lib/calls";
import { createAdminClient } from "@/lib/supabase/admin";

/** Who should hear about this assistant's calls. */
export async function alertRecipients(assistantId: string): Promise<string[]> {
  if (assistantId === process.env.VAPI_ASSISTANT_ID) {
    // the house assistant → the admins
    return (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim()).filter(Boolean);
  }
  const supabase = createAdminClient();
  if (!supabase) return [];
  const { data: business } = await supabase.from("businesses").select("owner_id").eq("vapi_assistant_id", assistantId).maybeSingle();
  if (!business) return [];
  const { data } = await supabase.auth.admin.getUserById(business.owner_id);
  return data.user?.email ? [data.user.email] : [];
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function reasons(call: CallRow): string[] {
  const f = call.flags;
  if (!f) return [];
  return [f.urgent && "Acil", f.complaint && "Şikâyet", f.wantsHuman && "Yetkiliyle görüşmek istiyor"].filter(Boolean) as string[];
}

export type AlertResult = { sent: boolean; skipped?: "no-flags" | "no-recipients" | "no-email-provider"; recipients: string[]; error?: string };

/** Sends the alert email for a flagged call. */
export async function sendCallAlert(call: CallRow): Promise<AlertResult> {
  const why = reasons(call);
  if (why.length === 0) return { sent: false, skipped: "no-flags", recipients: [] };

  const to = await alertRecipients(call.agentId);
  if (to.length === 0) return { sent: false, skipped: "no-recipients", recipients: [] };

  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn(`[alerts] RESEND_API_KEY not set — would alert ${to.join(", ")} about call ${call.id} (${why.join(", ")})`);
    return { sent: false, skipped: "no-email-provider", recipients: to };
  }

  const base = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:560px">
      <p style="font-size:13px;color:#9C7B45;margin:0 0 8px">Solenne · dikkat gerektiren arama</p>
      <h2 style="margin:0 0 12px;font-size:18px">${esc(why.join(" · "))}</h2>
      <p style="margin:0 0 4px"><b>Arayan:</b> ${esc(call.caller)} ${call.number && call.number !== "web" ? `(${esc(call.number)})` : ""}</p>
      <p style="margin:0 0 12px"><b>Zaman:</b> ${esc(call.date)} ${esc(call.time)} · ${esc(call.duration)}</p>
      <p style="margin:0 0 16px;line-height:1.5">${esc(call.summary.tr || "Özet henüz hazır değil.")}</p>
      ${base ? `<a href="${esc(base)}/calls" style="display:inline-block;background:#C9A96E;color:#0E0C0A;padding:10px 16px;border-radius:8px;text-decoration:none;font-weight:600">Görüşmeyi panelde aç</a>` : ""}
    </div>`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.ALERT_FROM_EMAIL ?? "Solenne <onboarding@resend.dev>",
        to,
        subject: `Solenne · ${why.join(", ")} — ${call.caller}`,
        html,
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      console.error(`[alerts] resend ${res.status} ${body.slice(0, 300)}`);
      return { sent: false, recipients: to, error: `resend ${res.status}` };
    }
    return { sent: true, recipients: to };
  } catch (err) {
    console.error("[alerts] send failed", err);
    return { sent: false, recipients: to, error: "network" };
  }
}
