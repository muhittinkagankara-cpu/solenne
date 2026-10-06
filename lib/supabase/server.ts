import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "./config";

export interface CurrentUser {
  id: string;
  email: string | null;
}

/** The signed-in user from verified JWT claims, or null. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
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
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return { id: claims.sub, email: typeof claims.email === "string" ? claims.email.toLowerCase() : null };
}

/** Email of the signed-in user, or null. */
export async function getCurrentUserEmail(): Promise<string | null> {
  return (await getCurrentUser())?.email ?? null;
}

/** ADMIN_EMAILS (comma-separated) may see internal pages such as pilot applications. */
export function isAdminEmail(email: string | null): boolean {
  if (!email) return false;
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(email);
}

export async function isAdmin(): Promise<boolean> {
  return isAdminEmail(await getCurrentUserEmail());
}
