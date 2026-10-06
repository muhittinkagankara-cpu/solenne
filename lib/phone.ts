/**
 * Turkish phone numbers as people say them ("0532 123 45 67", "532…",
 * "+90 532…") → E.164 ("+905321234567"). Returns null when it doesn't look
 * like a dialable TR number (10 national digits starting with 2–5 or 8).
 */
export function toE164TR(input: string | null | undefined): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (trimmed.startsWith("+") && !trimmed.startsWith("+90")) {
    // Already international and not Turkish — keep digits as given.
    const digits = trimmed.replace(/\D/g, "");
    return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  }
  let d = trimmed.replace(/\D/g, "");
  if (d.startsWith("90") && d.length === 12) d = d.slice(2);
  if (d.startsWith("0") && d.length === 11) d = d.slice(1);
  return /^[2-58]\d{9}$/.test(d) ? `+90${d}` : null;
}
