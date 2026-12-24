# Emu Kent

3D sahil kenti kurma oyunu (iOS, App Store). Emu Technologies ailesinden; marka dili EmuAstro ile aynı.

## Kullanıcıyla çalışma
- Türkçe, samimi konuş. Kullanıcı oyun kararlarını sana bıraktı: **tasarım sorusu sorma, karar ver ve yap.**
- İstediği: basit olmayan, kapsamlı, grafikleri güçlü bir oyun; logo, ikon ve splash EmuAstro standardında.
- Yarım ya da "yakında" özellik bırakma. App Store'a gönderim, ücretli işlem ve gizli anahtarlar kullanıcıda.

## Teknoloji
Vite + TypeScript + Three.js (0.188) + Capacitor 9 (iOS, SPM). Arayüz HTML/CSS, sahne WebGL. Hesap ve sunucu yok.
Gelir: AdMob (ödüllü + bölüm arası, kişiselleştirilmemiş, ATT yok) ve RevenueCat (`@revenuecat/purchases-capacitor`; EmuTamir ile aynı düzen) ile satın alma ve abonelik; kod `src/gelir.ts`, reklam köprüsü `plugins/gelir`. Kayıt `@capacitor/preferences` ile. Dikey ekran, tek elle oynanır.

## Durum
- [x] Marka: `brand/logo.py` → `public/brand/layer_emu.png`, `layer_arc.png`, `logo.png`, `brand/ikon_1024.png`, `brand/splash_2732.png`
- [x] `src/sim/defs.ts` yapılar, yollar, kategoriler, unvanlar
- [x] `src/sim/maps.ts` 9 bölüm + serbest mod, hedefler, arazi üretimi (haritalar `grow` ile 1,5 kat; eski kayıtlar `City.moved` ile taşınır)
- [x] `src/i18n.ts` TR/EN
- [x] `src/sim/city.ts` simülasyon, `cards.ts` 40 meclis kartı, `jury.ts`; testler: `test/bot.ts` her bölümü baştan sona oynar (denge için)
- [x] `src/gfx/*` sahne (`stage.ts`), 50+ model (`models.ts`), arazi/deniz (`world.ts`), yollar, ajanlar, efektler. Denemek için `dev/gallery.html` ve `dev/scene.html`
- [x] `src/ui/*`, `index.html`, `src/main.ts`, `src/game.ts` (döngü), `src/audio.ts` (kodla müzik/efekt), `src/store.ts` (kayıt), `src/badges.ts` (28 rozet), öğretici. Menü arkasındaki kent `src/demo.json`
- [x] `capacitor.config.ts`, `ios/` (SPM, yalnız iPhone, dikey), ikon ve açılış, `ios-testflight.yml`, anahtarsız `ios-denetim.yml` (simülatörde açar, `src/denetim.ts` ile bir tur oynar; WebKit hataları burada çıkar), `docs/privacy.html`, mağaza metinleri `store/`; afişler `dev/gorsel.mjs` ile üretilir (`ham` oyunun gerçek ekranları, `afis` 1320x2868 afişler → `store/ekran`), ürün inceleme görselleri `store/inceleme`. Capacitor CLI Node 24 ister
- [x] Baştan sona test: bot 9 bölümü bitirir; öğretici, mağaza, köprü, yıkım, yangın, meclis, jüri, bölüm açılışı ve kayıt tarayıcıda gerçek girdiyle denendi
- [x] App Store Connect ve AdMob kayıtları, mağaza sayfası, afişler (ayrıntı ve kalanlar: `store/YAYIN.md` → Durum)
- [ ] Kullanıcıda: Apple secret'ları, TestFlight, gerçek cihazda deneme, App Store gönderimi

## Tasarım

### Simülasyon (`city.ts`, saf mantık, DOM/three yok, saniyede 1 tick)
- Yapılar belediyeye bağlı yola komşu olmalı (`free` olanlar hariç). Denizin üstüne çizilen yol köprü olur.
- Enerji/su arz-talep oranı bütün kentin verimini etkiler. Hizmetler yarıçapla kapsar.
- Konut memnuniyeti (0-100): taban 50; enerji, su, iş, alışveriş, yeşil, okul, sağlık, kültür, ulaşım, deniz manzarası (+);
  kirlilik, tıkanıklık, yüksek vergi (−). Kırılımı bilgi panelinde göster.
- Nüfus, kapasite × memnuniyete doğru yavaşça kayar. Ev → apartman (okul + park, ≥62) → kule (sağlık + kültür + ulaşım, ≥76).
  Bina panelinde "kat izni" ile oyuncu yükselmeyi sınırlayabilir.
- Trafik: iş yerlerinden yollara çok kaynaklı BFS; her evin yükü en kısa yola eklenir. Yol/bulvar kapasitesi aşılırsa sıkışır.
  Durak ve vapur yükü azaltır.
- Gelir: vergi (3 kademe) + dolu işler + turizm − bakım. Turizm kentin memnuniyetiyle çarpılır.
- Elektrik ya da su yeni eve yetmiyorsa arayüz ev kurdurmaz, eksik yapıyı önerir (`starved`, `advice.ts`): açık bütün kente bölündüğü için yalnız ev kuran oyuncunun kenti tümden boşalıyordu.
- Yangın: itfaiye varsa kendiliğinden söner, yoksa oyuncu dokunarak söndürür.
- Serbest Kent'te üç görev hep açık durur; biten ya da 15 dakikadır bitmeyen görevin yerine kentin hâline göre yenisi gelir (`City.task`).
- Meclis kartları: ~90 saniyede bir iki seçenekli karar (en az 20 kart, TR/EN, esprili).
- Çevrimdışı gelir: en çok 2 saat, %5. Katlanmaz (kullanıcı isteği).
- `advice.ts` danışman: en acil ihtiyacı ve önerileri verir; "Önerilen" sekmesi ve sol üstteki satır bunu kullanır.

### Jüri (oyunun imzası)
Bölüm hedefleri bitince "Jüriyi çağır": üç emu 10 üzerinden puan verir, en zayıf noktaya göre yorum yapar.
Prof. Beton (ekonomi, yoğunluk), Yeşim (yeşil, temiz hava, kıyı), Kaptan Nüket (trafik, ulaşım, hizmet erişimi).
Ortalama ≥5 / 7 / 8,5 → 1 / 2 / 3 yıldız. Yıldızlar sonraki bölümü açar (`need`).

### Görsellik
- Yumuşak, oyuncak gibi low-poly. Modeller kodla üretilir: köşe renkli birleşik geometri, tür başına `InstancedMesh`.
  Ev ve apartmanlar için en az 3'er çeşit. `glow` köşe özniteliği ile gece yanan pencereler.
- Arazi: karo merkezlerinden yumuşatılmış yükseklik; kıyı kumsala iner, dağlar, ormanlar, mevsim temaları (`theme`).
- Deniz: derinliğe göre renk, kıyı köpüğü, parıltı. Gece-gündüz döngüsü, yağmur/kar, bulut, martı.
- Yaşam: şeritten giden arabalar, kaldırımda yürüyen emular, tekneler, dönen türbinler, dönme dolap, fener ışığı, baca dumanı.
- İnşaat zıplama animasyonu ve toz; hedef bitince havai fişek.
- Kamera: sürükle = gez; basılı tut + sürükle ya da iki parmak = döndür ve eğ, çimdikle = yakınlaş (yol çizerken iki parmak gezdirir; farede sağ tuş). Piksel oranı en çok 2; hedef 60 fps.

### Gelir
- Mağaza: Başkan Üyeliği (aylık ₺49,99 / yıllık ₺449,99 + 3 gün deneme; EmuAstro ile aynı düzen; tek hakkı bölüm arası reklamın çıkmaması; destek altını üyeye de yalnız reklamla gelir, kullanıcı isteği), üç altın paketi. Kalıcı paket yok: aboneliği anlamsız kılar. Üyelik RevenueCat'in `baskan` hakkından okunur (açılışta, öne gelince, yönetimden dönünce). Altın yalnız müşteri kaydındaki işlemlerden verilir (`nonSubscriptionTransactions`); satın alma yanıtındaki işlem no farklı bir numaradır, kullanma. `test/uyelik.test.ts` bunu korur. Ödüllü reklam: destek altını (3 dk arayla, günde 12).
- Bölüm arası reklam: jüriden ya da kentten menüye dönerken, ilk yıldızdan sonra, en sık 4 dakikada bir. Oyunun ortasında reklam çıkmaz.
- Kentin tamamı satın almadan bitirilebilir; denge testi bunu ölçer.

### Arayüz
- **Sade tut** (kullanıcı isteği): altta yalnız Yol · Kur · Mağaza; üstte altın, nüfus+memnuniyet, menü; solda tek hedef ve tek öneri. Yeni düğme eklemeden önce var olan bir yere sığdır.
- Alt bar EmuFit'in kapsülü gibi: ekrandan ayrı buzlu cam, kayan seçim hapı, yaylanan ikon. Bar yerinde sabittir; hiçbir parçası yukarı taşmaz, küçülüp büyümez. Tepsi ve onay kutusu barın üstünde ayrı kart olarak durur.
- Öneriye dokunan oyuncu yalnız yeşil düğmeye basar: `plan.ts` yeri seçer, yer yoksa yolu çizer ya da küçük bir evin yerini önerir. `test/oneri-*.test.ts` bu oyuncunun 9 bölümü bitirdiğini ölçer; öneri ya da denge değişince bozulmamalı.
- Splash EmuAstro sırasıyla: EMU harfleri → altın yay soldan sağa → "— KENT —" → ince yükleme çubuğu.
  Zemin `#073C4D` (native splash ile aynı). Zodyak çarkı yerine ince altın çizgili, yavaş dönen bir kent silueti halkası.
- Renkler: petrol `#073C4D`, altın `#F0A92C`, krem `#FFF4DC`, mercan `#F2715B`, yaprak `#5DB56B`. Yazı: Baloo 2 + Figtree. Emoji ikon kullanma, SVG çiz.
- Yapı kartlarının küçük resimleri oyunun kendi 3D modellerinden üretilir.
- Yerleştirme: hayalet yapı + etki yarıçapı + onay düğmesi; yol parmakla sürüklenerek çizilir. Yıkım, hız, katmanlar (trafik, kirlilik, hizmet).
- Ana menüde arkada canlı kent. Bölüm seçimi, serbest mod, ayarlar (ses, müzik, dil, kalite). İlk bölümde adım adım öğretici.
- Müzik ve efektler WebAudio ile kodda üretilir.

## Yayın
- Aynı kuruluşun `emuastro` deposundaki `.github/workflows/ios-testflight.yml` akışını Capacitor'a uyarla
  (imzasız arşiv + bulut imzalama). Secret'lar: `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `APPLE_TEAM_ID`, `REVENUECAT_IOS_KEY` ve üç AdMob kimliği. Değerlerini kullanıcı girer.
- Önerilen paket kimliği: `com.emukent.app`.
