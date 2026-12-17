# Uygulama

Next.js App Router tek sunucu olarak çalışır. Tarayıcı TanStack Query ile özetleri okur. IndexedDB son başarılı özetleri ve açılmış ayrıntıları sahip kimliğine göre saklar. Kimlik doğrulanıp SQL erişilemezse eski veriler salt okunur açılır. Tam bağlantı kesintisinde yeni oturum açılamaz. Grafikler ve ayrıntılar dinamik yüklenir.

PoB 2 formatı 0_1 desteklenir. Base64URL → zlib → UTF-8 → saxes → Zod işlemi sunucudadır. ItemSet ve SkillSet anahtarları ID, Tree.activeSpec ise birden başlayan sıra numarasıdır. Slot ID 0 boştur. Silah seti, alternatif setler, kullanılmamış tanımlar ve pasif socket ayrı tutulur. Aynı stat adı tekrarlanırsa son değer kullanılır. Reserved Spirit eksikse toplamdan serbest Spirit çıkarılır. Magic eşyalarda ayrı taban adı verilmediğinde taban bilinmez. PoB gösterge değerleri hesaplama motoru çalıştırılmadan alınır.

İsim, lig, platform ve hesap elle belirlenir. Her snapshot kendi hash, zaman, kaynak, sürüm ve karakter bağını taşır. Program kontrollü, sıralı anahtarlarla JSON hash üretir. Dizilerin sırası korunur. Özet sorguları payload seçmez. Karşılaştırma iki kaydın gerçek farklarını gösterir. Artış otomatik başarı sayılmaz.

Envanter, görev, para, watchlist, bildirim ve notlar aynı append-only records tablosunda ayrı türlerdir. En son 500 olay arayüzde gösterilir. Envanter CSV sütunları name, category, qty, price, unit ve note olabilir. Para geçmişi birim bazındadır. Farklı birimlerden net servet otomatik hesaplanmaz.

## Sınırlar

Planner importu kullanıcı JSON nesnesini doğrulanmamış plan olarak kaydeder. Ekipman çıkarmaz. Simülatör yalnızca tanınan doğrudan katkıları karşılaştırır. Satış veya parçalama kararı kullanıcıdadır. Eksik ya da koşullu etkileri tam DPS olarak yorumlamayın. Pasif ağacın koordinatları yoktur. İngilizce yerelleştirme, tam shadcn bileşen kütüphanesi, GGG OAuth, otomatik uzak yedek ve sağlayıcı telemetrisi bu sürümde yoktur.
