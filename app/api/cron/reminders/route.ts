import { NextResponse, type NextRequest } from "next/server";
import { runReminders } from "@/lib/reminders";

/**
 * Daily (Vercel Cron, 07:00 UTC = 10:00 Istanbul): reminder calls for
 * tomorrow's bookings whose caller consented. Vercel sends
 * `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const result = await runReminders();
  console.log("[cron] reminders", JSON.stringify(result));
  return NextResponse.json({ ok: true, ...result });
}
