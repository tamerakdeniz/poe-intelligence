# Kullanım ve limitler

WynxuS testinde tek özet 632, tam normalize JSON 50.991 karakterdir. Bunlar HTTP veya PostgreSQL disk faturası değildir. Dashboard 25 özetle sınırlıdır. Grafikler 50 ölçüm alır. Ekipman farkı için bir ek önceki ölçüm okunur. Tekil ayrıntılar ayrıca getirilir. Recharts yalnızca grafik açılınca yüklenir. Realtime, polling ve otomatik import yoktur.

DB_LIMIT_MB ve WARN_AT sistem ekranını yönetir. Depolama için STORAGE_LIMIT_MB planlama değeridir. Storage ve Vercel sayaçları, CPU, transfer, cache oranı, hata sayısı ve build kullanımı sağlayıcı panelinden izlenmelidir. Ücretlendirilen kullanım uygulamada ölçülmez.

[poe.ninja API](https://poe.ninja/docs/api) üzerinden yalnızca ekonomi ligleri ve aktif hedeflerin kategorileri istenir. Kimlik ve iletişim User-Agent ile gider. TTL en az 12 saattir. ETag, Retry-After, hata gecikmesi ve tek yenileme kilidi kullanılır. Kategori önbelleği sahip ve karaktere bağlıdır. Yeni bir hedef mevcut TTL dolana kadar bekleyebilir. Hedef fiyatı API'nin primary birimiyle girin. Rare fiyat tahmini yapılmaz.
