# LigArena için isteğe bağlı Supercell bağlantısı

GitHub Pages sürümü varsayılan olarak [ClashKing](https://api.clashk.ing/) verilerini okur. Oyuncunun haftalık grubu kaydedilmemişse yalnızca eldeki lig verilerini gösterir. Alternatif sunucu oyuncu ve grup sorgularını Supercell API üzerinden yapar. Oyun içinde devam eden saldırılar bu API'de sunulmaz.

## Kurulum

1. [Clash of Clans geliştirici portalında](https://developer.clashofclans.com/) sadece bu uygulama için yeni bir anahtar oluştur. Sabit çıkış IP adresin varsa onu kullan. Cloudflare Workers üzerinde sabit çıkış adresin yoksa isteğe bağlı [RoyaleAPI geçidi](https://docs.royaleapi.com/proxy) kullanılabilir. Bu durumda portalda geçidin belgelerindeki IP adresini tanımla. Bu seçenek anahtarını ve sorgularını RoyaleAPI'ye iletir.
2. Cloudflare Workers panelinde bir Worker oluştur. Düzenleyiciye [worker.mjs](./worker.mjs) içeriğini yerleştir. Ayarlarda **COC_TOKEN** adlı bir gizli değişken oluştur ve anahtarı yalnızca oraya kaydet. GitHub'a, siteye veya sohbete anahtar yazma.
3. Yalnızca geçit seçeneğinde **USE_ROYALEAPI** değişkenine küçük harflerle `yes` değerini ver. Varsayılan bağlantı doğrudan Supercell'e gider. Sorguları ve kotayı korumak için sunucunda istek sınırı uygula. Tarayıcı kökeni kontrolü tek başına kimlik doğrulaması sağlamaz.
4. Worker'ı yayınla. LigArena'da dişli simgesini aç, **Supercell sunucu bağlantısı** altında Worker'ın HTTPS adresini gir ve kaydet. Bu tercih yalnızca bu tarayıcıda saklanır. Varsayılan kaynağa dönmek için adresi temizle.

Sunucu yalnızca oyuncu etiketi alır. İlgili hafta ve grup kimliğini oyuncu profilinden okuyup grup üyelerini ve izin verilen savaş sonuçlarını döndürür. Oyuncunun kayıtlı olduğu bir turnuva bulunmazsa grup boş kalır. Bir bağlantı hatasında arayüz açık kaynağa döner.
