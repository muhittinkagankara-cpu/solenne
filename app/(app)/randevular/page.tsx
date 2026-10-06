import { resolveCockpit } from "@/lib/business";
import { createAdminClient } from "@/lib/supabase/admin";
import { outboundPhoneNumberId } from "@/lib/vapi";
import { SetupPrompt } from "@/components/app/setup-prompt";
import { AppointmentsView, type ApptRow, type WaitRow } from "./appointments-view";

/** Start of the window shown (a week back) and "now", taken once per request. */
function timeWindow() {
  const now = Date.now();
  return { now, since: new Date(now - 7 * 86_400_000).toISOString() };
}

/** Bookings the assistant made (with reminder consent/status) and the waitlist. */
export default async function AppointmentsPage() {
  const { business } = await resolveCockpit();
  if (!business) return <SetupPrompt />;

  const supabase = createAdminClient();
  const { now, since } = timeWindow();
  const [{ data: appts }, { data: waits }] = supabase
    ? await Promise.all([
        supabase
          .from("appointments")
          .select("id, starts_at, customer_name, customer_phone, service, status, reminder_consent, reminder_status")
          .eq("business_id", business.id)
          .gte("starts_at", since)
          .order("starts_at", { ascending: true })
          .limit(300),
        supabase
          .from("waitlist")
          .select("id, created_at, wanted_date, customer_name, customer_phone, service, status")
          .eq("business_id", business.id)
          .in("status", ["waiting", "offered"])
          .order("wanted_date", { ascending: true })
          .limit(200),
      ])
    : [{ data: [] }, { data: [] }];

  return (
    <AppointmentsView
      appointments={(appts ?? []) as ApptRow[]}
      waitlist={(waits ?? []) as WaitRow[]}
      calendarConnected={Boolean(business.calendar_id)}
      outboundReady={Boolean(business.vapi_phone_number_id || outboundPhoneNumberId())}
      now={now}
    />
  );
}
