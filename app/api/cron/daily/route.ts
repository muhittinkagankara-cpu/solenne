import { NextResponse, type NextRequest } from "next/server";
import { offerOpenSlots, runReminders, sweepStaleCalls } from "@/lib/reminders";
import { applyRetention } from "@/lib/retention";
import { liftSuspensions } from "@/lib/usage";

export const maxDuration = 300;

/**
 * Maintenance (Vercel Cron, twice a day: 07:00 and 12:00 UTC = 10:00 and
 * 15:00 Istanbul). Every step is safe to repeat:
 *  1. lift usage suspensions (new month / raised limit),
 *  2. settle outbound calls whose end report never arrived,
 *  3. reminder calls for tomorrow's consented bookings — the afternoon run
 *     retries the people the morning run couldn't reach,
 *  4. offer slots that opened while nobody could be called to the waitlist,
 *  5. delete data older than the retention window.
 * Vercel sends `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const lifted = await liftSuspensions();
  const swept = await sweepStaleCalls();
  const reminders = await runReminders();
  const waitlistOffers = await offerOpenSlots();
  const retention = await applyRetention();
  const result = { lifted, swept, reminders, waitlistOffers, retention };
  console.log("[cron] daily", JSON.stringify(result));
  return NextResponse.json({ ok: true, ...result });
}
