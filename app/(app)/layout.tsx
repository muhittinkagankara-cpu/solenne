import { TopNav } from "@/components/app/top-nav";
import { StatusBar } from "@/components/app/status-bar";
import { isVapiConfigured } from "@/lib/vapi";
import { isAdmin } from "@/lib/supabase/server";

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const admin = await isAdmin();
  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <TopNav showApplications={admin} />
      <main className="flex-1 overflow-y-auto">{children}</main>
      <StatusBar vapiConnected={isVapiConfigured} />
    </div>
  );
}
