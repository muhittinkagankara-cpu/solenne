/**
 * Human handoff (server-only). The assistant's transfer tool has no fixed
 * destination; Vapi asks /api/vapi/webhook where to send the call and this
 * decides: inside the clinic's transfer hours → its phone (blind transfer);
 * outside them → refuse, so the assistant takes a note, and email the owner
 * right away instead of waiting for the end-of-call report.
 */
import { esc, ownerEmails, sendEmail } from "@/lib/alerts";
import type { Business } from "@/lib/business";
import { isoWeekday, todayIstanbul, TZ } from "@/lib/google-calendar";

/**
 * Numbers a call may be transferred to: Turkish landlines and mobiles
 * (+90 2xx–5xx) and 0850 lines. Foreign and premium-rate numbers are refused
 * so a transfer can never be used to run up charges on the clinic's line.
 */
export const isAllowedTransferNumber = (n: string | null | undefined): n is string => /^\+90(?:[2-5]\d{9}|850\d{7})$/.test(n ?? "");

type TransferFields = Pick<Business, "transfer_phone" | "transfer_days" | "transfer_from" | "transfer_to">;

/** May a call be transferred to the clinic right now (Istanbul time)? */
export function transferOpen(b: TransferFields, now = new Date()): boolean {
  if (!isAllowedTransferNumber(b.transfer_phone)) return false;
  if (!b.transfer_days.includes(isoWeekday(todayIstanbul()))) return false;
  const hhmm = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: TZ }).format(now);
  return hhmm >= b.transfer_from && hhmm < b.transfer_to;
}

export type TransferAnswer = { destination: { type: "number"; number: string; message: string } } | { error: string };

/** The answer to Vapi's `transfer-destination-request` for one business. */
export async function answerTransfer(business: Business | null, caller: string | null): Promise<TransferAnswer> {
  if (business?.transfer_phone && transferOpen(business)) {
    return { destination: { type: "number", number: business.transfer_phone, message: "Sizi hemen bir yetkiliye aktarıyorum, lütfen hatta kalın." } };
  }
  if (business) {
    const to = await ownerEmails({ businessId: business.id });
    await sendEmail(
      to,
      "Solenne · Bir arayan yetkiliyle görüşmek istedi",
      `<h2 style="margin:0 0 12px;font-size:18px">Aktarma saatleri dışında yetkili istendi</h2>
       <p style="margin:0 0 4px"><b>Arayan:</b> ${esc(caller ?? "numara bilinmiyor")}</p>
       <p style="margin:0;line-height:1.5">Arama şu an sürüyor olabilir; asistan arayanın adını, numarasını ve konuyu not alıyor. Görüşme bitince özet panelde görünecek.</p>`,
      { label: "Görüşmeleri aç", path: "/calls" },
    );
  }
  return { error: "Klinik şu an aktarım kabul etmiyor. Arayanın adını, telefon numarasını ve konuyu not al; ekibin en kısa sürede geri arayacağını söyle." };
}
