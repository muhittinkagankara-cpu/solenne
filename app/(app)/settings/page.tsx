import appConfig from "@/app.config";
import { resolveCockpit } from "@/lib/business";
import { planById } from "@/lib/plans";
import { retentionDays } from "@/lib/retention";
import { getCurrentUserEmail } from "@/lib/supabase/server";
import { usageFor } from "@/lib/usage";
import { SettingsView } from "./settings-view";

/** Account, plan & usage, privacy and (admins only) integration status. */
export default async function SettingsPage() {
  const [{ business, admin }, email] = await Promise.all([resolveCockpit(), getCurrentUserEmail()]);
  const usage = business ? await usageFor(business) : null;

  const connected: Record<string, boolean> = {};
  if (admin) {
    for (const it of appConfig.integrations) connected[it.key] = it.envVars.every((v) => !!process.env[v]);
  }

  return (
    <SettingsView
      email={email}
      business={
        business
          ? {
              name: business.name,
              sector: business.sector,
              plan: planById(business.plan)?.name ?? { tr: business.plan, en: business.plan },
              calendar: Boolean(business.calendar_id),
              line: business.phone_number,
            }
          : null
      }
      usage={usage ? { used: usage.usedMinutes, limit: usage.limitMinutes, suspended: usage.suspended } : null}
      retentionDays={retentionDays()}
      integrations={admin ? connected : null}
    />
  );
}
