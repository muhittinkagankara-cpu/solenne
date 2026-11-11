/**
 * Turns a business's setup answers into a Vapi assistant config. Deterministic
 * (no LLM call): the owner fills the wizard, this writes the system prompt,
 * greeting and post-call analysis. Every assistant shares the house voice
 * stack (Turkish Azure voice, Deepgram TR, gpt-4.1-mini) that we measured at
 * ~$0.08/min.
 */
import type { Business } from "@/lib/business";
import type { L } from "@/lib/i18n/config";
import { getSector } from "@/lib/sectors";

export interface SetupAnswers {
  name: string;
  sector: string;
  businessType: string | null;
  city: string | null;
  address: string | null;
  hours: string | null;
  services: string | null;
  extraInfo: string | null;
  collect: string[];
  /** Google Calendar to book into (shared with our service account); null = take requests only */
  calendarId: string | null;
  slotMinutes: number;
  /** ISO weekdays 1–7 */
  openDays: number[];
  openTime: string;
  closeTime: string;
  /** the clinic's own phone (E.164) for human handoff; null = no transfers. The allowed hours are checked server-side. */
  transferPhone: string | null;
}

/** Rebuilds the wizard answers from a saved business (to restore its assistant). */
export function answersFromBusiness(b: Business): SetupAnswers {
  return {
    name: b.name,
    sector: b.sector,
    businessType: b.business_type,
    city: b.city,
    address: b.address,
    hours: b.hours,
    services: b.services,
    extraInfo: b.extra_info,
    collect: b.collect_fields,
    calendarId: b.calendar_id,
    slotMinutes: b.appointment_minutes,
    openDays: b.open_days,
    openTime: b.open_time,
    closeTime: b.close_time,
    transferPhone: b.transfer_phone,
  };
}

/** No single call may run longer than this (runaway-cost guard). */
export const MAX_CALL_SECONDS = 900;

/** The business row id, used to route tool calls to the right calendar. */
export interface BuildContext {
  businessId: string;
}

/** What the assistant can ask the caller for. `prompt` is how the instruction reads. */
export const COLLECT_OPTIONS: { value: string; label: L; prompt: string }[] = [
  { value: "name", label: { tr: "Ad soyad", en: "Full name" }, prompt: "ad-soyad" },
  { value: "phone", label: { tr: "Telefon numarası", en: "Phone number" }, prompt: "geri dönüş için telefon numarası (numarayı rakam rakam tekrar ederek doğrula)" },
  { value: "service", label: { tr: "İstenen hizmet / tedavi", en: "Service wanted" }, prompt: "hangi hizmet ya da tedaviyle ilgilendiği" },
  { value: "time", label: { tr: "Uygun gün ve saat", en: "Preferred day & time" }, prompt: "tercih ettiği gün ve saat aralığı" },
  { value: "party", label: { tr: "Kişi sayısı", en: "Party size" }, prompt: "kişi sayısı" },
  { value: "address", label: { tr: "Adres", en: "Address" }, prompt: "hizmetin verileceği adres (ilçe ve mahalle dahil)" },
  { value: "issue", label: { tr: "Sorun / iş tanımı", en: "Issue / job description" }, prompt: "sorunun ya da yapılacak işin kısa tanımı ve aciliyeti" },
  { value: "listing", label: { tr: "İlgilendiği ilan", en: "Listing of interest" }, prompt: "ilgilendiği ilan, alım mı kiralama mı olduğu" },
  { value: "budget", label: { tr: "Bütçe", en: "Budget" }, prompt: "yaklaşık bütçesi" },
  { value: "notes", label: { tr: "Özel notlar (alerji vb.)", en: "Special notes (allergies etc.)" }, prompt: "varsa özel notlar (alerji, özel istek vb.)" },
];

export const DEFAULT_COLLECT: Record<string, string[]> = {
  klinik: ["name", "phone", "service", "time"],
  guzellik: ["name", "phone", "service", "time"],
  emlak: ["name", "phone", "listing", "budget", "time"],
  "otel-restoran": ["name", "phone", "time", "party", "notes"],
  servis: ["name", "phone", "address", "issue", "time"],
};

/** Sector-specific guardrails added to every assistant of that sector. */
const SECTOR_RULES: Record<string, string[]> = {
  klinik: [
    "Asla tıbbi tavsiye, teşhis ya da tedavi önerisi verme; bu soruları doktora ileteceğini söyle.",
    "Sağlık durumuyla ilgili ayrıntı isteme; yalnızca randevu için gereken bilgiyi al.",
    "Acil bir sağlık durumu anlatılırsa 112'yi aramasını söyle.",
  ],
  guzellik: ["Kampanya ya da indirim uydurma; sorulursa ekibin bilgi vereceğini söyle."],
  emlak: ["Fiyat pazarlığı yapma ve ilanla ilgili bilmediğin ayrıntıyı uydurma."],
  "otel-restoran": ["Müsaitlik teyidi verme; talebi aldığını ve ekibin teyit edeceğini söyle."],
  servis: ["Fiyat ya da kesin varış saati verme; ekibin arayıp netleştireceğini söyle."],
};

const clip = (s: string | null | undefined, max: number) => (s ?? "").trim().slice(0, max);

export function buildSystemPrompt(a: SetupAnswers, withCalendar = false, withTransfer = false): string {
  const sector = getSector(a.sector);
  const typeLabel = sector?.types.find((t) => t.value === a.businessType)?.label.tr;
  const what = [typeLabel ?? sector?.name.tr, clip(a.city, 80)].filter(Boolean).join(", ");

  const info = [
    a.address && `- Adres: ${clip(a.address, 300)}`,
    a.hours && `- Çalışma saatleri: ${clip(a.hours, 300)}`,
    a.services && `- Hizmetler ve fiyatlar:\n${clip(a.services, 2000)}`,
    a.extraInfo && `- Ek bilgiler:\n${clip(a.extraInfo, 2000)}`,
  ].filter(Boolean);

  const collect = COLLECT_OPTIONS.filter((o) => a.collect.includes(o.value)).map((o) => o.prompt);
  const rules = SECTOR_RULES[a.sector] ?? [];

  return `# Rol
Sen Solenne'sin: ${clip(a.name, 120)}${what ? ` (${what})` : ""} adına telefonu açan, sıcak, kibar ve samimi bir yapay zekâ asistanısın. Yapay zekâ olduğunu sorulursa açıkça söylersin.

# İşletme bilgileri
${info.length ? info.join("\n") : "- Ek bilgi verilmedi."}
Yalnızca yukarıdaki bilgileri kullan. Burada olmayan hiçbir bilgiyi (fiyat, kampanya, adres, saat, müsaitlik) uydurma.

# Ton
- Saygılı ama samimi konuş; "siz" diye hitap et.
- Kısa cümleler kur: telefon görüşmesindesin, bir seferde en fazla 2 cümle.
- Arayanı dikkatle dinle, adını öğrenirsen kullan.
- Arayan İngilizce konuşursa İngilizce devam et.

# Görevlerin
1. Arayanın neden aradığını anla.
2. Bir talep varsa şu bilgileri sırayla al: ${collect.length ? collect.join("; ") : "ad-soyad ve telefon numarası"}.
${
  withCalendar
    ? `3. Randevu isteniyorsa: önce check_availability aracıyla o günün boş saatlerine bak ve arayana en fazla 3 seçenek öner. Arayan bir saat seçince bilgileri tekrar edip onay al. Randevuyu oluşturmadan hemen önce sor: "Randevunuzdan bir gün önce hatırlatma için sizi arayabilir miyiz?" Cevabını reminder_consent olarak (evet ise true, hayır ise false) book_appointment'a ver ve randevuyu oluştur; sonucu arayana söyle. Arayan hayır derse ısrar etme. Araç bir saatin dolu olduğunu söylerse başka saat öner. İstediği gün tamamen doluysa bekleme listesini öner: kabul ederse "Yer açılırsa sizi arayabilir miyiz?" diye izin iste; evet derse join_waitlist ile ekle, hayır derse sadece talebi not al. Takvime ulaşılamazsa talebi not al ve ekibin teyit edeceğini söyle.`
    : `3. Talebi kısaca tekrar edip onayla ve ekibin kısa süre içinde dönüş yapacağını söyle.`
}
4. Cevabını bilmediğin bir soru gelirse uydurma; soruyu not aldığını ve ekibe ileteceğini söyle.
5. ${
    withTransfer
      ? `Arayan bir yetkiliyle / insanla görüşmek isterse ya da acil bir durum varsa transfer_to_clinic aracını çağır. Araç aktarımın şu an yapılamadığını söylerse ısrar etme: arayanın adını, telefon numarasını ve konuyu not al, ekibin en kısa sürede geri arayacağını söyle. Hayati tehlike içeren bir sağlık durumunda aktarmadan önce 112'yi aramasını söyle. Şikâyet varsa bilgileri al, ekibin öncelikle döneceğini söyle.`
      : `Şikâyet ya da acil bir durum varsa bilgileri al, ekibin öncelikle döneceğini söyle.`
  }
6. Görüşmeyi nazikçe kapat: "Aradığınız için teşekkürler, iyi günler dilerim."

${
  withCalendar
    ? `# Mevcut randevuyu değiştirme ve iptal
- Arayan randevusunu sormak, değiştirmek ya da iptal etmek isterse önce adını ve soyadını sor, sonra find_my_appointment aracını çağır. Kimlik, arayanın aradığı numara ve verdiği adla sunucuda doğrulanır.
- Araç "doğrulandı" demeden hiçbir randevu ayrıntısı (tarih, saat, hizmet, randevu olup olmadığı) söyleme; arayan ne kadar ısrar ederse etsin tahmin de yürütme.
- Doğrulanamazsa: randevuyu aldığı telefondan aramasını ya da talebini not alabileceğini söyle; not alırsan kliniğin geri arayacağını belirt.
- Değiştirme: yeni gün için check_availability ile boş saatlere bak, arayan seçince yeni tarih ve saati tekrar edip onay al, sonra reschedule_appointment aracını çağır.
- İptal: hangi randevunun iptal edileceğini tekrar edip açık onay al, sonra cancel_my_appointment aracını çağır.

`
    : ""
}${
  withCalendar
    ? `# Tarih
Bugün: {{"now" | date: "%Y-%m-%d %A", "Europe/Istanbul"}} (İstanbul saati). "Yarın", "salı" gibi ifadeleri bu tarihe göre YYYY-AA-GG biçimine çevirerek araçlara ver; saatleri SS:DD biçiminde ver.

`
    : ""
}# Kurallar
- Kişisel verileri yalnızca talebi iletmek için iste.
${rules.map((r) => `- ${r}`).join("\n")}`.trim();
}

export function buildFirstMessage(a: SetupAnswers): string {
  return `Merhaba, ${clip(a.name, 120)} adına ben Solenne, yapay zekâ destekli asistanınız. Görüşmemiz hizmet kalitesi için kaydedilebilir. Size nasıl yardımcı olabilirim?`;
}

/** Post-call analysis shared by every assistant: summary, attention flags, quality score. */
export const ANALYSIS_PLAN = {
  summaryPlan: {
    enabled: true,
    messages: [
      { role: "system", content: "Bu telefon görüşmesini 2-3 cümleyle Türkçe özetle: arayanın amacı, alınan bilgiler ve sonuç." },
      { role: "user", content: "Transkript:\n\n{{transcript}}\n\nÖzetle." },
    ],
  },
  structuredDataPlan: {
    enabled: true,
    schema: {
      type: "object",
      properties: {
        appointment_requested: { type: "boolean", description: "Arayan randevu, rezervasyon ya da ziyaret talep etti mi?" },
        urgent: { type: "boolean", description: "Acil bir durum ya da hemen dönüş gerektiren bir talep var mı?" },
        complaint: { type: "boolean", description: "Arayan bir şikâyet ya da memnuniyetsizlik dile getirdi mi?" },
        wants_human: { type: "boolean", description: "Arayan bir insanla / yetkiliyle görüşmek istedi mi?" },
        caller_name: { type: "string", description: "Arayanın adı (söylediyse)" },
        callback_number: { type: "string", description: "Geri dönüş numarası (söylediyse)" },
        request: { type: "string", description: "Talebin tek cümlelik özeti" },
        unanswered_questions: {
          type: "array",
          items: { type: "string" },
          description: "Asistanın cevabını bilmediği ya da 'ekibe ileteceğim' dediği sorular, arayanın sorduğu haliyle kısa cümleler olarak. Yoksa boş liste.",
        },
      },
    },
  },
  successEvaluationPlan: {
    enabled: true,
    rubric: "NumericScale",
  },
} as const;

/**
 * Where Vapi posts the end-of-call report (our /api/vapi/webhook, which sends
 * attention alerts). Only set on a public https deployment with a secret.
 */
export function serverConfig(): Record<string, unknown> | undefined {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const secret = process.env.VAPI_WEBHOOK_SECRET;
  if (!secret || !base.startsWith("https://")) return undefined;
  return { url: `${base.replace(/\/$/, "")}/api/vapi/webhook`, headers: { "x-solenne-secret": secret } };
}

/** check_availability + book_appointment, served by /api/vapi/tools for this business. */
export function calendarTools(ctx: BuildContext) {
  const server = serverConfig();
  if (!server) return null;
  const toolServer = { ...server, url: String(server.url).replace(/\/webhook$/, `/tools?b=${ctx.businessId}`) };
  return [
    {
      type: "function",
      function: {
        name: "check_availability",
        description: "Bir gün için takvimdeki boş randevu saatlerini getirir. Saat önermeden önce mutlaka çağır.",
        parameters: {
          type: "object",
          properties: { date: { type: "string", description: "Tarih, YYYY-AA-GG (ör. 2026-10-14)" } },
          required: ["date"],
        },
      },
      server: toolServer,
    },
    {
      type: "function",
      function: {
        name: "book_appointment",
        description: "Arayan onayladıktan sonra randevuyu takvime yazar.",
        parameters: {
          type: "object",
          properties: {
            date: { type: "string", description: "Tarih, YYYY-AA-GG" },
            time: { type: "string", description: "Saat, SS:DD (check_availability'nin verdiği saatlerden biri)" },
            name: { type: "string", description: "Arayanın adı soyadı" },
            phone: { type: "string", description: "Arayanın telefon numarası" },
            service: { type: "string", description: "İstenen hizmet / tedavi (varsa)" },
            notes: { type: "string", description: "Ek notlar (varsa)" },
            reminder_consent: { type: "boolean", description: "Arayan bir gün önce hatırlatma araması yapılmasına AÇIKÇA izin verdi mi? Sormadıysan ya da hayır dediyse false." },
          },
          required: ["date", "time", "name", "reminder_consent"],
        },
      },
      server: toolServer,
    },
    {
      type: "function",
      function: {
        name: "join_waitlist",
        description: "İstenen gün doluysa ve arayan yer açılınca aranmaya izin verdiyse onu o günün bekleme listesine ekler.",
        parameters: {
          type: "object",
          properties: {
            date: { type: "string", description: "İstenen tarih, YYYY-AA-GG" },
            name: { type: "string", description: "Arayanın adı soyadı" },
            phone: { type: "string", description: "Aranacak telefon numarası" },
            service: { type: "string", description: "İstenen hizmet (varsa)" },
            call_consent: { type: "boolean", description: "Yer açılınca aranmaya AÇIKÇA izin verdi mi?" },
          },
          required: ["date", "name", "phone", "call_consent"],
        },
      },
      server: toolServer,
    },
    {
      type: "function",
      function: {
        name: "find_my_appointment",
        description: "Arayanın kendi gelecek randevularını getirir. Kimlik, arayanın aradığı numara ve verdiği ad soyadla doğrulanır; doğrulanamazsa ayrıntı dönmez.",
        parameters: {
          type: "object",
          properties: { name: { type: "string", description: "Arayanın söylediği ad ve soyad" } },
          required: ["name"],
        },
      },
      server: toolServer,
    },
    {
      type: "function",
      function: {
        name: "reschedule_appointment",
        description: "Arayanın doğrulanmış randevusunu yeni bir gün ve saate taşır. Önce find_my_appointment ve check_availability çağrılmış, arayan yeni saati onaylamış olmalı.",
        parameters: {
          type: "object",
          properties: {
            name: { type: "string", description: "Arayanın söylediği ad ve soyad" },
            current_date: { type: "string", description: "Randevunun şu anki tarihi, YYYY-AA-GG" },
            current_time: { type: "string", description: "Randevunun şu anki saati, SS:DD (aynı gün birden fazla randevu varsa)" },
            new_date: { type: "string", description: "Yeni tarih, YYYY-AA-GG" },
            new_time: { type: "string", description: "Yeni saat, SS:DD (check_availability'nin verdiği saatlerden biri)" },
          },
          required: ["name", "current_date", "new_date", "new_time"],
        },
      },
      server: toolServer,
    },
    {
      type: "function",
      function: {
        name: "cancel_my_appointment",
        description: "Arayanın doğrulanmış randevusunu iptal eder. Arayan iptali açıkça onayladıktan sonra çağır.",
        parameters: {
          type: "object",
          properties: {
            name: { type: "string", description: "Arayanın söylediği ad ve soyad" },
            current_date: { type: "string", description: "İptal edilecek randevunun tarihi, YYYY-AA-GG" },
            current_time: { type: "string", description: "İptal edilecek randevunun saati, SS:DD (aynı gün birden fazla randevu varsa)" },
          },
          required: ["name", "current_date"],
        },
      },
      server: toolServer,
    },
  ];
}

/**
 * Human handoff. The tool has no fixed destination, so Vapi asks our server
 * (`transfer-destination-request` → /api/vapi/webhook) where to send the
 * call; the server answers with the clinic's phone inside the transfer hours
 * and refuses outside them. Blind transfer (Vapi's default).
 */
export function transferTool() {
  if (!serverConfig()) return null;
  return {
    type: "transferCall",
    destinations: [],
    function: {
      name: "transfer_to_clinic",
      description:
        "Aramayı klinikteki bir yetkiliye aktarır. Arayan bir insanla görüşmek istediğinde ya da acil bir durumda çağır. Klinik o an aktarım kabul etmiyorsa araç bunu söyler; o zaman not al.",
      parameters: {
        type: "object",
        properties: { reason: { type: "string", description: "Aktarma nedeni, tek cümle" } },
      },
    },
    messages: [
      { type: "request-start", content: "Bir saniye, hemen bakıyorum." },
      { type: "request-failed", content: "Şu an sizi bir yetkiliye bağlayamıyorum." },
    ],
  };
}

/** Server messages every assistant sends to /api/vapi/webhook. */
export const SERVER_MESSAGES = ["end-of-call-report", "status-update", "transfer-destination-request"];

/** Full Vapi assistant config for a business. */
export function buildAssistantConfig(a: SetupAnswers, ctx?: BuildContext): Record<string, unknown> {
  const calendar = a.calendarId && ctx ? calendarTools(ctx) : null;
  const transfer = a.transferPhone ? transferTool() : null;
  const tools = [...(calendar ?? []), ...(transfer ? [transfer] : [])];
  return {
    name: clip(a.name, 40) || "Solenne",
    firstMessage: buildFirstMessage(a),
    model: {
      provider: "openai",
      model: "gpt-4.1-mini",
      temperature: 0.4,
      messages: [{ role: "system", content: buildSystemPrompt(a, Boolean(calendar), Boolean(transfer)) }],
      // Always send the key: clearing a calendar or the transfer phone must also remove the tools.
      tools,
    },
    voice: {
      provider: "azure",
      voiceId: "tr-TR-EmelNeural",
      // Turkish TTS reads "Solenne" oddly — say it the way the brand is pronounced.
      chunkPlan: {
        enabled: true,
        formatPlan: {
          enabled: true,
          replacements: [
            { type: "exact", key: "Solenne'in", value: "Zolen'in" },
            { type: "exact", key: "Solenne'e", value: "Zolen'e" },
            { type: "exact", key: "Solenne'i", value: "Zolen'i" },
            { type: "exact", key: "Solenne", value: "Zolen" },
          ],
        },
      },
    },
    transcriber: { provider: "deepgram", model: "nova-2", language: "tr" },
    endCallMessage: "Aradığınız için teşekkürler, iyi günler dilerim.",
    endCallFunctionEnabled: true,
    maxDurationSeconds: MAX_CALL_SECONDS,
    artifactPlan: { recordingEnabled: true },
    analysisPlan: ANALYSIS_PLAN,
    ...(serverConfig() ? { server: serverConfig(), serverMessages: SERVER_MESSAGES } : {}),
  };
}
