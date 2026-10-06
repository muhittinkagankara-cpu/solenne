# Solenne — Yapılacaklar

Son güncelleme: 8 Ekim 2026. Tamamlanan maddeleri `[x]` yapın.

Canlı site: https://solenne-psi.vercel.app · Kod: https://github.com/muhittinkagankara-cpu/solenne

---

## 🔴 Gerçek müşteriden önce şart

- [ ] **Yasal sayfalar:** KVKK aydınlatma metni, gizlilik politikası, kullanım şartları, çerez politikası.
  Metinleri bir hukukçu yazmalı. Metinler gelince sayfalar eklenecek ve kayıt formu, pilot formu ve alt bilgiden linklenecek.
- [ ] **İletişim bilgisi:** sitede bize ulaşmanın hiçbir yolu yok. Limit doldu e-postası bile "bize yazın" diyor.
  ➜ *Gereken: kullanılacak iletişim e-posta adresi.*
- [ ] **Fiyatlar:** sitede hâlâ eski ve zarar ettiren paketler var (0 $ / 99 $ - 2.000 dk / 399 $ - 12.000 dk).
  Önerilen paketler (KVK hariç, maliyet 5 TL/dk + %3,5 ödeme komisyonu + müşteri başı ~150 ₺ sabit gider payı ile hesaplandı):

  | Paket | Fiyat | Dahil dakika | Aşım | Marj (tam kullanım) |
  |---|---|---|---|---|
  | Başlangıç | 1.990 ₺ | 120 | 12 ₺/dk | ~%59 |
  | Profesyonel | 4.990 ₺ | 350 | 11 ₺/dk | ~%58 |
  | İşletme | 11.990 ₺ | 900 | 10 ₺/dk | ~%58 |

  Bu paketler `lib/plans.ts` dosyasında ve yönetici panelinde tanımlı. **Sitede yayına almak için onay bekleniyor.**
  Ek öneriler: pilotu 200 yerine 100 dakika yapmak, yıllık ödemede "10 ay öde, 12 ay kullan".
- [ ] **Görüşme geçmişini kendi veritabanımızda saklamak.** Vapi geçmişi sadece 14 gün tutuyor, sonrası panelden kayboluyor.
  Yapılacak: webhook'ta transkript, özet, puan ve uyarıları Supabase'e yazmak, paneli oradan okumak. Ses kayıtları için Supabase Storage düşünülebilir.
- [ ] **Vercel Pro (20 $/ay) ve Supabase Pro (25 $/ay).** Ücretsiz Vercel ticari kullanıma izin vermiyor, ücretsiz Supabase 7 gün hareketsiz kalırsa projeyi duraklatıyor.
- [ ] **+90 telefon hattı (Netgsm vb.).** Türk müşterilerin araması ve hatırlatma aramaları için şart.
  Vapi'nin ücretsiz ABD numarası Türkiye'yi arayamıyor ve günde en fazla 10 dışa arama yapabiliyor.
  Netgsm'e gönderilecek e-posta taslağı sohbet geçmişinde var. Hat bilgileri kurulum sihirbazının 5. adımından giriliyor.
- [ ] **Hukuki görüş:** hatırlatma aramalarının İYS kapsamı ve izin metni, sağlık verisi (klinikler), Vapi'nin verileri ABD'de işlemesi (yurt dışına aktarım).

## 🟡 Kalite ve güven

- [ ] Kayıt formuna **KVKK onay kutusu**, aydınlatma metnine linkli.
- [ ] Panelde **kurulum kontrol listesi** (asistan ✓, takvim ✗, hat ✗).
- [ ] **"Asistanını dene" butonu:** tarayıcıdan konuşma. ➜ *Gereken: Vapi public key (Vapi → Organization → API Keys).*
- [ ] **Markalı 404 sayfası.**
- [ ] **Hakkımızda bölümü:** ürünün arkasında kim var. Sağlık sektöründe güven için önemli.
- [ ] **Çok dil desteği:** asistan şu an sadece Türkçe dinliyor. Klinik ve turizm için İngilizce ve Arapça gerekli.
- [ ] Supabase **kayıt ve şifre e-postalarını Resend üzerinden** göndermek. Varsayılan servis saatte birkaç e-postayla sınırlı.
- [ ] Hatırlatma araması açılmadığında durumun "ulaşılamadı" olarak işaretlenmesi. Şu an "arandı" olarak kalıyor.

## 🟢 Pazarlama ve ölçüm

- [ ] Her sayfaya **ayrı başlık** ve **sosyal medya önizleme görseli** (Open Graph).
- [ ] **robots.txt** ve **site haritası** (sitemap.xml).
- [ ] **Ziyaretçi analitiği** (ör. Vercel Analytics): pilot sayfalarının dönüşümünü ölçmek için.
- [ ] **Kendi alan adı** (ör. solenne.com.tr). Güven ve e-posta gönderimi için gerekli.
- [ ] **WhatsApp ile devam:** aracı firma (BSP) mı, Meta "Tech Provider" mı kararı bekleniyor.
- [ ] **Ödeme altyapısı** (iyzico): fiyatlar onaylanınca.
- [ ] Hata izleme (ör. Sentry) ve otomatik testler.

## ⏳ Senden beklenenler

- [ ] **Resend API anahtarı** (`.env.local` → `RESEND_API_KEY=`). Alarm ve limit e-postaları için.
- [ ] **Deneme görüşmesi:** puan, "dikkat gerektiren" uyarıları, bilgi boşlukları ve takvime randevu yazma henüz gerçek bir görüşmede denenmedi.
- [ ] Panelde kullanılan e-postanın yönetici adresiyle (`muhittinkagankara@gmail.com`) aynı olduğunun teyidi.
- [ ] Sohbete yapıştırılan **Apify** ve **Google (`AIza…`)** anahtarlarını iptal etmek.
- [ ] Kurulum kılavuzu dosyaları (`SETUP.md`, `START-HERE.md`, `setup-guide/`) eskidi. Silinsin mi?

---

## 📌 Bilinmesi gerekenler

- **Yönetici:** `ADMIN_EMAILS` (şu an `muhittinkagankara@gmail.com`). `/yonetim` ve `/basvurular` sadece yöneticiye açık.
- **Günlük bakım işi:** her gün 10:00'da çalışıyor (`/api/cron/daily`): limit kaldırma, hatırlatma aramaları, 90 günden eski verileri silme.
- **Kullanım limiti:** %80'de uyarı e-postası, %100'de asistan ay sonuna kadar kısa bir "şu an yardımcı olamıyoruz" mesajı veriyor. Limiti yönetici panelinden değiştirebilirsin.
- **Gizli anahtarlar** sadece `.env.local` ve Vercel'de. Bu dosyalar GitHub'a gitmez.
- **Ölçülen maliyet:** Vapi dakikası ~0,08 $ (~4 TL). Bunun %63'ü Vapi platform ücreti.
- **Geliştirme sunucusu** uzun süre açık kalırsa belleği şişirebiliyor (bir keresinde 5 GB'ı geçti). Kullanmadığında kapat.
