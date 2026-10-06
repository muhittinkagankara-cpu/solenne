import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "./config";

/** Email of the signed-in user (verified JWT claims), or null. */
export async function getCurrentUserEmail(): Promise<string | null> {
  if (!isSupabaseConfigured) return null;
  const cookieStore = await cookies();
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      // Server components can't set cookies; the proxy refreshes the session.
      setAll() {},
    },
  });
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims?.email;
  return typeof email === "string" ? email.toLowerCase() : null;
}

/** ADMIN_EMAILS (comma-separated) may see internal pages such as pilot applications. */
export async function isAdmin(): Promise<boolean> {
  const admins = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (admins.length === 0) return false;
  const email = await getCurrentUserEmail();
  return email !== null && admins.includes(email);
}
