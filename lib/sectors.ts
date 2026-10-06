/**
 * Sector landing pages (/pilot/[slug]). One product, sector-specific pitch.
 * Every claim must match what Solenne does today; market figures only where
 * a source is cited (`stats.source`). Add a sector by adding an entry here.
 */
import type { L } from "@/lib/i18n/config";

export interface Sector {
  slug: string;
  icon: string;
  name: L;
  /** Short line for the sector picker card. */
  teaser: L;
  hero: { title: L; accent: L; subtitle: L };
  /** What Solenne handles for this sector today — 4 items. */
  today: { icon: string; title: L; body: L }[];
  /** Label for the business-name field. */
  businessLabel: L;
  /** Sector-specific business types for the form's select. */
  types: { value: string; label: L }[];
  /** Optional sourced market figures. */
  stats?: { items: { value: string; label: L }[]; source: L };
}

const ALWAYS_TRANSCRIPT = {
  icon: "file-text",
  title: { tr: "Her görüşme panelinizde", en: "Every call in your cockpit" },
  body: { tr: "Transkript, ses kaydı ve kısa bir özet — kaldığınız yerden devam edersiniz.", en: "Transcript, recording and a short summary — pick up right where it left off." },
};

export const SECTORS: Sector[] = [
  {
    slug: "klinik",
    icon: "stethoscope",
    name: { tr: "Klinikler", en: "Clinics" },
    teaser: { tr: "Saç ekimi, diş, estetik ve sağlık turizmi", en: "Hair, dental, aesthetic and health tourism" },
    hero: {
      title: { tr: "Gece 3'te arayan hasta da", en: "The patient calling at 3 AM" },
      accent: { tr: "karşılansın.", en: "deserves an answer too." },
      subtitle: {
        tr: "Hastalarınız farklı saat dilimlerinden arıyor. Solenne, koordinatörünüz yokken telefonu sıcak bir sesle açar, talebi eksiksiz alır ve sabah her şeyi panelinizde hazır bulursunuz.",
        en: "Your patients call from different time zones. When your coordinator is away, Solenne answers warmly, captures the request in full, and everything is waiting in your cockpit in the morning.",
      },
    },
    today: [
      { icon: "phone-incoming", title: { tr: "7/24 telefonu açar", en: "Answers 24/7" }, body: { tr: "Gece, hafta sonu, ameliyattayken — her arama ilk çalışta karşılanır.", en: "Nights, weekends, mid-surgery — every call is picked up on the first ring." } },
      { icon: "calendar-check", title: { tr: "Randevu talebi alır", en: "Takes consultation requests" }, body: { tr: "Ad, telefon, ilgilendiği tedavi ve uygun zamanı alır; talebi tekrar edip onaylar.", en: "Collects name, phone, treatment of interest and a good time, then reads it back." } },
      ALWAYS_TRANSCRIPT,
      { icon: "shield-check", title: { tr: "Tıbbi tavsiye vermez", en: "Never gives medical advice" }, body: { tr: "Bilgi toplar ve ekibinize iletir; teşhis ya da fiyat uydurmaz.", en: "It gathers details and hands them to your team — no diagnoses, no invented prices." } },
    ],
    businessLabel: { tr: "Klinik adı", en: "Clinic name" },
    types: [
      { value: "hair", label: { tr: "Saç ekimi", en: "Hair transplant" } },
      { value: "dental", label: { tr: "Diş", en: "Dental" } },
      { value: "aesthetic", label: { tr: "Estetik cerrahi", en: "Aesthetic surgery" } },
      { value: "eye", label: { tr: "Göz", en: "Eye" } },
      { value: "other", label: { tr: "Diğer", en: "Other" } },
    ],
    stats: {
      items: [
        { value: "1,4M", label: { tr: "yabancı hasta · 2025", en: "international patients · 2025" } },
        { value: "$3,02B", label: { tr: "sağlık turizmi geliri · 2025", en: "health-tourism revenue · 2025" } },
        { value: "~$2.160", label: { tr: "hasta başına ortalama", en: "average per patient" } },
      ],
      source: { tr: "Kaynak: USHAŞ 2025 verileri. Hasta başına ortalama, gelirin hasta sayısına bölünmesiyle hesaplanmıştır.", en: "Source: USHAŞ 2025 data. Per-patient average = revenue ÷ patient count." },
    },
  },
  {
    slug: "guzellik",
    icon: "sparkles",
    name: { tr: "Güzellik & bakım", en: "Beauty & wellness" },
    teaser: { tr: "Kuaför, güzellik merkezi, spa, berber", en: "Salons, beauty centres, spas, barbers" },
    hero: {
      title: { tr: "Elleriniz doluyken", en: "When your hands are busy," },
      accent: { tr: "telefon cevapsız kalmasın.", en: "the phone still gets answered." },
      subtitle: {
        tr: "Müşterinin saçı yarıdayken telefona koşmak zorunda değilsiniz. Solenne aramayı nazikçe karşılar, randevu talebini ve hizmeti not alır; siz işinize odaklanırsınız.",
        en: "No more running to the phone mid-appointment. Solenne greets the caller politely, notes the booking request and the service, and you stay focused on your client.",
      },
    },
    today: [
      { icon: "phone-incoming", title: { tr: "Her aramayı karşılar", en: "Answers every call" }, body: { tr: "Yoğun saatlerde, mesai dışında ve tatil günlerinde bile.", en: "During rush hours, after closing and on days off." } },
      { icon: "calendar-check", title: { tr: "Randevu talebi alır", en: "Takes booking requests" }, body: { tr: "Ad, telefon, istenen hizmet ve uygun gün-saati alır, tekrar edip onaylar.", en: "Collects name, phone, the service wanted and a good time, then reads it back." } },
      ALWAYS_TRANSCRIPT,
      { icon: "message-square", title: { tr: "Soruları not alır", en: "Notes questions" }, body: { tr: "Bilmediği fiyat ya da kampanyayı uydurmaz; soruyu size iletir.", en: "Never invents prices or offers — it passes the question to you." } },
    ],
    businessLabel: { tr: "İşletme adı", en: "Business name" },
    types: [
      { value: "salon", label: { tr: "Kuaför / berber", en: "Hair salon / barber" } },
      { value: "beauty", label: { tr: "Güzellik merkezi", en: "Beauty centre" } },
      { value: "spa", label: { tr: "Spa / masaj", en: "Spa / massage" } },
      { value: "nails", label: { tr: "Tırnak / kirpik", en: "Nails / lashes" } },
      { value: "other", label: { tr: "Diğer", en: "Other" } },
    ],
  },
  {
    slug: "emlak",
    icon: "home",
    name: { tr: "Emlak", en: "Real estate" },
    teaser: { tr: "Emlak ofisleri ve proje satış ekipleri", en: "Agencies and project sales teams" },
    hero: {
      title: { tr: "Sahadayken gelen her", en: "Every buyer who calls" },
      accent: { tr: "alıcı araması kayıt altında.", en: "while you're out — captured." },
      subtitle: {
        tr: "Gösterimdeyken ya da yoldayken çalan telefon kaybolan bir müşteri demek olabilir. Solenne arayanın adını, numarasını, hangi ilanla ilgilendiğini ve görüntüleme talebini alır.",
        en: "A missed call during a viewing can be a lost client. Solenne takes the caller's name, number, the listing they're asking about and their viewing request.",
      },
    },
    today: [
      { icon: "phone-incoming", title: { tr: "Her aramayı karşılar", en: "Answers every call" }, body: { tr: "Gösterimdeyken, akşam ve hafta sonu — ilan telefonu hep açık.", en: "During viewings, evenings and weekends — your listing line is always on." } },
      { icon: "home", title: { tr: "İlan ve talep bilgisi alır", en: "Captures listing interest" }, body: { tr: "Hangi ilan, alım mı kiralama mı, bütçe ve uygun görüntüleme zamanı.", en: "Which listing, buy or rent, budget and a good time for a viewing." } },
      ALWAYS_TRANSCRIPT,
      { icon: "shield-check", title: { tr: "Bilgi uydurmaz", en: "Never makes things up" }, body: { tr: "Fiyat pazarlığı yapmaz, bilmediği detayı size iletir.", en: "No price negotiation — anything it doesn't know goes to you." } },
    ],
    businessLabel: { tr: "Ofis / firma adı", en: "Agency name" },
    types: [
      { value: "agency", label: { tr: "Emlak ofisi", en: "Real-estate agency" } },
      { value: "developer", label: { tr: "Proje / inşaat satış", en: "Developer / project sales" } },
      { value: "rental", label: { tr: "Kiralama yönetimi", en: "Rental management" } },
      { value: "other", label: { tr: "Diğer", en: "Other" } },
    ],
  },
  {
    slug: "otel-restoran",
    icon: "utensils",
    name: { tr: "Otel & restoran", en: "Hotels & restaurants" },
    teaser: { tr: "Rezervasyon hattı olan işletmeler", en: "Businesses with a reservations line" },
    hero: {
      title: { tr: "Servis en yoğunken", en: "At the busiest hour," },
      accent: { tr: "rezervasyon kaçmasın.", en: "no reservation slips away." },
      subtitle: {
        tr: "Akşam servisinde ya da resepsiyon kalabalıkken telefonu kimse açamıyor. Solenne rezervasyon talebini, kişi sayısını, tarihi ve özel notları alır.",
        en: "During dinner service or a busy front desk, nobody can get to the phone. Solenne takes the reservation request, party size, date and any special notes.",
      },
    },
    today: [
      { icon: "phone-incoming", title: { tr: "Her aramayı karşılar", en: "Answers every call" }, body: { tr: "Yoğun serviste, gece ve kapalı olduğunuz günlerde.", en: "During service, overnight and on closed days." } },
      { icon: "calendar-check", title: { tr: "Rezervasyon talebi alır", en: "Takes reservation requests" }, body: { tr: "Ad, telefon, tarih, saat, kişi sayısı ve alerji gibi notlar.", en: "Name, phone, date, time, party size and notes such as allergies." } },
      ALWAYS_TRANSCRIPT,
      { icon: "message-square", title: { tr: "Soruları not alır", en: "Notes questions" }, body: { tr: "Menü, oda ya da fiyat sorularını uydurmadan ekibinize iletir.", en: "Menu, room or price questions go to your team — nothing invented." } },
    ],
    businessLabel: { tr: "İşletme adı", en: "Business name" },
    types: [
      { value: "restaurant", label: { tr: "Restoran / kafe", en: "Restaurant / café" } },
      { value: "hotel", label: { tr: "Otel / butik otel", en: "Hotel / boutique hotel" } },
      { value: "events", label: { tr: "Davet / organizasyon", en: "Events / venue" } },
      { value: "other", label: { tr: "Diğer", en: "Other" } },
    ],
  },
  {
    slug: "servis",
    icon: "wrench",
    name: { tr: "Servis & hizmet", en: "Services & trades" },
    teaser: { tr: "Teknik servis, tamir, temizlik, nakliye, oto servis", en: "Repairs, cleaning, moving, auto service" },
    hero: {
      title: { tr: "Siz iştesiniz,", en: "You're on a job," },
      accent: { tr: "yeni iş telefonda kaybolmasın.", en: "the next one isn't lost on the phone." },
      subtitle: {
        tr: "Sahada çalışırken telefona bakamıyorsunuz ve arayan bir sonraki firmayı arıyor. Solenne arıza ya da iş talebini, adresi ve uygun zamanı alır.",
        en: "On site you can't answer, and the caller just tries the next company. Solenne takes the job request, the address and a good time.",
      },
    },
    today: [
      { icon: "phone-incoming", title: { tr: "Her aramayı karşılar", en: "Answers every call" }, body: { tr: "Sahadayken, akşam ve hafta sonu — hiçbir iş talebi kaçmaz.", en: "On site, evenings and weekends — no job request slips through." } },
      { icon: "clipboard-list", title: { tr: "İş talebini alır", en: "Captures the job" }, body: { tr: "Ne lazım, adres, aciliyet ve uygun zaman — tekrar edip onaylar.", en: "What's needed, address, urgency and a good time — then reads it back." } },
      ALWAYS_TRANSCRIPT,
      { icon: "shield-check", title: { tr: "Fiyat uydurmaz", en: "Never quotes made-up prices" }, body: { tr: "Fiyat sorulursa ekibin döneceğini söyler.", en: "If asked for a price, it says your team will get back to them." } },
    ],
    businessLabel: { tr: "Firma adı", en: "Company name" },
    types: [
      { value: "repair", label: { tr: "Teknik servis / tamir", en: "Repairs / technical service" } },
      { value: "cleaning", label: { tr: "Temizlik", en: "Cleaning" } },
      { value: "moving", label: { tr: "Nakliye", en: "Moving" } },
      { value: "auto", label: { tr: "Oto servis", en: "Auto service" } },
      { value: "other", label: { tr: "Diğer", en: "Other" } },
    ],
  },
];

export const SECTOR_SLUGS = SECTORS.map((s) => s.slug);

export function getSector(slug: string): Sector | undefined {
  return SECTORS.find((s) => s.slug === slug);
}

/** Business-type label across all sectors (for the admin inbox). */
export function typeLabel(sector: string, value: string): L | undefined {
  return getSector(sector)?.types.find((t) => t.value === value)?.label;
}
