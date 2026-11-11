# Solenne — Yapılacaklar

Son güncelleme: 11 Kasım 2026. Tamamlanan maddeleri `[x]` yapın.

Canlı site: https://solenne-psi.vercel.app · Kod: https://github.com/muhittinkagankara-cpu/solenne

---

## 🧭 Yol haritası (klinik odağı)

Ürün yalnızca kliniklere odaklanıyor: diş, estetik ve saç ekimi (sağlık turizmi dahil). Her aşama ayrı branch'te yapılıyor.

- [x] **Aşama 1 — Temel** (`asama-1-temel`, 11 Kasım 2026). Kod tamam; aşağıdaki "Aşama 1'i canlıya almak için" listesi bekliyor.
- [ ] **Aşama 2 — Klinik yapısı:** birden fazla doktor/takvim, hizmete göre randevu süresi.
- [ ] **Aşama 3 — Çok dil:** Türkçe, İngilizce, Arapça, Almanca; gecikme ölçümü.
- [ ] **Aşama 4 — Telefondan sonrası:** SMS bildirim katmanı (sağlayıcı kararı gerekli), WhatsApp arayüzü, "geri aranacaklar" listesi.
  Ayrıca: **randevu iptali ve değişikliğinde kayıtlı numaraya SMS ile tek kullanımlık kodla onay.** Arayan numara taklidine karşı asıl çözüm bu; SMS sağlayıcısı gelince eklenecek.
- [ ] **Aşama 5 — Değer paneli:** sonuç paneli, tahmini kazanç, 7 günlük deneme ve paylaşılabilir rapor.
- Sonra: iyzico abonelik, kapora linki, yasal sayfa iskeletleri ve KVKK onay kutusu, tarayıcıdan "asistanını dene", Sentry, otomatik testler.

### Aşama 1'de yapılanlar

- Görüşmeler kendi veritabanımızda (`calls` tablosu): transkript, özet, puan, uyarılar, süre, yön, maliyet. Dashboard, Görüşmeler ve Bilgi sayfaları artık buradan okuyor. Saklama süresi ve hesap silme bu tabloyu da kapsıyor.
- Giden aramalar (hatırlatma, bekleme teklifi) panelde ayrı türle görünüyor.
- Hatırlatma açılmazsa, meşgulse ya da sesli mesaja düşerse bir kez daha deneniyor (15:00), sonra "ulaşılamadı" oluyor.
- Gelen aramada randevu sorgulama, değiştirme ve iptal. Kimlik sunucuda doğrulanıyor: arayan numara + ad soyad.
- Yetkiliye aktarma: sihirbazda klinik telefonu ve aktarma saatleri. Saat dışında not alınıyor, sahibine e-posta gidiyor.
- Arayanın ya da hatırlatma aramasında aranan kişinin yaptığı her iptal ve değişiklikte klinik sahibine e-posta gidiyor.
- Aynı saate çift randevu veritabanı kısıtıyla engelleniyor; takvime yazmadan önce boşluk yeniden kontrol ediliyor.
- Gece iptal edilen ya da takvimden elle silinen randevunun saati, sonraki bakım çalışmasında bekleme listesine sunuluyor.
- Yönetim panelinde iki bakım düğmesi: "Tüm asistanları yeniden kur" (önce yedek alır) ve "Vapi geçmişini içe aktar".

### Aşama 1'i canlıya almak için (sırayla)

- [ ] `supabase/migrations/20261111090000_phase1_foundation.sql` dosyasını Supabase'e uygula. Çakışan iki randevu varsa migration hata verir; birini iptal edip tekrar çalıştır.
- [ ] Branch'i yayına al (Vercel). İkinci cron (15:00) `vercel.json` ile gelir.
- [ ] `/yonetim` → **Vapi geçmişini içe aktar**, sonra **Tüm asistanları yeniden kur**. Yeniden kurmadan mevcut asistanlar yeni araçları ve canlı durum bildirimini almaz.
- [ ] Elle test: aşağıdaki "Deneme görüşmesi" maddesi.

### Aşama 1'den kalan açık noktalar

- **Aktarma +90 hat olmadan denenemedi.** Kendi SIP hattında aktarma, operatörün SIP REFER desteğine bağlı. Netgsm'in desteklediği doğrulanmadı; hat bağlanınca ilk iş bu denenmeli.
- **Sesli mesaj algılama** Türkçe sesli mesajlarda denenmedi.
- **Takvimde elle başka saate taşınan randevu** bizim kayıtta eski saatiyle kalıyor (hatırlatma eski saati söyler). Elle silinen randevu ise doğru işleniyor.
- **Başka numaradan arayan** randevusunu değiştiremiyor; not alınıyor, klinik geri dönüyor. Bilinçli tercih.
- **Arayan numara taklit edilebilir.** Randevu sahibinin numarasını ve adını bilen biri randevuyu iptal edebilir ya da değiştirebilir. Şimdilik önlem: her iptal ve değişiklikte klinik sahibine e-posta gidiyor. Asıl çözüm Aşama 4'te (aşağıda).
- **Aktarma numarası** yalnızca Türkiye sabit hat, cep ya da 0850 olabilir (yurt dışı ve ücretli hatlar reddediliyor).
- **Latin harfli olmayan adlar** (ör. Arapça yazılmış) ad doğrulamasında eşleşmez. Aşama 3'te ele alınacak.
- **Ses kayıtları kopyalanmıyor.** Vapi'nin süresi (yaklaşık 14 gün) dolunca kayıt dinlenemez; transkript ve özet kalır.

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
- [x] **Görüşme geçmişini kendi veritabanımızda saklamak.** Aşama 1'de yapıldı (`calls` tablosu). Ses kayıtları bilinçli olarak kopyalanmıyor.
- [ ] **Vercel Pro (20 $/ay) ve Supabase Pro (25 $/ay).** Ücretsiz Vercel ticari kullanıma izin vermiyor, ücretsiz Supabase 7 gün hareketsiz kalırsa projeyi duraklatıyor.
- [ ] **+90 telefon hattı (Netgsm vb.).** Türk müşterilerin araması ve hatırlatma aramaları için şart.
  Vapi'nin ücretsiz ABD numarası Türkiye'yi arayamıyor ve günde en fazla 10 dışa arama yapabiliyor.
  Netgsm'e gönderilecek e-posta taslağı sohbet geçmişinde var. Hat bilgileri kurulum sihirbazının 6. adımından giriliyor.
- [ ] **Hukuki görüş:** hatırlatma aramalarının İYS kapsamı ve izin metni, sağlık verisi (klinikler), Vapi'nin verileri ABD'de işlemesi (yurt dışına aktarım).

## 🟡 Kalite ve güven

- [ ] Kayıt formuna **KVKK onay kutusu**, aydınlatma metnine linkli.
- [ ] Panelde **kurulum kontrol listesi** (asistan ✓, takvim ✗, hat ✗).
- [ ] **"Asistanını dene" butonu:** tarayıcıdan konuşma. ➜ *Gereken: Vapi public key (Vapi → Organization → API Keys).*
- [ ] **Markalı 404 sayfası.**
- [ ] **Hakkımızda bölümü:** ürünün arkasında kim var. Sağlık sektöründe güven için önemli.
- [ ] **Çok dil desteği:** asistan şu an sadece Türkçe dinliyor. Klinik ve turizm için İngilizce ve Arapça gerekli.
- [ ] Supabase **kayıt ve şifre e-postalarını Resend üzerinden** göndermek. Varsayılan servis saatte birkaç e-postayla sınırlı.
- [x] Hatırlatma araması açılmadığında durumun "ulaşılamadı" olarak işaretlenmesi. Aşama 1'de yapıldı (bir tekrar denemeyle).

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
  Aşama 1 ile eklenenler de denenmeli: görüşmenin panelde kalıcı görünmesi, aynı numaradan arayıp randevuyu değiştirme ve iptal, başka numaradan arayıp ayrıntı verilmediğini görme, aktarma saati içinde ve dışında yetkili isteme, açılmayan hatırlatmanın "ulaşılamadı" olması.
- [ ] Panelde kullanılan e-postanın yönetici adresiyle (`muhittinkagankara@gmail.com`) aynı olduğunun teyidi.
- [ ] Sohbete yapıştırılan **Apify** ve **Google (`AIza…`)** anahtarlarını iptal etmek.
- [ ] Kurulum kılavuzu dosyaları (`SETUP.md`, `START-HERE.md`, `setup-guide/`) eskidi. Silinsin mi?

---

## 📌 Bilinmesi gerekenler

- **Yönetici:** `ADMIN_EMAILS` (şu an `muhittinkagankara@gmail.com`). `/yonetim` ve `/basvurular` sadece yöneticiye açık.
- **Bakım işi:** her gün 10:00 ve 15:00'te çalışıyor (`/api/cron/daily`): limit kaldırma, hatırlatma aramaları (15:00'te ulaşılamayanlara tekrar), bekleme listesi teklifleri, 90 günden eski verileri silme.
- **Görüşme kayıtları** `calls` tablosunda 90 gün tutuluyor (`RETENTION_DAYS`). Kullanım kayıtları (`call_usage`) fatura için daha uzun kalıyor.
- **Asistan yedekleri** `assistant_backups` tablosunda. Yeniden kurma sonrası bir asistan bozulursa eski ayar buradan geri alınabilir.
- **Kullanım limiti:** %80'de uyarı e-postası, %100'de asistan ay sonuna kadar kısa bir "şu an yardımcı olamıyoruz" mesajı veriyor. Limiti yönetici panelinden değiştirebilirsin.
- **Gizli anahtarlar** sadece `.env.local` ve Vercel'de. Bu dosyalar GitHub'a gitmez.
- **Ölçülen maliyet:** Vapi dakikası ~0,08 $ (~4 TL). Bunun %63'ü Vapi platform ücreti.
- **Geliştirme sunucusu** uzun süre açık kalırsa belleği şişirebiliyor (bir keresinde 5 GB'ı geçti). Kullanmadığında kapat.
