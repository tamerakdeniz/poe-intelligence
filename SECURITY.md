# Güvenlik

Supabase Auth içinde public signup kapatılır. OWNER_IDS ilk izinli UUID'yi belirtir. Çoklu modda virgülle ayrılmış UUID listesi kullanılır. Oturum sunucuda getUser ile doğrulanır. __Host-poe Secure, HttpOnly, SameSite Strict çerezi erişim anahtarı bitince yeniden giriş gerektirir. POST işlemleri APP_ORIGIN ve JSON kontrolü yapar. Oturumdan çıkış çerezi kaldırır. Oyun hesabının yenileme anahtarı yalnızca game_links tablosunda durur ve tarayıcıya dönmez. Paylaşımlı cihazlarda IndexedDB dahil site verilerini temizleyin.

REST ve MCP yalnızca hash olarak saklanan 256 bit bearer anahtarları kullanır. Uygulama doğrudan tarayıcıya veritabanı bağlantısı vermez. PostgreSQL tablo sahibinin RLS atlama yetkisi olduğundan servis sorgularındaki sahip filtreleri kritik önemdedir. Ayrı preview veritabanı kullanın. Service role anahtarı Auth yönetimi ve özel arşiv için sunucuda tutulur. private-imports bucket üzerinde public erişime izin vermeyin.

Girdi sınırları 512 KiB sıkıştırılmış, 4 MiB açılmış XML ve 2 MB normalize veri. DTD, bozuk XML, tekrar eden ID ve aşırı derinlik reddedilir. Bilinmeyen mod satırları metin olarak gösterilir. Yedeklerde checksum kimlik doğrulamaz. Yalnızca güvenilen özel dosyaları geri yükleyin.

Canlı öncesi iki gerçek hesapla izolasyon, oturum, RLS ve anahtar iptali test edin. Sunucu ve proxy loglarında Authorization, Cookie ve istek gövdesini kaydetmeyin. Uygulama yalnızca resmi [GGG geliştirici belgeleri](https://www.pathofexile.com/developer/docs) kapsamındaki OAuth/API uçlarına ve isteğe bağlı build aktarımında izinli `pobb.in` / `pastebin.com` ham paylaşım uçlarına bağlanır.

## Sunucuya özel tablolar ve 0004 geçişi

Tarayıcı Supabase Data API üzerinden uygulama tablolarına erişmez. Sunucu Auth ile oturumu doğrular ve PostgreSQL bağlantısıyla işlem yapar. Üyelik başvurusu sunucu üzerinden alınır. Başvuruları yalnızca yönetici inceleyebilir. OAuth yönlendirmesi için tarayıcıya o akışın state değeri ve PKCE challenge gönderilir. Veritabanındaki state kayıtları, PKCE verifier ve oyun erişim ve yenileme anahtarları istemciye açılmaz.

0004, access_requests, oauth_states ve game_links için RLS ve tüm normal rolleri engelleyen kısıtlayıcı server_only politikasını tanımlar. Sekiz diğer tabloda izin veren politika bulunmaması kasıtlıdır. PUBLIC, anon ve authenticated rollerinin mevcut 11 tablodaki yetkileri kaldırılır. postgres tarafından public şemasında oluşturulan yeni tablolara iki API rolü otomatik yetki almaz. Yeni tablolarda ayrıca RLS açın. Yeni fonksiyonların EXECUTE ve dizilerin USAGE izinlerini ayrıca inceleyin. Tablo sahibi ve BYPASSRLS rolleri için uygulamada yetkilendirme kontrolü zorunludur. service_role anahtarı yalnızca sunucuda Auth yönetimi ve özel arşiv işlemleri için kullanılmalıdır.

1. Üretim onayından önce `pnpm test`, `pnpm typecheck` ve `pnpm lint` çalıştırın. Rol testleri sadece bellek içindeki sentetik veride yazma ve TRUNCATE dener.
2. Hedef projeyi, postgres bağlantısını ve Drizzle geçmişinin 0000–0003 dosyalarıyla eşleştiğini kontrol edin. Snapshot, karakter, hesap, bağlantı, başvuru ve OAuth kayıtlarını satır sayıları ve sıralı içerik özetleriyle karşılaştırın. Ham kayıtları loglamayın.
3. Onaydan sonra yalnızca bekleyen 0004 geçişini Drizzle ile tek transaction içinde uygulayın. Kilit zaman aşımında işlemi geri alın ve yoğunluk azaldığında tekrar deneyin. Kesinti halinde RLS'yi kapatmadan sunucu bağlantı rolünü ve yetkilerini inceleyin. Gerekirse yalnızca gereken sunucu rolüne yönelik düzeltme migration'ı hazırlayın.
4. Security Advisor'da rls_disabled_in_public bulgularının kalktığını, iki API rolünün tablo ve sütun yetkilerinin olmadığını ve yayınlanabilir anahtarla REST sorgularının engellendiğini doğrulayın. Üretimde yazma veya silme denemeyin. Uygulamanın kendi API'sini ayrıca test edin.
