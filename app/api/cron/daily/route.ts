import { NextResponse, type NextRequest } from "next/server";
import { runReminders } from "@/lib/reminders";
import { applyRetention } from "@/lib/retention";
import { liftSuspensions } from "@/lib/usage";

export const maxDuration = 300;

/**
 * Daily maintenance (Vercel Cron, 07:00 UTC = 10:00 Istanbul):
 *  1. lift usage suspensions (new month / raised limit),
 *  2. reminder calls for tomorrow's consented bookings,
 *  3. delete data older than the retention window.
 * Vercel sends `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const lifted = await liftSuspensions();
  const reminders = await runReminders();
  const retention = await applyRetention();
  const result = { lifted, reminders, retention };
  console.log("[cron] daily", JSON.stringify(result));
  return NextResponse.json({ ok: true, ...result });
}
