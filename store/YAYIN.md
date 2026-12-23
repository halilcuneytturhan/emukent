# Yayın adımları

Bunlar hesap, ücret ve gizli anahtar gerektirdiği için sende. Sırayla:

1. **Paket kimliği:** developer.apple.com → Identifiers → + → App IDs → `com.emukent.app` (ek yetenek gerekmez).
2. **Uygulama kaydı:** App Store Connect → Apps → + → New App. Ad `Emu Kent`, dil Türkçe, paket kimliği yukarıdaki, SKU `emukent`.
3. **Secret'lar:** GitHub'da bu depo → Settings → Secrets and variables → Actions:
   `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `APPLE_TEAM_ID`. EmuAstro ile aynı Apple hesabıysa aynı değerler geçerlidir.
4. **Derleme:** çalışma dalını `main` dalına al. Sonra Actions → **iOS TestFlight** → Run workflow. Yapı, Apple işledikten sonra TestFlight'ta görünür.
5. **Web sayfaları:** Settings → Pages → Deploy from a branch → `main` / `docs`.
   - Gizlilik: `https://halilcuneytturhan.github.io/emukent/privacy.html`
   - Destek: `https://halilcuneytturhan.github.io/emukent/`
6. **Mağaza sayfası:** metinler `store/metin_tr.md` ve `store/metin_en.md`; görseller `store/ekran/tr` ve `store/ekran/en` (6.9 inç, 1320 × 2868).
7. **App Privacy:** "Data Not Collected".
8. **Kategori:** Oyunlar → Simülasyon, ikinci: Strateji. **Yaş sınırı:** anketi doldur; oyunda şiddet, kumar, sohbet ya da web erişimi yok.
9. **Şifreleme sorusu:** projede yanıtlı (`ITSAppUsesNonExemptEncryption = false`).
10. **İnceleme notu:** aşağıdaki metni yapıştır, sonra gönder.

> Emu Kent is a fully offline single-player city builder. No account or sign-in is needed. The first chapter has a short tutorial; "Free play" on the main menu opens every building immediately. All progress is stored on the device.

Göndermeden önce TestFlight'tan kendi telefonunda bir bölüm oyna: akıcılık, ısınma, ses ve titreşim yalnız gerçek cihazda anlaşılır.

## Denetim akışı

**iOS denetimi** her ilgili push'ta anahtarsız çalışır: testler, simülatör derlemesi, açılış ve ana menü denetimi.
Görüntüler çalıştırmanın Artifacts bölümünde durur.
