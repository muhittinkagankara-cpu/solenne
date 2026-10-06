import { permanentRedirect } from "next/navigation";

/** Old clinic pilot URL (already shared in outreach) → the sector page. */
export default function Page() {
  permanentRedirect("/pilot/klinik");
}
