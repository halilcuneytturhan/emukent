# Yayın adımları

## Durum (25 Aralık 2026)

Yapıldı: paket kimliği, App Store Connect kaydı (Apple ID 6851770191), iki abonelik ve deneme, üç altın paketi, AdMob uygulaması, iki reklam birimi, Avrupa mesajı ve üç `ADMOB_*` secret'ı, GitHub Pages, Türkçe ve İngilizce mağaza sayfası, 28 afiş, kategori, yaş sınırı (4+), ücretsiz fiyat, 174 ülke (Çin anakarası kapalı: ayrı belge istiyor), inceleme notu, App Privacy cevapları.

Pages `main` / `docs`'tan yayında. Satın alma RevenueCat'e geçti (kod hazır).

RevenueCat projesi (`3ab8442e`), uygulaması, `baskan` hakkı ve ürünleri açıldı; App Privacy'ye Purchase History eklendi. İnceleme notundaki RevenueCat eki, iletişim bilgisi girilmeden kaydolmuyor.

Oyun büyüdü (24 Aralık 2026): haritalar 1,5 kat, 9 bölüm, 53 yapı, 40 meclis kartı, 28 rozet, Serbest Kent'te bitmeyen görevler, sürüklenen ve dönen kamera. Elektrik ya da su yetmiyorsa ev kurulmaz. Üyelik hakları: altın kubbeli belediye, 5 özel süs, iki ek serbest kent, 8 saate kadar çevrimdışı gelir, bölüm arası reklam yok. Destek altını herkese reklamla gelir.

Oyun uzadı (24 Aralık 2026): her bölüm üç aşama (yalnız önerilere uyan oyuncuda 9 bölüm yaklaşık 6-7 saat), ardından bitmeyen görevler; yapı geliştirme, artan fiyatlar, başkanlık seviyesi, günün işleri, 32 rozet, yeni görev sayfası. Yapıların getirisi kurmadan önce kartta ve onay kutusunda yazıyor, görev ödülleri etiketli. Başlangıç altını azaldı (ilk kent 750). Çevresini kapatan kentte öneri geçit açıyor. Testler: 93, hepsi geçti; üç aşama tarayıcıda Martı Koyu'nda denendi. Kullanıcı yeni parayla oynayıp söyleyecek.

Büyük güncelleme (25 Aralık 2026): arazi iki kat, zorluk arttı (yalnız önerilere uyan oyuncuda 9 bölüm 11 saatten fazla), fiyatlar kentle artıyor, reklam ve görev altını düştü, altın paketleri 3.000 / 12.000 / 40.000, kilitli yapılar Kur'da görünüyor, yapılar taşınıyor, yıkım sürüklenerek seçiliyor, üyeliğe dört hak eklendi. TestFlight'ta yalnız Google'ın deneme reklamları çıkar (`ReklamGuvenligi`). Testler: 110, hepsi geçti. Denenmedi: gerçek iPhone, gerçek satın alma, eklentinin makbuz denetimi. Afişler, inceleme görselleri ve App Store metinleri eski oyunu anlatıyor; kullanıcı "tamam" deyince yenilenecek.

Denenmedi: iPhone'da yeni haritaların akıcılığı (tarayıcıda dolu kent yaklaşık 750 bin üçgen; ağırsa `world.ts` içinde orman ağaçlarını azalt), RevenueCat ile gerçek satın alma.

Kaldı, kodda ve App Store Connect'te:
- Afişler ve inceleme görselleri eski oyunu gösteriyor. `dev/afis.html` içindeki "6 bölüm" ve "26 kart" yazılarını, `dev/gorsel.mjs` içindeki kamera yerlerini (eski harita boyuna göre) güncelle, sonra `store/ekran` ve `store/inceleme` görsellerini yeniden üret.
- App Store Connect'te açıklama, iki aboneliğin açıklaması, inceleme notu ve görseller eski. Doğru metinler bu dosyada, `metin_tr.md` ve `metin_en.md` içinde.
- Mağaza metinlerindeki (`metin_tr.md`, `metin_en.md`, App Store Connect) "28 rozet" ve yıldız anlatımı eski: 32 rozet var, yıldızlar üç aşamadan geliyor. Kullanıcı "tamam" demeden afişe, sayfaya ve fiyata dokunma.
- Üyelik fiyatı: haklar beşe çıktı, ₺49,99 yerinde duruyor. Kullanıcı oyunu oynayınca karar verecek; değişirse `src/gelir.ts` içindeki örnek fiyatlar da değişir.

Kaldı, kullanıcıda: Codemagic'teki RevenueCat anahtarı, inceleme iletişim bilgisi (ad, telefon, e-posta), App Privacy'de **Publish**, TestFlight denemesi, gerçek iPhone ekran kaydı, gönderim.

**Yükleme Codemagic'e geçti (27 Aralık 2026, kullanıcı isteği):** `codemagic.yaml` hazır, uygulama ekli, Apple anahtarı "EmuFit ASC", sertifika ve `emukent_appstore` profili hesapta. Eksik: `emukent_yayin` grubunda `REVENUECAT_IOS_KEY` (kullanıcı girer).

**AdMob hesabı geçersiz trafik yüzünden geçici askıda** (27 Aralık 2026'da görüldü). AdMob kimlikleri girilmezse oyun reklamsız derlenir: destek altını ve "reklam çıkmaz" hakkı görünmez. Reklamsız sürüm gönderilirse mağaza metinleri, abonelik açıklamaları, inceleme notu ve yaş anketi de reklamsız olmalı. Askı kalkınca üç `ADMOB_*` değeri aynı gruba eklenir.

Sıradaki adım: anahtar girilince Codemagic'te **iOS TestFlight** başlatılır. App Store'a göndermeden önce afişler, metinler, üyelik açıklaması ve altın paketlerinin adları yenilenir.

## Adımlar

Baştan kurmak ya da kontrol etmek gerekirse sırayla:

1. **Paket kimliği:** developer.apple.com → Identifiers → + → App IDs → `com.emukent.app` (ek yetenek gerekmez).
2. **Uygulama kaydı:** App Store Connect → Apps → + → New App. Ad `Emu Kent`, dil Türkçe, paket kimliği yukarıdaki, SKU `emukent`.
3. **Secret'lar:** GitHub'da bu depo → Settings → Secrets and variables → Actions:
   `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `APPLE_TEAM_ID` (EmuAstro ile aynı Apple hesabıysa aynı değerler geçerlidir)
   RevenueCat'in herkese açık anahtarı (`REVENUECAT_IOS_KEY`, `appl_` ile başlar) ve aşağıdaki üç AdMob kimliği.

   **AdMob** (admob.google.com → Uygulamalar → Uygulama ekle → iOS, Emu Kent):
   - uygulama kimliği → `ADMOB_APP_ID_IOS`
   - Ödüllü reklam birimi → `ADMOB_REWARDED_IOS`
   - Geçiş reklamı birimi → `ADMOB_INTERSTITIAL_IOS`
   - Gizlilik ve mesajlaşma → Avrupa düzenlemeleri mesajını bu uygulama için yayınla; yoksa Avrupa'da reklam çıkmaz.

   **Abonelik** (App Store Connect → Emu Kent → Subscriptions). Grup adı `Başkan Üyeliği`; gruba da Türkçe ve İngilizce görünen ad (Localization) ekle: `Başkan Üyeliği` / `Mayor Membership`.

   | Ürün kimliği | Süre | Seviye | Görünen ad TR / EN | Açıklama TR / EN | Fiyat |
   |---|---|---|---|---|---|
   | `com.emukent.app.baskan.yillik` | 1 Year | 1 | Başkan Yıllık / Mayor Yearly | Bölüm aralarında reklam çıkmaz / No ads between chapters | ₺449,99 |
   | `com.emukent.app.baskan.aylik` | 1 Month | 1 | Başkan Aylık / Mayor Monthly | Bölüm aralarında reklam çıkmaz / No ads between chapters | ₺49,99 |

   - Yıllık plana deneme: Subscription Prices → + → Introductory Offer → Free → 3 Days, bütün ülkeler. Oyun denemeyi yalnız hakkı olana gösterir; eklemezsen hiç göstermez (o zaman mağaza açıklamasındaki deneme cümlesini de sil).
   - İki abonelik için de inceleme görseli gerekir: Mağaza ekranının görüntüsü, 1 MB altında JPG (büyük PNG "Processing"te takılıyor).

   **RevenueCat** (EmuTamir ile aynı düzen):
   - Yeni proje `Emu Kent` → App Store uygulaması, Bundle ID `com.emukent.app`; In-App Purchase Key (`.p8`) ve App Store Connect API anahtarı yüklenir.
   - Products: iki abonelik ve üç altın paketi (aşağıdaki kimlikler).
   - Entitlement kimliği **`baskan`**; yalnız iki abonelik bağlanır, altın paketleri bağlanmaz.
   - Offering gerekmez: oyun ürünleri kimlikleriyle ister.
   - `appl_` ile başlayan anahtar → GitHub secret `REVENUECAT_IOS_KEY`.

   **Altın paketleri** (App Store Connect → Emu Kent → In-App Purchases). Paid Apps sözleşmesi, banka ve vergi ortak hesapta zaten tamam.

   | Ürün kimliği | Tür | Ad | Önerilen fiyat |
   |---|---|---|---|
   | `com.emukent.app.altin.kese` | Consumable | 3.000 altın / 3,000 gold | ₺49,99 |
   | `com.emukent.app.altin.sandik` | Consumable | 12.000 altın / 12,000 gold | ₺149,99 |
   | `com.emukent.app.altin.hazine` | Consumable | 40.000 altın / 40,000 gold | ₺399,99 |

   **Miktarlar 25 Aralık 2026'da düştü** (eskisi 5.000 / 25.000 / 100.000): App Store Connect'teki ürün adları ve açıklamaları ile `store/inceleme/altin_paketleri.jpg` henüz eski sayıları gösteriyor, gönderimden önce düzeltilmeli.

   **Üyelik hakları 25 Aralık 2026'da arttı.** App Store Connect'teki abonelik açıklamaları ve `store/inceleme/baskan_*.jpg` henüz eski hâlinde. Kullanıcı "tamam" deyince girilecek taslak (açıklama en çok 45 harf):
   - TR: "Altın belediye, özel süsler, 3 serbest kent"
   - EN: "Golden hall, decorations, 3 free cities"

   Fiyatı orada belirlersin, oyun kendisi okur. İlk gönderimde sürüm ve ürünler **tek gönderimde** olmalı: önce sürüm sayfasında Add for Review (paneli göndermeden kapat), sonra abonelik grubu, yıllık, aylık ve üç altın paketinde Add for Review. Göndermeden önce Items = 7 olduğunu gör.
4. **Derleme:** çalışma dalını `main` dalına al. Sonra Codemagic → emukent → Start new build → `main`, **iOS TestFlight**. Yapı, Apple işledikten sonra TestFlight'ta görünür.
5. **Web sayfaları:** Settings → Pages → Deploy from a branch → `main` / `docs`.
   - Gizlilik: `https://halilcuneytturhan.github.io/emukent/privacy.html`
   - Destek: `https://halilcuneytturhan.github.io/emukent/`
6. **Mağaza sayfası:** metinler `store/metin_tr.md` ve `store/metin_en.md` (sondaki Kullanım Koşulları ve gizlilik bağlantılarını silme; EmuAstro 1.2 bu yüzden 3.1.2'den döndü); görseller `store/ekran/tr` ve `store/ekran/en` (6.9 inç, 1320 × 2868), aynı afişlerin 6.3 inç kopyaları `tr-6.3` ve `en-6.3` (1206 × 2622, zorunlu boy). Hepsi Media Manager'dan yüklenir; yükleme sırasında sayfa donabilir, yenileyince görseller oradadır.
7. **App Privacy:** "Yes, we collect data". RevenueCat için: Purchase History (amaç: App Functionality). Google AdMob için: Coarse Location, Device ID, Product Interaction, Advertising Data, Crash Data, Performance Data, Other Diagnostic Data. Amaç: Third-Party Advertising ve Analytics. Hepsi için kimliğe bağlı: hayır. Takip (tracking): hayır.
8. **Kategori:** Oyunlar → Simülasyon, ikinci: Strateji. **Yaş sınırı:** anketi doldur; oyunda şiddet, kumar, sohbet ya da web erişimi yok; reklam **var**.
9. **Şifreleme sorusu:** projede yanıtlı (`ITSAppUsesNonExemptEncryption = false`).
10. **İnceleme notu:** aşağıdaki metni yapıştır; ek olarak gerçek iPhone'da çekilmiş ekran kaydı yükle (açılış, bir tur oyun, Mağaza, Sandbox ile üyelik satın alma). Kayıt yoksa Apple ilk gönderimi 2.1 ile geri çeviriyor.

> Emu Kent is a single-player city builder for casual players who enjoy calm strategy games; it also works offline. No account or sign-in is needed. The Shop (third button at the bottom, or on the main menu) has the auto-renewable Mayor Membership (monthly and yearly: golden town hall, five decorations, two extra free cities, longer offline income, no ads between chapters), three consumable gold packs, Restore Purchases, Manage Subscription, Terms of Use and Privacy Policy. The game can be finished without buying anything. Ads are non-personalised Google AdMob ads; no tracking is used. The first chapter has a short tutorial; "Free play" on the main menu opens every building immediately. All progress is stored on the device. External services: Google AdMob (ads), RevenueCat (purchase validation) and Apple StoreKit only. The app works the same in every region, has no user-generated content and is not in a regulated industry.

Göndermeden önce TestFlight'ta Mağaza'yı dene: fiyatlar geliyor mu, deneme yazısı doğru mu, satın alma, geri yükleme ve "Aboneliği yönet" çalışıyor mu. TestFlight'ta ücret alınmaz.

Kendi telefonunda bir bölüm de oyna: akıcılık, ısınma, ses ve titreşim yalnız gerçek cihazda anlaşılır.

## Denetim akışı

**iOS denetimi** her ilgili push'ta anahtarsız çalışır: testler, simülatör derlemesi, açılış ve ana menü denetimi.
Görüntüler çalıştırmanın Artifacts bölümünde durur.
