import { redirect } from "next/navigation";
import { getBusinessFor } from "@/lib/business";
import { serviceAccountEmail } from "@/lib/google-calendar";
import { VAPI_SIP_IPS, inboundSipUri } from "@/lib/phone-line";
import { getCurrentUser } from "@/lib/supabase/server";
import { SetupForm, type SetupDefaults } from "./setup-form";

/** The setup wizard: business details in, the business's own assistant out. */
export default async function SetupPage({ searchParams }: { searchParams: Promise<{ kaydedildi?: string }> }) {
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
        transferPhone: b.transfer_phone ?? "",
        transferDays: b.transfer_days,
        transferFrom: b.transfer_from,
        transferTo: b.transfer_to,
        lineNumber: b.phone_number ?? "",
        sipServer: b.sip_server ?? "",
        sipUsername: b.sip_username ?? "",
        lineConnected: Boolean(b.vapi_phone_number_id),
      }
    : null;
  const line =
    b?.vapi_sip_credential_id && b.phone_number ? { uri: inboundSipUri(b.phone_number, b.vapi_sip_credential_id), ips: VAPI_SIP_IPS } : null;
  const { kaydedildi } = await searchParams;

  return <SetupForm defaults={defaults} calendarEmail={serviceAccountEmail()} line={line} saved={kaydedildi === "1"} />;
}
