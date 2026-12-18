# Güvenlik

Supabase Auth içinde public signup kapatılır. OWNER_IDS ilk izinli UUID'yi belirtir. Çoklu modda virgülle ayrılmış UUID listesi kullanılır. Oturum sunucuda getUser ile doğrulanır. __Host-poe Secure, HttpOnly, SameSite Strict çerezi erişim anahtarı bitince yeniden giriş gerektirir. POST işlemleri APP_ORIGIN ve JSON kontrolü yapar. Oturumdan çıkış çerezi kaldırır. Oyun hesabının yenileme anahtarı yalnızca game_links tablosunda durur ve tarayıcıya dönmez. Paylaşımlı cihazlarda IndexedDB dahil site verilerini temizleyin.

REST ve MCP yalnızca hash olarak saklanan 256 bit bearer anahtarları kullanır. Uygulama doğrudan tarayıcıya veritabanı bağlantısı vermez. PostgreSQL tablo sahibinin RLS atlama yetkisi olduğundan servis sorgularındaki sahip filtreleri kritik önemdedir. Ayrı preview veritabanı kullanın. Service role sadece özel arşiv için sunucuda tutulur. private-imports bucket üzerinde public erişime izin vermeyin.

Girdi sınırları 512 KiB sıkıştırılmış, 4 MiB açılmış XML ve 2 MB normalize veri. DTD, bozuk XML, tekrar eden ID ve aşırı derinlik reddedilir. Bilinmeyen mod satırları metin olarak gösterilir. Yedeklerde checksum kimlik doğrulamaz. Yalnızca güvenilen özel dosyaları geri yükleyin.

Canlı öncesi iki gerçek hesapla izolasyon, oturum, RLS ve anahtar iptali test edin. Sunucu ve proxy loglarında Authorization, Cookie ve istek gövdesini kaydetmeyin. Uygulama yalnızca resmi [GGG geliştirici belgeleri](https://www.pathofexile.com/developer/docs) kapsamındaki OAuth/API uçlarına ve isteğe bağlı build aktarımında izinli `pobb.in` / `pastebin.com` ham paylaşım uçlarına bağlanır.
