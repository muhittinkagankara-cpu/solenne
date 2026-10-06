import { redirect } from "next/navigation";
import { getBusinessFor } from "@/lib/business";
import { serviceAccountEmail } from "@/lib/google-calendar";
import { getCurrentUser } from "@/lib/supabase/server";
import { SetupForm, type SetupDefaults } from "./setup-form";

/** The setup wizard: business details in, the business's own assistant out. */
export default async function SetupPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const b = await getBusinessFor(user.id);

  const defaults: SetupDefaults | null = b
    ? {
        name: b.name,
        sector: b.sector,
        type: b.business_type ?? "",
        city: b.city ?? "",
        address: b.address ?? "",
        hours: b.hours ?? "",
        services: b.services ?? "",
        extra: b.extra_info ?? "",
        collect: b.collect_fields,
        calendarId: b.calendar_id ?? "",
        slotMinutes: b.appointment_minutes,
        openDays: b.open_days,
        openTime: b.open_time,
        closeTime: b.close_time,
      }
    : null;

  return <SetupForm defaults={defaults} calendarEmail={serviceAccountEmail()} />;
}
