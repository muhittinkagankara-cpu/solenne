"use client";

import { useActionState, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { useLang } from "@/components/i18n/language-provider";
import { COLLECT_OPTIONS, DEFAULT_COLLECT } from "@/lib/assistant-template";
import { SECTORS, getSector } from "@/lib/sectors";
import { cn } from "@/lib/utils";
import { saveSetup, type SetupState } from "./actions";

type LL = { tr: string; en: string };

export interface SetupDefaults {
  name: string;
  sector: string;
  type: string;
  city: string;
  address: string;
  hours: string;
  services: string;
  extra: string;
  collect: string[];
  calendarId: string;
  slotMinutes: number;
  openDays: number[];
  openTime: string;
  closeTime: string;
  transferPhone: string;
  transferDays: number[];
  transferFrom: string;
  transferTo: string;
  lineNumber: string;
  sipServer: string;
  sipUsername: string;
  lineConnected: boolean;
}

/** What the owner gives their carrier once the line is connected. */
export interface LineInfo {
  uri: string;
  ips: string[];
}

/** Standard GSM call-forwarding codes (Turkcell, Vodafone, Türk Telekom mobile). */
const FORWARD_CODES: { code: string; label: LL }[] = [
  { code: "**61*{n}#", label: { tr: "Cevap vermezsem yönlendir", en: "Forward when I don't answer" } },
  { code: "**67*{n}#", label: { tr: "Meşgulsem yönlendir", en: "Forward when busy" } },
  { code: "**62*{n}#", label: { tr: "Ulaşılamazsam yönlendir", en: "Forward when unreachable" } },
  { code: "##004#", label: { tr: "Tüm koşullu yönlendirmeleri kapat", en: "Turn off conditional forwarding" } },
];

const WEEKDAYS: { value: number; label: LL }[] = [
  { value: 1, label: { tr: "Pzt", en: "Mon" } },
  { value: 2, label: { tr: "Sal", en: "Tue" } },
  { value: 3, label: { tr: "Çar", en: "Wed" } },
  { value: 4, label: { tr: "Per", en: "Thu" } },
  { value: 5, label: { tr: "Cum", en: "Fri" } },
  { value: 6, label: { tr: "Cmt", en: "Sat" } },
  { value: 7, label: { tr: "Paz", en: "Sun" } },
];

const inputCls =
  "h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Plain-language business details → the business's own phone assistant. */
export function SetupForm({
  defaults,
  calendarEmail,
  line,
  saved,
}: {
  defaults: SetupDefaults | null;
  calendarEmail: string | null;
  line: LineInfo | null;
  saved: boolean;
}) {
  const { lang } = useLang();
  const t = (v: LL) => v[lang];
  const editing = Boolean(defaults);
  const [sectorSlug, setSectorSlug] = useState(defaults?.sector ?? "");
  const [name, setName] = useState(defaults?.name ?? "");
  const [collect, setCollect] = useState<string[]>(defaults?.collect ?? []);
  const [openDays, setOpenDays] = useState<number[]>(defaults?.openDays ?? [1, 2, 3, 4, 5, 6]);
  const [transferDays, setTransferDays] = useState<number[]>(defaults?.transferDays?.length ? defaults.transferDays : [1, 2, 3, 4, 5]);
  const [copied, setCopied] = useState(false);
  const [state, action, pending] = useActionState<SetupState, FormData>(saveSetup, { status: "idle" });
  const sector = getSector(sectorSlug);

  function pickSector(slug: string) {
    setSectorSlug(slug);
    // Fresh setups get the sector's sensible defaults; edits keep the owner's choice.
    if (!editing) setCollect(DEFAULT_COLLECT[slug] ?? ["name", "phone"]);
  }

  const errorText =
    state.error === "invalid"
      ? t({ tr: "İşletme adı ve sektör gerekli.", en: "Business name and sector are required." })
      : state.error === "hours"
        ? t({ tr: "Açılış saati kapanıştan önce olmalı.", en: "Opening time must be before closing time." })
        : state.error === "transfer"
          ? t({ tr: "Aktarma için geçerli bir Türkiye numarası (sabit hat, cep ya da 0850), en az bir gün ve başlangıcı bitişten önce olan bir saat aralığı gerekli.", en: "Transfers need a valid Turkish number (landline, mobile or 0850), at least one day and a time range that starts before it ends." })
        : state.error === "line-incomplete"
          ? t({ tr: "Telefon hattı için numara, SIP sunucusu ve kullanıcı adının hepsi gerekli (ya da hepsini boş bırakın).", en: "For the phone line, number, SIP server and username are all required (or leave all empty)." })
          : state.error === "line-number"
            ? t({ tr: "Telefon numarası geçerli bir Türkiye numarası olmalı (ör. 0212 123 45 67).", en: "The phone number must be a valid Turkish number (e.g. 0212 123 45 67)." })
            : state.error === "line-server"
              ? t({ tr: "SIP sunucu adresine ulaşılamadı. Operatörünüzün verdiği adresi kontrol edin.", en: "Couldn't resolve the SIP server. Check the address your carrier gave you." })
              : state.error === "line-password"
                ? t({ tr: "İlk bağlantı için SIP şifresi gerekli.", en: "The SIP password is required the first time." })
                : state.error === "line-vapi"
                  ? t({ tr: "Hat bağlanamadı. Bilgileri kontrol edip tekrar deneyin.", en: "Couldn't connect the line. Check the details and try again." })
        : state.error === "calendar"
          ? t({ tr: "Takvime erişilemedi. Takvimi aşağıdaki adresle 'Etkinliklerde değişiklik yapma' izniyle paylaştığınızdan ve takvim kimliğini doğru yazdığınızdan emin olun.", en: "Couldn't access the calendar. Make sure it's shared with the address below with 'Make changes to events' and the calendar ID is right." })
      : state.error === "vapi"
        ? t({ tr: "Asistan oluşturulamadı. Lütfen biraz sonra tekrar deneyin.", en: "Couldn't create the assistant. Please try again shortly." })
        : state.error === "db" || state.error === "auth"
          ? t({ tr: "Kaydedilemedi. Lütfen tekrar giriş yapıp deneyin.", en: "Couldn't save. Please sign in again and retry." })
          : null;

  return (
    <div className="mx-auto w-full max-w-[860px] space-y-4 p-3 sm:p-4">
      <div>
        <h1 className="font-display text-[20px] font-bold tracking-tight">
          {editing ? t({ tr: "Asistanı düzenle", en: "Edit your assistant" }) : t({ tr: "Asistanınızı kurun", en: "Set up your assistant" })}
        </h1>
        <p className="text-[13px] text-muted-foreground">
          {t({
            tr: "İşletmenizi düz cümlelerle anlatın; Solenne bu bilgilerle telefonu açar. Bilmediği hiçbir şeyi uydurmaz.",
            en: "Describe your business in plain words — Solenne answers the phone with exactly this. It never makes up what isn't here.",
          })}
        </p>
      </div>

      <form action={action} className="space-y-4">
        {/* 1 · sector */}
        <Section n={1} title={t({ tr: "Sektörünüz", en: "Your sector" })}>
          <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {SECTORS.map((s) => (
              <label
                key={s.slug}
                className={cn(
                  "flex cursor-pointer flex-col gap-1.5 rounded-lg border p-3 text-[13px] transition-colors",
                  sectorSlug === s.slug ? "border-violet/60 bg-violet-soft" : "border-border bg-card hover:border-violet/30",
                )}
              >
                <input type="radio" name="sector" value={s.slug} checked={sectorSlug === s.slug} onChange={() => pickSector(s.slug)} className="sr-only" required />
                <Icon name={s.icon} className="h-4 w-4 text-violet" />
                <span className="font-semibold">{t(s.name)}</span>
              </label>
            ))}
          </div>
        </Section>

        {/* 2 · business */}
        <Section n={2} title={t({ tr: "İşletme bilgileri", en: "Business details" })}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t({ tr: "İşletme adı", en: "Business name" })} required>
              <input name="name" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder={t({ tr: "ör. Işıltı Güzellik Salonu", en: "e.g. Glow Beauty Studio" })} />
            </Field>
            <Field label={t({ tr: "İşletme türü", en: "Business type" })}>
              <select key={sectorSlug} name="type" defaultValue={defaults?.sector === sectorSlug ? defaults.type : ""} disabled={!sector} className={inputCls}>
                <option value="">{t({ tr: "Seçin", en: "Choose" })}</option>
                {sector?.types.map((ty) => (
                  <option key={ty.value} value={ty.value}>{t(ty.label)}</option>
                ))}
              </select>
            </Field>
            <Field label={t({ tr: "Şehir", en: "City" })}>
              <input name="city" maxLength={80} defaultValue={defaults?.city} className={inputCls} placeholder={t({ tr: "ör. İstanbul", en: "e.g. Istanbul" })} />
            </Field>
            <Field label={t({ tr: "Adres", en: "Address" })}>
              <input name="address" maxLength={300} defaultValue={defaults?.address} className={inputCls} placeholder={t({ tr: "ör. Moda Cad. No:12, Kadıköy", en: "e.g. 12 Moda St, Kadıköy" })} />
            </Field>
          </div>
          <Field label={t({ tr: "Çalışma saatleri", en: "Opening hours" })}>
            <input name="hours" maxLength={300} defaultValue={defaults?.hours} className={inputCls} placeholder={t({ tr: "ör. Pzt–Cmt 09:00–19:00, Pazar kapalı", en: "e.g. Mon–Sat 9am–7pm, closed Sunday" })} />
          </Field>
          <Field label={t({ tr: "Hizmetler ve fiyatlar", en: "Services & prices" })} hint={t({ tr: "Asistan sadece burada yazan fiyatları söyler. Boş bırakırsanız fiyat sorularını size iletir.", en: "The assistant only quotes prices written here. Leave empty and it passes price questions to you." })}>
            <textarea name="services" rows={4} maxLength={2000} defaultValue={defaults?.services} className={cn(inputCls, "h-auto py-2")} placeholder={t({ tr: "ör.\nSaç kesimi: 500 TL\nFön: 300 TL\nBoya: 1.500 TL'den başlayan fiyatlarla", en: "e.g.\nHaircut: 500 TL\nBlow-dry: 300 TL" })} />
          </Field>
          <Field label={t({ tr: "Bilmesi gereken diğer şeyler", en: "Anything else it should know" })}>
            <textarea name="extra" rows={3} maxLength={2000} defaultValue={defaults?.extra} className={cn(inputCls, "h-auto py-2")} placeholder={t({ tr: "ör. Otopark yok, karşıdaki açık otoparkı öneriyoruz. Kredi kartı geçerli.", en: "e.g. No parking — we suggest the lot opposite. Cards accepted." })} />
          </Field>
        </Section>

        {/* 3 · what to collect */}
        <Section n={3} title={t({ tr: "Arayandan hangi bilgileri alsın?", en: "What should it ask callers for?" })}>
          <div className="flex flex-wrap gap-2">
            {COLLECT_OPTIONS.map((o) => {
              const on = collect.includes(o.value);
              return (
                <label key={o.value} className={cn("inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[12.5px] transition-colors", on ? "border-violet/60 bg-violet-soft text-violet" : "border-border bg-card")}>
                  <input
                    type="checkbox"
                    name="collect"
                    value={o.value}
                    checked={on}
                    onChange={() => setCollect((c) => (on ? c.filter((x) => x !== o.value) : [...c, o.value]))}
                    className="sr-only"
                  />
                  {on && <Icon name="check" className="h-3 w-3" />}
                  {t(o.label)}
                </label>
              );
            })}
          </div>
        </Section>

        {/* 4 · hours + calendar */}
        <Section n={4} title={t({ tr: "Çalışma düzeni ve takvim", en: "Hours & calendar" })}>
          <div className="space-y-1.5">
            <span className="text-[13px] font-medium">{t({ tr: "Açık günler", en: "Open days" })}</span>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map((d) => {
                const on = openDays.includes(d.value);
                return (
                  <label key={d.value} className={cn("inline-flex w-12 cursor-pointer justify-center rounded-md border py-1.5 text-[12.5px] transition-colors", on ? "border-violet/60 bg-violet-soft text-violet" : "border-border bg-card text-muted-foreground")}>
                    <input
                      type="checkbox"
                      name="openDays"
                      value={d.value}
                      checked={on}
                      onChange={() => setOpenDays((x) => (on ? x.filter((v) => v !== d.value) : [...x, d.value].sort()))}
                      className="sr-only"
                    />
                    {t(d.label)}
                  </label>
                );
              })}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t({ tr: "Açılış", en: "Opens" })}>
              <input type="time" name="openTime" defaultValue={defaults?.openTime ?? "09:00"} className={inputCls} />
            </Field>
            <Field label={t({ tr: "Kapanış", en: "Closes" })}>
              <input type="time" name="closeTime" defaultValue={defaults?.closeTime ?? "18:00"} className={inputCls} />
            </Field>
            <Field label={t({ tr: "Randevu süresi", en: "Appointment length" })}>
              <select name="slotMinutes" defaultValue={String(defaults?.slotMinutes ?? 30)} className={inputCls}>
                {[15, 20, 30, 45, 60, 90, 120].map((m) => (
                  <option key={m} value={m}>{m} {t({ tr: "dk", en: "min" })}</option>
                ))}
              </select>
            </Field>
          </div>

          <div className="rounded-lg border border-border bg-background/60 p-3">
            <p className="flex items-center gap-1.5 text-[13px] font-semibold">
              <Icon name="calendar-check" className="h-4 w-4 text-violet" />
              {t({ tr: "Google Takvim bağla (isteğe bağlı)", en: "Connect Google Calendar (optional)" })}
            </p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              {t({
                tr: "Bağlarsanız asistan boş saatleri kontrol edip randevuyu doğrudan takviminize yazar. Bağlamazsanız sadece talebi not alır.",
                en: "Connected, the assistant checks free slots and books straight into your calendar. Otherwise it only takes requests.",
              })}
            </p>
            {calendarEmail ? (
              <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[12.5px] leading-snug">
                <li>{t({ tr: "Google Takvim'i bilgisayardan açın, sol taraftaki takviminizin yanındaki ⋮ → Ayarlar ve paylaşım.", en: "Open Google Calendar on a computer, ⋮ next to your calendar → Settings and sharing." })}</li>
                <li>
                  {t({ tr: "“Belirli kişilerle paylaş” → Kişi ekle → şu adresi yapıştırın:", en: "“Share with specific people” → Add people → paste this address:" })}
                  <span className="mt-1 flex items-center gap-2">
                    <code className="truncate rounded bg-muted px-2 py-1 font-mono text-[11.5px]">{calendarEmail}</code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(calendarEmail).then(() => setCopied(true), () => {});
                      }}
                      className="shrink-0 rounded-md border border-border px-2 py-1 text-[11.5px] transition-colors hover:bg-muted"
                    >
                      {copied ? t({ tr: "Kopyalandı", en: "Copied" }) : t({ tr: "Kopyala", en: "Copy" })}
                    </button>
                  </span>
                </li>
                <li>{t({ tr: "İzin olarak “Etkinliklerde değişiklik yapma”yı seçip Gönder'e basın.", en: "Choose “Make changes to events” and press Send." })}</li>
                <li>{t({ tr: "Aynı sayfada “Takvimi entegre et” bölümündeki Takvim kimliğini aşağıya yazın (kişisel takvimde genelde Gmail adresinizdir).", en: "Copy the Calendar ID from “Integrate calendar” on the same page (usually your Gmail address for your main calendar)." })}</li>
              </ol>
            ) : (
              <p className="mt-2 text-[12px] text-destructive">{t({ tr: "Takvim bağlantısı sunucuda yapılandırılmamış.", en: "Calendar connection isn't configured on the server." })}</p>
            )}
            <div className="mt-3">
              <Field label={t({ tr: "Takvim kimliği", en: "Calendar ID" })} hint={t({ tr: "Boş bırakırsanız takvim bağlanmaz.", en: "Leave empty to skip the calendar." })}>
                <input name="calendarId" type="email" defaultValue={defaults?.calendarId} disabled={!calendarEmail} className={inputCls} placeholder="ornek@gmail.com" />
              </Field>
            </div>
          </div>
        </Section>

        {/* 5 · human handoff */}
        <Section n={5} title={t({ tr: "Yetkiliye aktarma (isteğe bağlı)", en: "Transfer to a person (optional)" })}>
          <p className="text-[12.5px] text-muted-foreground">
            {t({
              tr: "Arayan bir yetkiliyle görüşmek isterse ya da acil bir durum varsa, asistan aramayı aşağıdaki saatlerde bu numaraya aktarır. Bu saatlerin dışında aktarmaz: not alır ve size e-posta ile haber verir. Numarayı boş bırakırsanız hiç aktarma yapılmaz.",
              en: "When a caller asks for a person or it's urgent, the assistant transfers the call to this number during the hours below. Outside them it doesn't transfer: it takes a note and emails you. Leave the number empty for no transfers.",
            })}
          </p>
          <Field label={t({ tr: "Klinik telefonu", en: "Clinic phone" })} hint={t({ tr: "Aktarılan aramayı açacak kişinin numarası. Asistanın bağlı olduğu hattan farklı olmalı.", en: "The number of the person who will pick up. It must differ from the line the assistant answers." })}>
            <input name="transferPhone" type="tel" defaultValue={defaults?.transferPhone} className={inputCls} placeholder="0532 123 45 67" />
          </Field>
          <div className="space-y-1.5">
            <span className="text-[13px] font-medium">{t({ tr: "Aktarma günleri", en: "Transfer days" })}</span>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map((d) => {
                const on = transferDays.includes(d.value);
                return (
                  <label key={d.value} className={cn("inline-flex w-12 cursor-pointer justify-center rounded-md border py-1.5 text-[12.5px] transition-colors", on ? "border-violet/60 bg-violet-soft text-violet" : "border-border bg-card text-muted-foreground")}>
                    <input
                      type="checkbox"
                      name="transferDays"
                      value={d.value}
                      checked={on}
                      onChange={() => setTransferDays((x) => (on ? x.filter((v) => v !== d.value) : [...x, d.value].sort()))}
                      className="sr-only"
                    />
                    {t(d.label)}
                  </label>
                );
              })}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t({ tr: "Aktarma başlangıcı", en: "Transfers from" })}>
              <input type="time" name="transferFrom" defaultValue={defaults?.transferFrom ?? "09:00"} className={inputCls} />
            </Field>
            <Field label={t({ tr: "Aktarma bitişi", en: "Transfers until" })}>
              <input type="time" name="transferTo" defaultValue={defaults?.transferTo ?? "18:00"} className={inputCls} />
            </Field>
          </div>
        </Section>

        {/* 6 · own phone line */}
        <section id="hat" className="scroll-mt-20">
          <Section n={6} title={t({ tr: "Telefon hattınızı bağlayın (isteğe bağlı)", en: "Connect your phone line (optional)" })}>
            <p className="text-[12.5px] text-muted-foreground">
              {t({
                tr: "Solenne sizin adınıza alınmış bir hat üzerinden çalışır. Netgsm, Verimor gibi bir operatörden aldığınız hattın SIP bilgilerini girin. Ana numaranızı değiştirmeniz gerekmez: cevaplayamadığınız aramaları bu hatta yönlendirebilirsiniz.",
                en: "Solenne works on a line in your name. Enter the SIP details of a line from a carrier such as Netgsm or Verimor. You keep your main number — just forward calls you can't answer to this line.",
              })}
            </p>
            {defaults?.lineConnected && (
              <p className="flex items-center gap-1.5 text-[12.5px] font-medium" style={{ color: "var(--color-booked)" }}>
                <Icon name="check-circle-2" className="h-4 w-4" />
                {t({ tr: "Hat bağlı:", en: "Line connected:" })} <span className="font-mono">{defaults.lineNumber}</span>
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t({ tr: "Hat numarası", en: "Line number" })}>
                <input name="lineNumber" type="tel" defaultValue={defaults?.lineNumber} className={inputCls} placeholder="0212 123 45 67" />
              </Field>
              <Field label={t({ tr: "SIP sunucusu", en: "SIP server" })} hint={t({ tr: "Operatörünüzün verdiği adres; port varsa :5060 gibi ekleyin.", en: "From your carrier; add a port like :5060 if given." })}>
                <input name="sipServer" defaultValue={defaults?.sipServer} className={inputCls} placeholder="sip.operator.com.tr" />
              </Field>
              <Field label={t({ tr: "SIP kullanıcı adı", en: "SIP username" })}>
                <input name="sipUsername" autoComplete="off" defaultValue={defaults?.sipUsername} className={inputCls} />
              </Field>
              <Field
                label={t({ tr: "SIP şifresi", en: "SIP password" })}
                hint={defaults?.lineConnected ? t({ tr: "Değiştirmeyecekseniz boş bırakın.", en: "Leave empty to keep the current one." }) : t({ tr: "Şifre bizde saklanmaz; doğrudan bağlantıya kaydedilir.", en: "We don't store it; it goes straight into the connection." })}
              >
                <input name="sipPassword" type="password" autoComplete="new-password" className={inputCls} />
              </Field>
            </div>

            {saved && line && (
              <div className="space-y-3 rounded-lg border border-violet/40 bg-violet-soft p-3 text-[12.5px] leading-snug">
                <p className="font-semibold text-violet">{t({ tr: "Son adım: operatörünüze şu bilgileri verin", en: "Last step: give your carrier these details" })}</p>
                <div>
                  <p>{t({ tr: "Gelen aramaları bu SIP adresine yönlendirsinler:", en: "Route inbound calls to this SIP address:" })}</p>
                  <code className="mt-1 block break-all rounded bg-background/70 px-2 py-1 font-mono text-[11.5px]">{line.uri}</code>
                </div>
                <div>
                  <p>{t({ tr: "Şu IP adreslerine izin versinler:", en: "Allow these IP addresses:" })}</p>
                  <code className="mt-1 block rounded bg-background/70 px-2 py-1 font-mono text-[11.5px]">{line.ips.join(", ")}</code>
                </div>
              </div>
            )}

            <details className="rounded-lg border border-border bg-background/60 p-3 text-[12.5px]">
              <summary className="cursor-pointer font-medium">{t({ tr: "Ana numaramı bu hatta nasıl yönlendiririm?", en: "How do I forward my main number to this line?" })}</summary>
              <p className="mt-2 text-muted-foreground">
                {t({
                  tr: "Cep telefonunuzdan (Turkcell, Vodafone, Türk Telekom) şu kodları tuşlayıp arama tuşuna basın. {n} yerine hat numaranızı yazın. Sabit hatlarda yönlendirme için operatörünüzün müşteri hizmetlerine başvurun. Operatörünüz yönlendirilen aramaları ücretlendirebilir.",
                  en: "On your mobile (Turkcell, Vodafone, Türk Telekom) dial these codes and press call, replacing {n} with your line number. For landlines, ask your carrier. Your carrier may charge for forwarded calls.",
                })}
              </p>
              <ul className="mt-2 space-y-1">
                {FORWARD_CODES.map((f) => (
                  <li key={f.code} className="flex flex-wrap items-center gap-2">
                    <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11.5px]">{f.code.replace("{n}", defaults?.lineNumber || "{n}")}</code>
                    <span className="text-muted-foreground">{t(f.label)}</span>
                  </li>
                ))}
              </ul>
            </details>
          </Section>
        </section>

        {/* preview */}
        <div className="rounded-lg border border-border bg-background/60 p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{t({ tr: "Telefonu açınca şöyle diyecek", en: "When it picks up, it will say" })}</p>
          <p className="mt-1.5 text-[13.5px] leading-snug">
            “{t({ tr: "Merhaba", en: "Merhaba" })}, {name.trim() || t({ tr: "[İşletme adı]", en: "[Business name]" })} adına ben Solenne, yapay zekâ destekli asistanınız. Görüşmemiz hizmet kalitesi için kaydedilebilir. Size nasıl yardımcı olabilirim?”
          </p>
        </div>

        {errorText && (
          <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {errorText}
          </p>
        )}

        <button
          type="submit"
          disabled={pending || !sectorSlug}
          className="flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-[15px] font-semibold transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-60 sm:w-auto sm:px-8"
          style={{ background: "var(--color-violet)", color: "var(--color-primary-foreground)" }}
        >
          {pending ? <Icon name="loader" className="h-4 w-4 animate-spin" /> : <Icon name="sparkles" className="h-4 w-4" />}
          {editing ? t({ tr: "Asistanı güncelle", en: "Update assistant" }) : t({ tr: "Asistanımı oluştur", en: "Create my assistant" })}
        </button>
      </form>
    </div>
  );
}

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-lg border border-border bg-card/30 p-4">
      <h2 className="flex items-center gap-2 text-[14px] font-semibold">
        <span className="grid h-5 w-5 place-items-center rounded-full bg-violet-soft font-mono text-[10.5px] text-violet">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[13px] font-medium">
        {label}
        {required && <span className="text-violet"> *</span>}
      </span>
      {children}
      {hint && <span className="block text-[11.5px] text-muted-foreground">{hint}</span>}
    </label>
  );
}
