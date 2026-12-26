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
- [x] `src/sim/maps.ts` 9 bölüm (üçer aşama) + serbest mod, hedefler, arazi üretimi (haritalar `grow` ile büyür, kenarı 47-72 karo (kullanıcı isteği: arazi iki katına çıktı); eski kayıtlar `City.moved` ile taşınır)
- [x] `src/i18n.ts` TR/EN
- [x] `src/sim/city.ts` simülasyon, `cards.ts` 40 meclis kartı, `jury.ts`; testler: `test/bot.ts` her bölümü baştan sona oynar (denge için)
- [x] `src/gfx/*` sahne (`stage.ts`), 50+ model (`models.ts`), arazi/deniz (`world.ts`), yollar, ajanlar, efektler. Denemek için `dev/gallery.html` ve `dev/scene.html`
- [x] `src/ui/*`, `index.html`, `src/main.ts`, `src/game.ts` (döngü), `src/audio.ts` (kodla müzik/efekt), `src/store.ts` (kayıt), `src/badges.ts` (32 rozet), `src/seviye.ts` (başkanlık seviyesi ve günün işleri), öğretici. Menü arkasındaki kent `src/demo.json`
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
  Durak ve vapur yükü azaltır. Metro ve vapur (`hub`) merkeze giden yolcuyu üstlenir: büyük haritada herkes tek belediyeye aktığı için bulvarlar bile tıkanıyordu; yollar yetmeyince öneri metroyu gösterir.
- Gelir: vergi (3 kademe) + dolu işler + turizm − bakım. Turizm kentin memnuniyetiyle çarpılır.
- Elektrik ya da su yeni eve yetmiyorsa arayüz ev kurdurmaz, eksik yapıyı önerir (`starved`, `advice.ts`): açık bütün kente bölündüğü için yalnız ev kuran oyuncunun kenti tümden boşalıyordu.
- **Oyun kısa sürmesin** (kullanıcı isteği: süreklilik, adım adım ilerleme). Her bölüm aynı kentte üç aşamadır (`MapDef.goals` + `more`); jüri her aşamayı kapatır, sonra `City.advance()`. Üçüncüden sonra `endless`: Serbest Kent gibi bitmeyen görevler. Hız en çok ×2.
- Geliştirme: konut dışı yapılar 3. seviyeye çıkar (`UP_GAIN`, `UP_KEEP`, `upgrade`); 2. aşamada bir, 3. aşamada iki kademe açılır (Serbest'te 120 ve 400 nüfus). Süsü `rutbe*` modelleri.
- Başlangıç altını bilerek az (ilk kent 750; kullanıcı isteği). Liman ve Yayla 2.600'ün altına inmemeli: limanda hazır fabrikaların gideri, yaylada ilk görevdeki iki güneş tarlası azını yutuyor.
- Altın bol olmasın (kullanıcı isteği): fiyatlar %15-25 arttı; reklam, görev, seviye ve günün işi altını yaklaşık yarıya indi. Küçük kentte öneri kasayı parka harcatmaz, yoksa iflas desteği bedava para oluyor.
- Kent kendi çevresini yapılarla kapatırsa yol önerisi bir evin ya da parkın içinden geçit açar (`plan.ts` `lay`, `inWay`); yoksa öneri "yer yok" deyip kilitleniyordu.
- Zorluk (kullanıcı isteği: 15 dakikada 2. aşamaya geçiliyordu): aşama nüfusları ve sonraki aşamaların fiyat artışı yükseltildi. Yalnız öneriye uyan oyuncu dokuz bölümü yaklaşık 11 saatte bitirir (×1).
- Arsa değeri: fiyatlar kentin en yüksek nüfusuyla artar, en çok 8 kat (`landValue`); ilk aşamada tavan %25. Tavan %50 ve üstünde birikim yapmayan oyuncu ilk aşamada takıldı. Fiyatı hep `c.price(id)` ile oku, `DEF[id].cost` ile değil.
- Başkanlık seviyesi (`seviye.ts`): bütün kentlerde ortak tecrübe; her seviye altın ve kalıcı %1 gelir (en çok %30). Günün üç işi 2. seviyede açılır, her yedinci tam gün büyük sandık; gün kaçırmanın cezası yok.
- Yangın: itfaiye varsa kendiliğinden söner, yoksa oyuncu dokunarak söndürür.
- Serbest Kent'te üç görev hep açık durur; biten ya da 15 dakikadır bitmeyen görevin yerine kentin hâline göre yenisi gelir (`City.task`).
- Meclis kartları: ~90 saniyede bir iki seçenekli karar (en az 20 kart, TR/EN, esprili).
- Çevrimdışı gelir: en çok 2 saat, %5; üyede 8 saate kadar, 2 saatten sonrası %2 (düz %5 altını iki katına çıkarıyordu). Reklamla katlanmaz (kullanıcı isteği).
- `advice.ts` danışman: en acil ihtiyacı ve önerileri verir; "Önerilen" sekmesi ve sol üstteki satır bunu kullanır.

### Jüri (oyunun imzası)
Aşama hedefleri bitince "Jüriyi çağır": üç emu 10 üzerinden puan verir, en zayıf noktaya göre yorum yapar.
Prof. Beton (ekonomi, yoğunluk), Yeşim (yeşil, temiz hava, kıyı), Kaptan Nüket (trafik, ulaşım, hizmet erişimi).
Geçme notu aşamaya göre 5 / 6 / 6,5 (`PASS`); geçilen her aşama bir yıldız. Yıldızlar sonraki bölümü açar (`need`).

### Görsellik
- Yumuşak, oyuncak gibi low-poly. Modeller kodla üretilir: köşe renkli birleşik geometri, tür başına `InstancedMesh`.
  Ev ve apartmanlar için en az 3'er çeşit. `glow` köşe özniteliği ile gece yanan pencereler.
- Arazi: karo merkezlerinden yumuşatılmış yükseklik; kıyı kumsala iner, dağlar, ormanlar, mevsim temaları (`theme`).
- Deniz: derinliğe göre renk, kıyı köpüğü, parıltı. Gece-gündüz döngüsü, yağmur/kar, bulut, martı.
- Yaşam: şeritten giden arabalar, kaldırımda yürüyen emular, tekneler, dönen türbinler, dönme dolap, fener ışığı, baca dumanı.
- Gölge yöntemi açılışta sınanır (`gfx/shadow.ts`): iOS simülatöründe donanımlı karşılaştırma bütün kenti gölgede gösteriyordu; çalışmazsa yedek yönteme geçer. `Stage.shaded()` ile simülatör denetimi de ölçer.
- İnşaat zıplama animasyonu ve toz; hedef bitince havai fişek.
- Kamera: sürükle = gez; basılı tut + sürükle ya da iki parmak = döndür ve eğ, çimdikle = yakınlaş (yol çizerken iki parmak gezdirir; farede sağ tuş). Piksel oranı en çok 2; hedef 60 fps.

### Gelir
- Mağaza: Başkan Üyeliği (aylık ₺49,99 / yıllık ₺449,99 + 3 gün deneme; EmuAstro ile aynı düzen; destek altını üyeye de yalnız reklamla gelir, kullanıcı isteği), üç altın paketi. Kalıcı paket yok: aboneliği anlamsız kılar. Üyelik RevenueCat'in `baskan` hakkından okunur (açılışta, öne gelince, yönetimden dönünce). Altın yalnız müşteri kaydındaki işlemlerden verilir (`nonSubscriptionTransactions`); satın alma yanıtındaki işlem no farklı bir numaradır, kullanma. `test/uyelik.test.ts` bunu korur. Ödüllü reklam: destek altını (3 dk arayla, günde 12; en az 120, kentin bir dakikalık kazancı, en çok 3.000).
- Üyelik hakları (kullanıcı onayladı): altın kubbeli belediye (`Stage.regal`, `belediyealtin`), beş özel süs (`Def.vip`; güç vermez, geliri yok), iki ek serbest kent (`MapDef.vip`: `serbest2`, `serbest3`), 8 saate kadar çevrimdışı gelir, bölüm arası reklam yok. Üyelik bitince kurulan süs ve başlanmış kent kalır, yenisi açılmaz. `test/uyehak.test.ts` korur.
- Bölüm arası reklam: jüriden ya da kentten menüye dönerken, ilk yıldızdan sonra, en sık 4 dakikada bir. Oyunun ortasında reklam çıkmaz.
- Kentin tamamı satın almadan bitirilebilir; denge testi bunu ölçer.

### Arayüz
- **Sade tut** (kullanıcı isteği): altta yalnız Yol · Kur · Mağaza; üstte altın, nüfus+memnuniyet, menü; solda tek hedef ve tek öneri. Yeni düğme eklemeden önce var olan bir yere sığdır.
- Alt bar EmuFit'in kapsülü gibi: ekrandan ayrı buzlu cam, kayan seçim hapı, yaylanan ikon. Bar yerinde sabittir; hiçbir parçası yukarı taşmaz, küçülüp büyümez. Tepsi ve onay kutusu barın üstünde ayrı kart olarak durur.
- Öneriye dokunan oyuncu yalnız yeşil düğmeye basar: `plan.ts` yeri seçer, yer yoksa yolu çizer ya da küçük bir evin yerini önerir. `test/oneri-*.test.ts` bu oyuncunun 9 bölümü üç aşamasıyla bitirdiğini ölçer; öneri ya da denge değişince bozulmamalı.
- Görev sayfası (`goalPage`, `menu.ts`): bölüme girerken ve aşama atlayınca açılır; harita, yıldızlar, her görev resmi ve ödülüyle ayrı satırda.
- Splash EmuAstro sırasıyla: EMU harfleri → altın yay soldan sağa → "— KENT —" → ince yükleme çubuğu.
  Zemin `#073C4D` (native splash ile aynı). Zodyak çarkı yerine ince altın çizgili, yavaş dönen bir kent silueti halkası.
- Renkler: petrol `#073C4D`, altın `#F0A92C`, krem `#FFF4DC`, mercan `#F2715B`, yaprak `#5DB56B`. Yazı: Baloo 2 + Figtree. Emoji ikon kullanma, SVG çiz.
- Kurulu yapı ücretsiz taşınır (kullanıcı isteği): panelde "Taşı" (`City.move`); oturanlar, seviye ve kat izni korunur. Belediye ve yanan yapı taşınmaz, oyun nedenini söyler.
- Yıkım da yol gibi sürüklenerek seçilir (kullanıcı isteği): seçilenler kırmızı görünür, toplam iade yazar, kırmızı düğme hepsini birden yıkar (`City.raze`); seçili olana dokunmak onu çıkarır.
- Kur menüsünde bütün yapılar görünür (kullanıcı isteği): açılmamış olan soluk ve kilitlidir, kaç nüfusta açılacağı yazar; açıklar önde, kilitliler açılma sırasıyla.
- Yapı kartlarının küçük resimleri oyunun kendi 3D modellerinden üretilir.
- Oyuncu kurmadan önce ne kazanacağını görür (kullanıcı isteği): kartta her yapının tek ana kazancı (kişi, altın/sn, elektrik, su, mutluluk, turizm), onay kutusunda hepsi; hesap `sim/gain.ts` (`earns`, `idle`), `City.measure` değişirse birlikte değişir.
- Yerleştirme: hayalet yapı + etki yarıçapı + onay düğmesi; yol parmakla sürüklenerek çizilir. Yıkım, hız, katmanlar (trafik, kirlilik, hizmet).
- Ana menüde arkada canlı kent. Bölüm seçimi, serbest mod, ayarlar (ses, müzik, dil, kalite). İlk bölümde adım adım öğretici.
- Sesler gerçek kayıttır, müzik gerçek çalgıyla çalınır: `public/ses`, üretimi `dev/ses/kent.py`, kaynaklar `dev/ses/KAYNAK.md`. Kodla sentez ses üretme.

## Yayın
- Yükleme **Codemagic** ile (`codemagic.yaml`; kullanıcı isteği, EmuTamir ile aynı düzen). GitHub'daki `ios-testflight.yml` yedekte durur, kullanılmaz.
- Aynı kuruluşun `emuastro` deposundaki `.github/workflows/ios-testflight.yml` akışını Capacitor'a uyarla
  (imzasız arşiv + bulut imzalama). Secret'lar: `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `APPLE_TEAM_ID`, `REVENUECAT_IOS_KEY` ve üç AdMob kimliği. Değerlerini kullanıcı girer.
- Önerilen paket kimliği: `com.emukent.app`.
