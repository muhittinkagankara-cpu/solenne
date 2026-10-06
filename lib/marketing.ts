/**
 * Landing-page content (bilingual { tr, en }). Everything here describes what
 * Solenne actually does today — illustrative examples are labelled as such.
 * Brand copy (hero, features, pricing, FAQ) lives in app.config.ts.
 */
import type { L } from "@/lib/i18n/config";
import type { Turn } from "@/lib/calls";

/** The scripted example conversation for the landing "listen in" demo. */
export const DEMO_SCRIPT: Turn[] = [
  { who: "agent", at: 0, text: { tr: "Merhaba, ben Solenne, yapay zekâ destekli asistanınız. Size nasıl yardımcı olabilirim?", en: "Hello, this is Solenne, your AI assistant. How can I help you?" } },
  { who: "caller", at: 3, text: { tr: "Merhaba, bir randevu almak istiyorum.", en: "Hi, I'd like to book an appointment." } },
  { who: "agent", at: 6, text: { tr: "Memnuniyetle. Adınızı ve hangi gün size uygun olduğunu alabilir miyim?", en: "Happy to help. May I have your name and which day suits you?" } },
  { who: "caller", at: 10, text: { tr: "Ayşe Demir, salı sabahı olursa harika olur.", en: "Ayşe Demir — Tuesday morning would be great." } },
  { who: "agent", at: 13, text: { tr: "Teşekkürler Ayşe Hanım. Salı sabahı için talebinizi aldım, ekibimiz kısa süre içinde teyit edecek.", en: "Thank you, Ayşe. I've noted your request for Tuesday morning — the team will confirm shortly." } },
];

export interface UseCase {
  icon: string;
  title: L;
  body: L;
  /** sector pilot page */
  href: string;
}

export const USE_CASES: UseCase[] = [
  { href: "/pilot/klinik", icon: "stethoscope", title: { tr: "Klinikler", en: "Clinics" }, body: { tr: "Randevu taleplerini ve hasta sorularını mesai dışında da karşılar.", en: "Takes appointment requests and patient questions, even after hours." } },
  { href: "/pilot/emlak", icon: "home", title: { tr: "Emlak", en: "Real estate" }, body: { tr: "İlan için arayanların bilgilerini ve görüntüleme taleplerini alır.", en: "Captures caller details and viewing requests for your listings." } },
  { href: "/pilot/otel-restoran", icon: "utensils", title: { tr: "Restoranlar", en: "Restaurants" }, body: { tr: "Rezervasyon taleplerini ve özel notları yoğun saatlerde bile not eder.", en: "Notes reservation requests and special notes, even at peak hours." } },
  { href: "/pilot/servis", icon: "briefcase", title: { tr: "Hizmet işletmeleri", en: "Service businesses" }, body: { tr: "Siz meşgulken arayanları karşılar, talepleri özetleyip size iletir.", en: "Greets callers while you're busy and hands you a summary of each request." } },
];

export interface CompareRow {
  label: L;
  callCenter: boolean | L;
  voicemail: boolean | L;
  vox: boolean | L;
}

export const COMPARE: CompareRow[] = [
  { label: { tr: "7/24 her aramayı karşılar", en: "Answers every call 24/7" }, callCenter: { tr: "Sınırlı", en: "Limited" }, voicemail: false, vox: true },
  { label: { tr: "Randevu talebi alır", en: "Takes appointment requests" }, callCenter: true, voicemail: false, vox: true },
  { label: { tr: "Aynı anda birden çok arama", en: "Handles calls in parallel" }, callCenter: false, voicemail: true, vox: true },
  { label: { tr: "Dakika başı maliyet", en: "Cost per minute" }, callCenter: { tr: "$$$", en: "$$$" }, voicemail: { tr: "$", en: "$" }, vox: { tr: "¢", en: "¢" } },
  { label: { tr: "Transkript, kayıt & özet", en: "Transcript, recording & summary" }, callCenter: { tr: "Kısmen", en: "Partial" }, voicemail: false, vox: true },
];

export interface Testimonial {
  quote: L;
  name: L;
  role: L;
  initials: string;
}

/** Example scenarios (not customer quotes) — clearly labelled on the page. */
export const TESTIMONIALS: Testimonial[] = [
  { quote: { tr: "Gece 23:40'ta arayan hasta, ertesi sabah için kontrol randevusu talebini bıraktı; ekip sabah özeti okuyup teyit etti.", en: "A patient calling at 11:40 PM left a check-up request for the next morning; the team read the summary and confirmed it." }, name: { tr: "Diş klinikleri", en: "Dental clinics" }, role: { tr: "Örnek senaryo", en: "Example scenario" }, initials: "DC" },
  { quote: { tr: "Hafta sonu ilan için arayan alıcının adı, numarası ve görüntüleme talebi eksiksiz kaydedildi.", en: "A weekend buyer's name, number and viewing request were captured in full." }, name: { tr: "Emlak ofisleri", en: "Real estate" }, role: { tr: "Örnek senaryo", en: "Example scenario" }, initials: "RE" },
  { quote: { tr: "Masa rezervasyonu için arayan misafirin talebi, alerji notuyla birlikte panelde özetlendi.", en: "A guest's table request was summarized in the cockpit, allergy note included." }, name: { tr: "Restoranlar & oteller", en: "Restaurants & hotels" }, role: { tr: "Örnek senaryo", en: "Example scenario" }, initials: "RH" },
  { quote: { tr: "Toplantıdayken gelen acil fatura araması kaçmadı; transkript ve ses kaydı panelde hazırdı.", en: "An urgent billing call during a meeting wasn't lost — the transcript and recording were waiting in the cockpit." }, name: { tr: "Hizmet işletmeleri", en: "Service businesses" }, role: { tr: "Örnek senaryo", en: "Example scenario" }, initials: "SB" },
];

export const HOW_STEPS: { icon: string; title: L; body: L }[] = [
  { icon: "phone", title: { tr: "Numaranızı bağlayın", en: "Connect a number" }, body: { tr: "Solenne'e bir telefon numarası atanır; aramalar doğrudan asistana gelir.", en: "Solenne gets a phone number; calls go straight to your assistant." } },
  { icon: "bot", title: { tr: "Asistanı tarif edin", en: "Describe the assistant" }, body: { tr: "Düz cümlelerle ne yapacağını, nasıl karşılayacağını ve neleri soracağını belirleyin.", en: "Tell it in plain words what to do, how to greet and what to ask." } },
  { icon: "phone-incoming", title: { tr: "Aramaları açsın", en: "It answers calls" }, body: { tr: "Solenne 7/24 açar, talepleri not alır; her görüşme panelinize transkript ve özetle düşer.", en: "Solenne answers 24/7 and takes requests — every call lands in your cockpit with a transcript and summary." } },
];
