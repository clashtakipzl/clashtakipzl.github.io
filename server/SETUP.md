# LigArena • Haftalık lig verileri

GitHub Pages arayüzü, LigArena projesindeki `ranked` adlı Supabase Edge Function üzerinden oyuncu ve grup sorgularını yapar. Sunucu kodu [ranked.ts](./ranked.ts) dosyasındadır. Uygulama herkese açık oyun verileri için tasarlanmıştır. Web uygulamasındaki Supabase yayın anahtarı gizli değildir. Veritabanı tablosu kullanılmaz.

## Yönetici bağlantısı

1. [Clash of Clans geliştirici hesabında](https://developer.clashofclans.com/#/account) bu uygulamaya özel bir API anahtarı oluştur.
2. [RoyaleAPI sabit IP hizmetini](https://docs.royaleapi.com/proxy) kullanacaksan izin verilen adresi belgelerdeki değerle sınırla. Bu yöntem API anahtarını ve oyuncu sorgularını RoyaleAPI üzerinden Supercell’e iletir. Aralık 2026 için adres `45.79.218.79`.
3. [Edge Function Secrets](https://supabase.com/dashboard/project/_/functions/secrets) ekranında LigArena projesini seç. `COC_ROYALEAPI_TOKEN` adıyla yeni bir gizli ayar oluştur. Değer alanına yalnızca anahtarı yapıştırıp kaydet. Sohbete, GitHub’a ve oyuncu arama alanına anahtar yazma.
4. Sabit çıkış IP’si olan bir sunucuda doğrudan Supercell’e bağlanmak istersen geçit anahtarını kaldır ve `COC_TOKEN` kullan. Bu yöntemde kendi çıkış IP adresini tanımlaman gerekir.

Anahtar tanımlanmadığında yalnızca herkese açık ClashKing verileri denenir. Benzer liglerin veya başka haftaların sıralamaları kullanılamaz. Bağlantı, etkin grubu ve kaynağın izin verdiği savaş sonuçlarını okur. Başlamış bir saldırıyı canlı izleyemez.

## Veri doğrulaması

Her oyuncu seçildiğinde sunucu aktif grubu ve turnuvayı tekrar doğrular. Grup veya sezon değişmişse farklı bir oyuncunun kayıtlarını göstermez. Sunucu aynı yanıtı sekiz saniyeye kadar bellekte tutabilir. Tarayıcı sayfa görünürken varsayılan olarak 15 saniye aralıklarla kontrol eder. Trafiği Supabase projesinin kullanım ekranından izle. Sunucudaki istek sınırı çalışan işlem başınadır.

`node --test server/league.test.cjs` komutu hesaplama ve grup doğrulama testlerini çalıştırır.
