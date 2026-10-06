import { TopNav } from "@/components/app/top-nav";
import { StatusBar } from "@/components/app/status-bar";
import { isVapiConfigured } from "@/lib/vapi";
import { resolveCockpit } from "@/lib/business";

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { business, admin } = await resolveCockpit();
  // Owners see their own number; the house number is only shown to admins.
  const phone = business?.phone_number ?? (admin && !business ? process.env.NEXT_PUBLIC_DISPLAY_PHONE ?? null : null);
  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <TopNav showApplications={admin} phone={phone} />
      <main className="flex-1 overflow-y-auto">{children}</main>
      <StatusBar vapiConnected={isVapiConfigured} />
    </div>
  );
}
