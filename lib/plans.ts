/**
 * Plans and their monthly minute allowances. Used by the admin panel to set a
 * business's limit; prices are informational until approved for the site.
 * Cost basis (2026-10): ~$0.08/min measured on Vapi, planned at $0.10 with a
 * buffer ($1 = 50 TL → 5 TL/min); the business brings its own phone line.
 */
import type { L } from "@/lib/i18n/config";

export interface Plan {
  id: string;
  name: L;
  /** monthly price in TL, excl. VAT; null = free / custom */
  priceTl: number | null;
  minutes: number;
  /** TL per minute beyond the allowance */
  overageTl: number | null;
}

export const PLANS: Plan[] = [
  { id: "pilot", name: { tr: "Pilot", en: "Pilot" }, priceTl: null, minutes: 200, overageTl: null },
  { id: "baslangic", name: { tr: "Başlangıç", en: "Starter" }, priceTl: 1990, minutes: 120, overageTl: 12 },
  { id: "profesyonel", name: { tr: "Profesyonel", en: "Pro" }, priceTl: 4990, minutes: 350, overageTl: 11 },
  { id: "isletme", name: { tr: "İşletme", en: "Business" }, priceTl: 11990, minutes: 900, overageTl: 10 },
  { id: "ozel", name: { tr: "Özel", en: "Custom" }, priceTl: null, minutes: 2000, overageTl: null },
];

export const planById = (id: string) => PLANS.find((p) => p.id === id);
