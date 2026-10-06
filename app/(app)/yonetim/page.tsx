import { notFound } from "next/navigation";
import type { Business } from "@/lib/business";
import { planById } from "@/lib/plans";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAdmin } from "@/lib/supabase/server";
import { monthStart } from "@/lib/usage";
import { AdminView, type AdminRow, type AdminTotals, type PendingUser } from "./admin-view";

/** Admin console: every business, its setup, plan and this month's usage. 404 for non-admins. */
export default async function AdminPage() {
  if (!(await isAdmin())) notFound();
  const supabase = createAdminClient();
  if (!supabase) notFound();

  const since = monthStart().toISOString();
  const [{ data: businesses }, { data: usage }, { data: users }, { count: applications }] = await Promise.all([
    supabase.from("businesses").select("*").order("created_at", { ascending: false }),
    supabase.from("call_usage").select("business_id, seconds, cost_usd").gte("started_at", since),
    supabase.auth.admin.listUsers({ perPage: 1000 }),
    supabase.from("pilot_applications").select("id", { count: "exact", head: true }),
  ]);

  const perBusiness = new Map<string, { seconds: number; cost: number; calls: number }>();
  for (const u of usage ?? []) {
    const cur = perBusiness.get(u.business_id) ?? { seconds: 0, cost: 0, calls: 0 };
    cur.seconds += u.seconds;
    cur.cost += Number(u.cost_usd ?? 0);
    cur.calls += 1;
    perBusiness.set(u.business_id, cur);
  }
  const emails = new Map((users?.users ?? []).map((u) => [u.id, u.email ?? "—"]));

  const rows: AdminRow[] = ((businesses ?? []) as (Business & { created_at: string })[]).map((b) => {
    const u = perBusiness.get(b.id) ?? { seconds: 0, cost: 0, calls: 0 };
    return {
      id: b.id,
      name: b.name,
      sector: b.sector,
      ownerEmail: emails.get(b.owner_id) ?? "—",
      createdAt: b.created_at,
      plan: b.plan,
      limit: b.monthly_minutes_limit,
      usedMinutes: Math.ceil(u.seconds / 60),
      calls: u.calls,
      costUsd: u.cost,
      suspended: Boolean(b.suspended_at),
      hasAssistant: Boolean(b.vapi_assistant_id),
      hasCalendar: Boolean(b.calendar_id),
      line: b.phone_number,
    };
  });

  const owners = new Set(rows.map((r) => (businesses ?? []).find((b) => b.id === r.id)?.owner_id));
  const adminEmails = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase());
  const pending: PendingUser[] = (users?.users ?? [])
    .filter((u) => !owners.has(u.id) && !adminEmails.includes((u.email ?? "").toLowerCase()))
    .map((u) => ({ email: u.email ?? "—", createdAt: u.created_at, confirmed: Boolean(u.email_confirmed_at) }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const totals: AdminTotals = {
    businesses: rows.length,
    activeThisMonth: rows.filter((r) => r.calls > 0).length,
    minutes: rows.reduce((s, r) => s + r.usedMinutes, 0),
    costUsd: rows.reduce((s, r) => s + r.costUsd, 0),
    mrrTl: rows.reduce((s, r) => s + (planById(r.plan)?.priceTl ?? 0), 0),
    pendingSignups: pending.length,
    applications: applications ?? 0,
  };

  return <AdminView rows={rows} pending={pending} totals={totals} />;
}
