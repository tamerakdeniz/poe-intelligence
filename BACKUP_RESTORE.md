# Yedek ve geri yükleme

Yedekler ekranından JSON veya JSON.gz alın. Dosya şema sürümü 1, SHA-256 checksum, sahip UUID, karakter ve hesap bilgileri, tüm snapshot ve kayıtları içerir. Ham zlib dosyaları, Supabase kullanıcıları, erişim anahtarları, public paylaşım izni, cache ve hız sınırı sayaçları taşınmaz. Yedek üretim zamanı tarayıcıya indirme başarısını kanıtlamaz.

Aynı sahip kimliğiyle oturum açın. Dosyayı seçin, önizlemede checksum ile sayıları kontrol edin, birleştirmeyi onaylayın. Aynı karakter ve hash tekrar eklenmez, mevcut kayıt UUID korunur. Hatalı işlem geri alınır. Otomatik silme yoktur. 4,1 MB açılmış içerikten büyük dosyalar için bu ekranı kullanmayın. Bu sınırdan önce harici PostgreSQL yedekleri planlayın. Aynı sahip UUID ile boş projeye taşıma için authenticated restore isteği apps/web/app/api/workspace/route.ts içindeki preview ve restore işlemlerini kullanır. Boş arayüzde önce ilk karakteri içe aktarın.

Yerel doğrulama pnpm test ile iki ayrı PGlite veritabanında yapılır. Haftalık bağımsız kopyayı şifreli özel bir dizinde saklayın. GitHub'a veya sohbet uygulamalarına tam yedek göndermeyin.
