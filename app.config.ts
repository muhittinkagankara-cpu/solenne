/**
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │  app.config.ts — the single source of truth for this starter.            │
 * │                                                                          │
 * │  Every user-facing string is bilingual: { tr: "...", en: "..." }.        │
 * │  The guided setup (run `/setup`, or say "bu projeyi kur") edits this      │
 * │  file plus app/globals.css and .env.local.                               │
 * └──────────────────────────────────────────────────────────────────────────┘
 */
import type { L } from "@/lib/i18n/config";

export type IconName = string;

export interface NavItem {
  label: L;
  href: string;
  icon: IconName;
}

export interface Feature {
  icon: IconName;
  title: L;
  body: L;
}

export interface Stat {
  value: string;
  label: L;
}

export interface PricingTier {
  name: L;
  /** TR shows TL (+KDV), EN shows USD — see the cost model in the pricing notes. */
  price: L;
  period?: L;
  tagline: L;
  features: L[];
  cta: L;
  featured?: boolean;
}

export interface FaqItem {
  q: L;
  a: L;
}

export interface Integration {
  key: string;
  name: string;
  envVars: string[];
  required: boolean;
  docsUrl: string;
  purpose: string;
}

export interface AppConfig {
  name: string;
  tagline: L;
  description: L;
  domain: string;
  logoText: string;
  accentName: string;
  marketing: {
    badge: L;
    heroTitle: L;
    /** Serif-italic accent line shown under the hero title. */
    heroAccent: L;
    heroSubtitle: L;
    heroCtaPrimary: L;
    heroCtaSecondary: L;
    features: Feature[];
    stats: Stat[];
    pricing: PricingTier[];
    faq: FaqItem[];
  };
  nav: NavItem[];
  integrations: Integration[];
}

export const appConfig: AppConfig = {
  name: "Solenne",
  tagline: { tr: "Siz yokken de biz buradayız.", en: "We're here, even when you're not." },
  description: {
    tr: "Solenne, işletmeniz adına telefonu sıcak bir sesle açan AI asistanınız. Randevu taleplerini alır, sorulara yanıt verir, önemli aramaları size iletir — gece gündüz, hafta sonu, tatilde. Arayan herkes ilgiyle karşılanır, siz de içiniz rahat işinize odaklanırsınız.",
    en: "Solenne is your AI assistant that answers the phone for your business with a warm voice. It takes appointment requests, answers questions and flags important calls for you — day and night, weekends, holidays. Every caller is welcomed with care, so you can focus on your work with peace of mind.",
  },
  domain: "solenne.ai",
  logoText: "S",
  accentName: "champagne",

  marketing: {
    badge: { tr: "★ Yeni: Türkçe konuşan AI telefon asistanı", en: "★ New: a Turkish-speaking AI phone assistant" },
    heroTitle: {
      tr: "Her arayan sıcak bir sesle karşılanır.",
      en: "Every caller is met with a warm voice.",
    },
    heroAccent: {
      tr: "Siz yokken de biz buradayız.",
      en: "We're here, even when you're not.",
    },
    heroSubtitle: {
      tr: "Solenne telefonunuzu ilk çalışta açar, arayanı gerçekten dinler, randevu talebini alır ve her görüşmeyi size özetler. Toplantıdayken, gece yarısı ya da tatildeyken — müşterileriniz asla bekletilmez.",
      en: "Solenne picks up on the first ring, truly listens, takes the appointment request and summarizes every call for you. In a meeting, at midnight or on holiday — your customers are never kept waiting.",
    },
    heroCtaPrimary: { tr: "Ücretsiz deneyin", en: "Try it free" },
    heroCtaSecondary: { tr: "Sesimizi dinleyin", en: "Hear our voice" },
    features: [
      { icon: "audio-lines", title: { tr: "Doğal Türkçe ses", en: "Natural Turkish voice" }, body: { tr: "Doğal duraklamalarla akıcı konuşur, araya girildiğinde dinler. Sorulursa yapay zekâ olduğunu açıkça söyler.", en: "Speaks fluently with natural pauses and listens when interrupted. If asked, it says plainly that it's an AI." } },
      { icon: "calendar-check", title: { tr: "Randevu talebi alır", en: "Takes appointment requests" }, body: { tr: "Ad, telefon ve tercih edilen gün-saati alır, talebi tekrar edip onaylar; ekibiniz sonra teyit eder.", en: "Collects name, phone and preferred time, reads the request back, and your team confirms it afterwards." } },
      { icon: "notebook-pen", title: { tr: "Hiçbir şeyi unutmaz", en: "Never forgets a detail" }, body: { tr: "Soruları, şikâyetleri ve geri arama taleplerini eksiksiz not alır; bilmediği bilgiyi uydurmaz.", en: "Notes questions, complaints and callback requests in full — and never makes up what it doesn't know." } },
      { icon: "clock", title: { tr: "7/24 açık", en: "24/7 coverage" }, body: { tr: "Mesai dışı, tatil, yoğun saatler — fark etmez. Her arama karşılanır.", en: "After hours, holidays, busy hours — it doesn't matter. Every call is answered." } },
      { icon: "file-text", title: { tr: "Transkript, kayıt & özet", en: "Transcript, recording & summary" }, body: { tr: "Her görüşme panelinize tam transkript, ses kaydı ve kısa bir Türkçe özetle düşer.", en: "Every call lands in your cockpit with a full transcript, the recording and a short summary." } },
      { icon: "shield-check", title: { tr: "Şeffaf ve güvenli", en: "Transparent and secure" }, body: { tr: "Arayana görüşmenin kaydedilebileceğini baştan söyler; kişisel verileri yalnızca talebi iletmek için ister.", en: "Tells callers up front that the call may be recorded and only asks for personal data needed for the request." } },
    ],
    stats: [
      { value: "7/24", label: { tr: "her an açık", en: "always on" } },
      { value: "1.", label: { tr: "çalışta açar", en: "ring pickup" } },
      { value: "TR", label: { tr: "doğal Türkçe", en: "natural Turkish" } },
      { value: "100%", label: { tr: "transkriptli", en: "transcribed" } },
    ],
    // Cost model (2026-10, measured on Vapi): ~$0.08/min all-in before telephony,
    // planned at $0.10/min. Tiers target ~60–70% gross margin. FX used: $1 = 50 TL.
    pricing: [
      {
        name: { tr: "Başlangıç", en: "Starter" },
        price: { tr: "2.490 ₺", en: "$49" },
        period: { tr: "/ay", en: "/mo" },
        tagline: { tr: "Küçük işletmeler için.", en: "For small businesses." },
        features: [
          { tr: "Ayda 150 dakika dahil", en: "150 minutes / month included" },
          { tr: "1 asistan, 1 telefon numarası", en: "1 assistant, 1 phone number" },
          { tr: "Transkript, ses kaydı & özet", en: "Transcripts, recordings & summaries" },
          { tr: "Aşım: 15 ₺ / dakika", en: "Overage: $0.30 / minute" },
        ],
        cta: { tr: "Pilotla başla", en: "Start with a pilot" },
      },
      {
        name: { tr: "Profesyonel", en: "Pro" },
        price: { tr: "7.490 ₺", en: "$149" },
        period: { tr: "/ay", en: "/mo" },
        tagline: { tr: "Yoğun telefon trafiği olanlar için.", en: "For busy phone lines." },
        features: [
          { tr: "Başlangıç'taki her şey", en: "Everything in Starter" },
          { tr: "Ayda 500 dakika dahil", en: "500 minutes / month included" },
          { tr: "Aşım: 14 ₺ / dakika", en: "Overage: $0.28 / minute" },
        ],
        cta: { tr: "Pilotla başla", en: "Start with a pilot" },
        featured: true,
      },
      {
        name: { tr: "İşletme", en: "Business" },
        price: { tr: "19.990 ₺", en: "$399" },
        period: { tr: "/ay", en: "/mo" },
        tagline: { tr: "Yüksek hacimli operasyonlar için.", en: "For high-volume operations." },
        features: [
          { tr: "Profesyonel'deki her şey", en: "Everything in Pro" },
          { tr: "Ayda 1.500 dakika dahil", en: "1,500 minutes / month included" },
          { tr: "Aşım: 13 ₺ / dakika", en: "Overage: $0.25 / minute" },
          { tr: "Özel destek", en: "Dedicated support" },
        ],
        cta: { tr: "Bize ulaşın", en: "Contact us" },
      },
    ],
    faq: [
      { q: { tr: "Ajan gerçekten insan gibi mi konuşuyor?", en: "Does the agent really sound human?" }, a: { tr: "Doğal bir Türkçe sesle, akıcı ve kısa cümlelerle konuşur; arayan sözünü kesebilir. Yine de bir yapay zekâdır ve sorulursa bunu açıkça söyler.", en: "It speaks in a natural Turkish voice with short, fluent sentences, and callers can interrupt it. It is still an AI, and says so if asked." } },
      { q: { tr: "Randevuyu nasıl alıyor?", en: "How does it handle appointments?" }, a: { tr: "Arayanın adını, telefonunu ve tercih ettiği gün-saati alır, talebi tekrar edip onaylar. Talep panelinize özetle düşer; teyidi ekibiniz yapar. Takvim entegrasyonu yol haritamızda.", en: "It collects the caller's name, phone and preferred time and reads the request back. The request lands in your cockpit with a summary and your team confirms it. Calendar integration is on our roadmap." } },
      { q: { tr: "Görüşmeleri nereden takip ederim?", en: "Where do I follow up on calls?" }, a: { tr: "Her görüşme panelinize transkript, ses kaydı ve kısa bir özetle düşer. Kontrol panelinde son 7 günün arama sayısını ve sonuç dağılımını görürsünüz.", en: "Every call lands in your cockpit with a transcript, the recording and a short summary. The dashboard shows the last 7 days' call count and outcomes." } },
      { q: { tr: "Hangi dilleri konuşuyor?", en: "Which languages does it speak?" }, a: { tr: "Şu an Türkçe için ayarlı. Diğer diller için ses ve dinleme dili ayrıca yapılandırılabilir.", en: "It's currently set up for Turkish. Other languages can be configured separately (voice and listening language)." } },
      { q: { tr: "Kişisel veriler ve kayıt konusunda ne yapıyor?", en: "What about personal data and recording?" }, a: { tr: "Görüşmenin başında kaydedilebileceğini söyler ve kişisel verileri yalnızca talebi iletmek için ister. Kayıtlar ve transkriptler yalnızca sizin panelinizde görünür.", en: "It says at the start that the call may be recorded and only asks for personal data needed to pass on the request. Recordings and transcripts are visible only in your cockpit." } },
    ],
  },

  nav: [
    { label: { tr: "Kokpit", en: "Cockpit" }, href: "/dashboard", icon: "radio" },
    { label: { tr: "Aramalar", en: "Calls" }, href: "/calls", icon: "phone" },
    { label: { tr: "Asistan", en: "Assistant" }, href: "/agents", icon: "bot" },
    { label: { tr: "Ayarlar", en: "Settings" }, href: "/settings", icon: "settings" },
  ],

  integrations: [
    {
      key: "vapi",
      name: "Vapi (Voice)",
      envVars: ["VAPI_API_KEY", "VAPI_PHONE_NUMBER_ID"],
      required: false,
      docsUrl: "https://docs.vapi.ai/api-reference",
      purpose: "Telephony + realtime voice — answers inbound calls, streams audio and drives the agent. Without it, the cockpit shows a not-connected state.",
    },
    {
      key: "twilio",
      name: "Twilio",
      envVars: ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_PHONE_NUMBER"],
      required: false,
      docsUrl: "https://www.twilio.com/console",
      purpose: "Phone numbers, SMS and call routing/transfer. Not wired up yet.",
    },
    {
      key: "openai",
      name: "LLM (OpenAI / Anthropic)",
      envVars: ["OPENAI_API_KEY"],
      required: false,
      docsUrl: "https://platform.openai.com/api-keys",
      purpose: "The brain — understands the caller, follows the agent prompt and decides actions. Not used by the app yet — the assistant runs on Vapi's own model.",
    },
    {
      key: "calendar",
      name: "Calendar (Cal.com / Google)",
      envVars: ["CALCOM_API_KEY"],
      required: false,
      docsUrl: "https://cal.com/docs/api-reference",
      purpose: "Live availability + booking so the agent can put real appointments on the calendar. Not wired up yet — the assistant takes booking requests only.",
    },
    {
      key: "supabase",
      name: "Supabase",
      envVars: ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"],
      required: false,
      docsUrl: "https://supabase.com/dashboard/project/_/settings/api",
      purpose: "Accounts, agents, call history & transcripts. Without it, auth runs in demo bypass.",
    },
  ],
};

export default appConfig;
