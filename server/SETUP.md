# LigArena • Haftalık lig verileri

GitHub Pages arayüzü, LigArena projesindeki `ranked` adlı Supabase Edge Function üzerinden oyuncu ve grup sorgularını yapar. Sunucu kodu [ranked.ts](./ranked.ts) dosyasındadır. Uygulama herkese açık oyun verileri için tasarlanmıştır. Web uygulamasındaki Supabase yayın anahtarı gizli değildir. Oyuncu sorgularında sunucu, önbelleğe ve oyun servisine erişmeden önce oturumun geçerliliğini veritabanından doğrular. Klan yönetimi için ayrıca ana yönetici ya da yardımcı yetkisi gerekir.

## Yönetici bağlantısı

1. [Clash of Clans geliştirici hesabında](https://developer.clashofclans.com/#/account) bu uygulamaya özel bir API anahtarı oluştur.
2. [RoyaleAPI sabit IP hizmetini](https://docs.royaleapi.com/proxy) kullanacaksan izin verilen adresi belgelerdeki değerle sınırla. Bu yöntem API anahtarını ve oyuncu sorgularını RoyaleAPI üzerinden Supercell’e iletir. Aralık 2026 için adres `45.79.218.79`.
3. [Edge Function Secrets](https://supabase.com/dashboard/project/_/functions/secrets) ekranında LigArena projesini seç. `COC_ROYALEAPI_TOKEN` adıyla yeni bir gizli ayar oluştur. Değer alanına yalnızca anahtarı yapıştırıp kaydet. Sohbete, GitHub’a ve oyuncu arama alanına anahtar yazma.
4. Sabit çıkış IP’si olan bir sunucuda doğrudan Supercell’e bağlanmak istersen geçit anahtarını kaldır ve `COC_TOKEN` kullan. Bu yöntemde kendi çıkış IP adresini tanımlaman gerekir.

Anahtar tanımlanmadığında yalnızca herkese açık ClashKing verileri denenir. Benzer liglerin veya başka haftaların sıralamaları kullanılamaz. Bağlantı, etkin grubu ve kaynağın izin verdiği savaş sonuçlarını okur. Başlamış bir saldırıyı canlı izleyemez.

## Veri doğrulaması

Her oyuncu seçildiğinde sunucu aktif grubu ve turnuvayı tekrar doğrular. Grup veya sezon değişmişse farklı bir oyuncunun kayıtlarını göstermez. Sunucu aynı yanıtı sekiz saniyeye kadar bellekte tutabilir. Tarayıcı sayfa görünürken varsayılan olarak 15 saniye aralıklarla kontrol eder. Trafiği Supabase projesinin kullanım ekranından izle. Sunucudaki istek sınırı çalışan işlem başınadır.

`node --test server/league.test.cjs` komutu hesaplama ve grup doğrulama testlerini çalıştırır.

## Üyelik ve klan yönetimi

İlk kurulumda `arena.sql` özel şemayı ve yalnızca sunucu rolüne açık işlevi kurar. Ana yönetici hesabı ve yardımcı paneli için bcrypt doğrulayıcıları özel ortamda bir kez tanımlanır. Gizli bilgileri depoya koymayın. Ardından `club.ts` dosyasını `club` olarak dağıtın. İşlev, yayın anahtarını ve kendi uygulama oturumunu doğrular. Proje adresi ve izinli köken dağıtımla eşleşmelidir.

- E-posta bir giriş adıdır. Posta kutusu doğrulaması yapılmaz. Üyelik Supabase Auth kullanıcılarından ayrıdır. Kayıt ve parola değişimi tek kullanımlık bir kurtarma kodu verir.
- Her hesap aynı anda bir etkin oturum kullanır. Oturum anahtarı sayfanın belleğinde tutulur. Çıkış, parola değişimi veya yeni giriş önceki anahtarı geçersiz kılar.
- Görünür sekmede 45 saniyede bir durum sinyali gönderilir. 100 saniye içinde yeni sinyal gelmezse üye çevrimdışı gösterilir. Ölçülen süre yaklaşık site kullanım süresidir.
- Ana yönetici yardımcı parolasını değiştirebilir veya tek bir üyenin panel erişimini kapatabilir. Kadrolar klan başına tek ortak taslaktır. Çakışan kayıtlar eski taslağın üzerine yazamaz.
- Güncel savaş ve lig sorguları Supercell bağlantısını kullanır. Savaş günlüğü açık klanların geçmiş maçları ve lig sezonları için ClashKing arşivine yalnızca klan etiketi ve gerekiyorsa sezon gönderilir. Üyelik bilgileri ve oyun anahtarı arşive iletilmez.
- Oyuncunun aldığı yıldız, kendi saldırılarının toplamıdır. Verdiği yıldız, her savaşta köyüne yapılan en iyi rakip saldırısının yıldızlarının toplamıdır. Grup tablosu galibiyet başına 10 bonus yıldız içerir. Hazırlık aşaması kaçan hak olarak sayılmaz.

Yerel testler için `node --test server/*.test.cjs` çalıştırın.

## Hesap ve erişim

Normal üyelerin kayıtları, toplu üye listesinden ayrı tutulur. Üyeler **Hesabım** üzerinden oyuncu ve klan etiketlerini kaydedebilir. Son altı başarılı oyuncu sorgusu, en fazla 50 favori ve yenileme ayarı hesapla eşitlenir. Oturum kapatıldığında arama alanları kapanır ve sonuçlar temizlenir. Yardımcı erişimi için kişisel üyelikten sonra **Hesabım → Erişim kodu** kullanılır. Ana yönetici, üyelerin oturumlarını sonlandırabilir. Üye parolaları ve kurtarma kodları okunamaz.

Lig sonuçlarındaki son savaş kartı yalnızca tamamlanmış ve ayrıntıları bulunan maçları dikkate alır. Hazırlıklar ve devam eden maçlar bu kartın yerini almaz.

## Analiz ve paket yetkileri

Mevcut kurulumda ana yönetici oluşturulduktan sonra bir kez `plus.sql` uygulanır. Ardından `club.ts` ve `ranked.ts` dağıtılır. Oturum, rol ve paket süresi sunucuda denetlenir. Yönetici ve yardımcısı analizleri kullanabilir. Ödeme yönetimi mevcut tek ana yöneticinin kullanıcı kimliğine sabitlenir. Satış yetkisi istemciden değiştirilemez. IBAN yalnızca açık talep süresince özel tabloda tutulur. Havale doğrulaması elle yapılır.

Satış varsayılan olarak kapalıdır. GitHub Pages alanları mağaza yapılandırmasında kabul edilmez. Canlı satış öncesi Supercell'in onayı, uygun barındırma, satıcı bilgileri, sözleşmeler ve veri koruma hazırlığı gerekir. Yeni alan adını iki Edge Function izin listesine ve varsa yönlendirmelere ekleyin. Yalnızca bu hazırlıklar tamamlandığında özel arena.store kaydında host ve enabled ayarlarını değiştirin. İlgili alan adını test edin. Gizli anahtarları ve banka bilgilerini depoya eklemeyin.

Testler için `node --test server/*.test.cjs` çalıştırın. Yalıtılmış veritabanı testi için geliştirme ortamında @electric-sql/pglite kurulu iken `node server/portal.test.mjs` çalıştırın. Gerçek hesap veya banka işlemi kullanılmaz.

## Üye takibi

`plus.sql` sonrasında `activity.sql` bir kez uygulanır. Ardından club ve ranked işlevleri birlikte güncellenir. İlk ölçümden itibaren geçerli oturumla istenen lig verileri ve izinli panel sorguları sayılır. Arka plandaki liste yenilemeleri de istektir. Bir toplu sorgu için tek kayıt sayılır. Sayaç oyun sağlayıcısına iletilen istek sayısını veya tıklama sayısını ölçmez. Her işlem türünün son saati, günlük ve toplam adedi tutulur. Gün İstanbul saatine göre değişir.

Ana yönetici dışındaki hesaplar için yasaklama oturumu anında geçersiz kılar. Yasak kaldırıldığında yeniden giriş gerekir. Silme için ana yöneticinin parolası ve hedef e-posta gerekir. Açık veya onaylı ödeme geçmişi olan hesapların silinmesi engellenir. Kişisel veriler ile istek sayaçları silinir. Ortak klan kayıtları ve paylaşılmış düzenler korunur.

## Haftalık savunma düzenleri
activity.sql sonrasında defense.sql uygulanır. defense.ts ayrı bir defense Edge Function olarak çalışır. LigArena oturumu ve roller her çağrıda la_defense içinde doğrulanır. Doğrudan tablo erişimi kapalıdır. Yönetici ve yardımcı düzen ekleyebilir. Görüntüler yüklenmeden önce tarayıcıda JPEG olarak yeniden kodlanır. En fazla 350 kayıt saklanır. 35 günden eski kayıtlar sonraki kayıtta temizlenir. Supercell API köy görseli sağlamadığı için eşleşmeler yönetici beyanıdır.

## Grup analizi ve anti-meta
ranked.ts, haftalık grup yanıtındaki mevcut düzen alanlarını kontrol eder. Açık bir düzen kimliği, oyun bağlantısı veya izinli görsel yoksa eşleşme döndürmez. Oyuncu istatistiklerinden konum çıkarılmaz. Yönetici paylaşımları ve taktik şemalar ayrı gösterilir.

defense.ts üzerinden yetkili katalog sorgusu, ClashCodes BB kategori sayfasından en fazla dört açık kaynak sayfasını kontrol eder. Dış isteğe oyuncu veya oturum bilgisi eklenmez. Erişilebilen oyun bağlantıları aynı BB seviyesiyle sınırlandırılır. Başarılı sonuçlar çalışan sunucu örneğinde altı saate kadar tutulur. Kaynak erişilemezse sınırlı bir BB 18/19 seçkisi kullanılabilir. Oyunun bağlantıları zamanla geçersiz kılabileceği unutulmamalıdır.

Atölye açıldığında ve görünürken 15 dakikada bir aktif grubun haftalık saldırı kayıtlarını işler. Atölye kapalıyken oyuncu sorgusu yapılmaz. Örnek sayısı kullanıcı seçimine göre ilk 10, 25, 50 veya 100 oyuncudur. Plan adresinde yalnızca BB seviyesi, strateji ve varyasyon bulunur. Oyun tarafından kaydedilen bir yerleşim kimliği olmadan içe aktarma bağlantısı oluşturulamaz.

## Katalog taraması
Önce research.sql uygulanır. Başka projeye kurulumda yalnız ilgili projenin Edge adresi kullanılmalıdır. defense.ts dağıtıldıktan sonra arena.research_start(19) ve arena.research_start(18) ayrı çalıştırılır. arena.research_queue içinde finished ve found sonuçları doğrulandıktan sonra research_cron.sql uygulanır. İki görev UTC saatiyle üç saat aralıklı çalışır. Her seviye altı saatte bir taranır. Durdurmak için cron.unschedule fonksiyonuna la-defenses-bb18 ve la-defenses-bb19 adlarını ayrı verin.

Tarama anahtarı tek kullanımlıktır ve 90 saniye geçerlidir. Dış kaynağa yalnızca sabit alan adı ve düzen sayfası yolu iletilir. Yedi günden eski kayıtlar sunulmaz. Hatalı taramalar önceki başarılı kaydı ezmez. Grubun saldırı örüntüsü her açılışta yeniden hesaplanır. Son iki eşit örnek arasında en az 15 yüzde puan artan tür son örneğin en az yüzde 60'ına ulaşırsa otomatik öneri buna uyarlanır. Her örnekte 20–100 geçerli maç bulunması gerekir.
