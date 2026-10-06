import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAdmin } from "@/lib/supabase/server";
import { ApplicationsView, type Application } from "./applications-view";

/** Pilot applications — only for ADMIN_EMAILS; everyone else gets a 404. */
export default async function ApplicationsPage() {
  if (!(await isAdmin())) notFound();

  const supabase = createAdminClient();
  const { data, error } = supabase
    ? await supabase
        .from("pilot_applications")
        .select("id, created_at, sector, clinic_name, contact_name, email, phone, city, specialty, monthly_inquiries, languages, message, locale")
        .order("created_at", { ascending: false })
        .limit(500)
    : { data: null, error: { message: "Supabase not configured" } };

  if (error) console.error("[applications] load failed", error.message);
  return <ApplicationsView applications={(data ?? []) as Application[]} failed={Boolean(error)} />;
}
