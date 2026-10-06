/**
 * Turns a business's setup answers into a Vapi assistant config. Deterministic
 * (no LLM call): the owner fills the wizard, this writes the system prompt,
 * greeting and post-call analysis. Every assistant shares the house voice
 * stack (Turkish Azure voice, Deepgram TR, gpt-4.1-mini) that we measured at
 * ~$0.08/min.
 */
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

export function buildSystemPrompt(a: SetupAnswers): string {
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
3. Talebi kısaca tekrar edip onayla ve ekibin kısa süre içinde dönüş yapacağını söyle.
4. Cevabını bilmediğin bir soru gelirse uydurma; soruyu not aldığını ve ekibe ileteceğini söyle.
5. Şikâyet ya da acil bir durum varsa bilgileri al, ekibin öncelikle döneceğini söyle.
6. Görüşmeyi nazikçe kapat: "Aradığınız için teşekkürler, iyi günler dilerim."

# Kurallar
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

/** Full Vapi assistant config for a business. */
export function buildAssistantConfig(a: SetupAnswers): Record<string, unknown> {
  return {
    name: clip(a.name, 40) || "Solenne",
    firstMessage: buildFirstMessage(a),
    model: {
      provider: "openai",
      model: "gpt-4.1-mini",
      temperature: 0.4,
      messages: [{ role: "system", content: buildSystemPrompt(a) }],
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
    artifactPlan: { recordingEnabled: true },
    analysisPlan: ANALYSIS_PLAN,
    ...(serverConfig() ? { server: serverConfig(), serverMessages: ["end-of-call-report"] } : {}),
  };
}
