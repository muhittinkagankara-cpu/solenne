"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { deleteAccount } from "@/lib/account";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/config";
import { getCurrentUser } from "@/lib/supabase/server";

export type DeleteState = { status: "idle" | "error"; error?: "confirm" | "auth" | "failed" };

/** The phrase the owner must type to confirm. */
const CONFIRM = "SİL";

/** Deletes the signed-in owner's account and all their data, then signs them out. */
export async function deleteMyAccount(_prev: DeleteState, form: FormData): Promise<DeleteState> {
  const user = await getCurrentUser();
  if (!user) return { status: "error", error: "auth" };
  if (String(form.get("confirm") ?? "").trim().toLocaleUpperCase("tr-TR") !== CONFIRM) return { status: "error", error: "confirm" };

  const result = await deleteAccount(user.id);
  if (!result.ok) return { status: "error", error: "failed" };

  // Clear the session cookies (the user no longer exists).
  const cookieStore = await cookies();
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => list.forEach(({ name, value, options }) => cookieStore.set(name, value, options)),
    },
  });
  await supabase.auth.signOut({ scope: "local" });
  for (const c of cookieStore.getAll()) if (c.name.startsWith("sb-")) cookieStore.delete(c.name);

  redirect("/?hesap=silindi");
}
