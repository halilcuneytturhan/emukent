# Yayın adımları

Bunlar hesap, ücret ve gizli anahtar gerektirdiği için sende. Sırayla:

1. **Paket kimliği:** developer.apple.com → Identifiers → + → App IDs → `com.emukent.app` (ek yetenek gerekmez).
2. **Uygulama kaydı:** App Store Connect → Apps → + → New App. Ad `Emu Kent`, dil Türkçe, paket kimliği yukarıdaki, SKU `emukent`.
3. **Secret'lar:** GitHub'da bu depo → Settings → Secrets and variables → Actions:
   `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `APPLE_TEAM_ID` (EmuAstro ile aynı Apple hesabıysa aynı değerler geçerlidir)
   ve aşağıdaki üç AdMob kimliği.

   **AdMob** (admob.google.com → Uygulamalar → Uygulama ekle → iOS, Emu Kent):
   - uygulama kimliği → `ADMOB_APP_ID_IOS`
   - Ödüllü reklam birimi → `ADMOB_REWARDED_IOS`
   - Geçiş reklamı birimi → `ADMOB_INTERSTITIAL_IOS`
   - Gizlilik ve mesajlaşma → Avrupa düzenlemeleri mesajını bu uygulama için yayınla; yoksa Avrupa'da reklam çıkmaz.

   **Satın almalar** (App Store Connect → Emu Kent → In-App Purchases). Önce Business bölümünde ücretli uygulama sözleşmesi, banka ve vergi bilgileri etkin olmalı.

   | Ürün kimliği | Tür | Ad | Önerilen fiyat |
   |---|---|---|---|
   | `com.emukent.app.baskan` | Non-Consumable | Başkan Paketi / Mayor Pack | ₺199,99 |
   | `com.emukent.app.altin.kese` | Consumable | 5.000 altın / 5,000 gold | ₺49,99 |
   | `com.emukent.app.altin.sandik` | Consumable | 25.000 altın / 25,000 gold | ₺149,99 |
   | `com.emukent.app.altin.hazine` | Consumable | 100.000 altın / 100,000 gold | ₺399,99 |

   Fiyatı orada belirlersin, oyun kendisi okur. İlk gönderimde dört ürünü de sürüme ekle (sürüm sayfası → In-App Purchases).
4. **Derleme:** çalışma dalını `main` dalına al. Sonra Actions → **iOS TestFlight** → Run workflow. Yapı, Apple işledikten sonra TestFlight'ta görünür.
5. **Web sayfaları:** Settings → Pages → Deploy from a branch → `main` / `docs`.
   - Gizlilik: `https://halilcuneytturhan.github.io/emukent/privacy.html`
   - Destek: `https://halilcuneytturhan.github.io/emukent/`
6. **Mağaza sayfası:** metinler `store/metin_tr.md` ve `store/metin_en.md`; görseller `store/ekran/tr` ve `store/ekran/en` (6.9 inç, 1320 × 2868).
7. **App Privacy:** "Yes, we collect data" (Google AdMob yüzünden). İşaretle: Coarse Location, Device ID, Product Interaction, Advertising Data, Crash Data, Performance Data, Other Diagnostic Data. Amaç: Third-Party Advertising ve Analytics. Kimliğe bağlı: hayır. Takip (tracking): hayır.
8. **Kategori:** Oyunlar → Simülasyon, ikinci: Strateji. **Yaş sınırı:** anketi doldur; oyunda şiddet, kumar, sohbet ya da web erişimi yok; reklam **var**.
9. **Şifreleme sorusu:** projede yanıtlı (`ITSAppUsesNonExemptEncryption = false`).
10. **İnceleme notu:** aşağıdaki metni yapıştır, sonra gönder.

> Emu Kent is a single-player city builder that also works offline. No account or sign-in is needed. In-app purchases are in the Shop (third button at the bottom, or on the main menu), including Restore Purchases. Ads are non-personalised Google AdMob ads; no tracking is used. The first chapter has a short tutorial; "Free play" on the main menu opens every building immediately. All progress is stored on the device.

Göndermeden önce TestFlight'tan kendi telefonunda bir bölüm oyna: akıcılık, ısınma, ses ve titreşim yalnız gerçek cihazda anlaşılır.

## Denetim akışı

**iOS denetimi** her ilgili push'ta anahtarsız çalışır: testler, simülatör derlemesi, açılış ve ana menü denetimi.
Görüntüler çalıştırmanın Artifacts bölümünde durur.
