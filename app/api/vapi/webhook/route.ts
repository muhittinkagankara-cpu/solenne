import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { sendCallAlert } from "@/lib/alerts";
import { getVapiCall } from "@/lib/vapi";

/**
 * Vapi server URL. Vapi posts an `end-of-call-report` when a call ends; if
 * the post-call analysis flagged the call (urgent / complaint / wants a
 * person) we email the assistant's owner. Authenticated with a shared secret
 * header set on the assistant (`server.headers`, see lib/assistant-template).
 */
export async function POST(request: NextRequest) {
  const secret = process.env.VAPI_WEBHOOK_SECRET;
  const given = request.headers.get("x-solenne-secret") ?? "";
  if (!secret || given.length !== secret.length || !timingSafeEqual(Buffer.from(given), Buffer.from(secret))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { message?: { type?: string; call?: { id?: string } } } | null;
  const message = body?.message;
  if (message?.type !== "end-of-call-report" || !message.call?.id) {
    return NextResponse.json({ ok: true, ignored: message?.type ?? "unknown" });
  }

  // Read the call back from Vapi: the analysis (flags, summary) can land a
  // moment after the report, so retry briefly before giving up.
  let call = await getVapiCall(message.call.id);
  for (let i = 0; i < 3 && call && !call.summary.tr; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    call = await getVapiCall(message.call.id);
  }
  if (!call) return NextResponse.json({ ok: false, error: "call not found" }, { status: 404 });

  const result = await sendCallAlert(call);
  return NextResponse.json({ ok: true, alert: result });
}
