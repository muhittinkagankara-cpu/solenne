import { notFound } from "next/navigation";
import { PilotPage } from "@/components/marketing/pilot-page";
import { SECTOR_SLUGS, getSector } from "@/lib/sectors";

export function generateStaticParams() {
  return SECTOR_SLUGS.map((sektor) => ({ sektor }));
}

/** Sector-specific pilot page, e.g. /pilot/klinik. */
export default async function Page({ params }: { params: Promise<{ sektor: string }> }) {
  const { sektor } = await params;
  if (!getSector(sektor)) notFound();
  return <PilotPage slug={sektor} />;
}
