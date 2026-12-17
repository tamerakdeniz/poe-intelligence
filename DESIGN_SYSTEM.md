# The Ashen Archive
*A Wraeclast Intelligence System · PoE Intelligence*

## Görsel kimlik
Arşivin kimliği, yıpranmış pirinç ve is siyahı üzerine işlenmiş kayıtlar. Karakter portresi sahipliği, hassas göstergeler mevcut durumu, defter düzeni geçmişi anlatır. Ortak dikey menü yerine beş koleksiyon ve seçili koleksiyonun dizini kullanılır.

## Malzeme ve tipografi
- Obsidyen #0b0d0f zemindir. Kömür #15191b ve demir #252727 ikincil yüzeyleri ayırır. İnce pirinç çizgiler, baklava işaretleri ve kesik köşeler bölümleri sınırlar.
- Kemik #e9dfca temel yazı, kül #aaa69e ikincil metin, altın #d6b27b etkileşim, kor #ed7655 ateş ve uyarı, spektral #88c9cd kalkan ve sistem bilgisidir.
- Marcellus başlıklar, Instrument Sans arayüz, IBM Plex Mono teknik veriler. Türkçe için Latin Extended yerel sunulur.
- Özgün mühür ve radyal gravürler SVG, eylem simgeleri Lucide. Slot çizimleri türü temsil eder. Rarity etiketi normalde kemik, magic için mavi, rare için altın, unique için bakır, relic için turkuazdır.
- Yaşam, kalkan, mana ve ruh armaları kaynakları tanımlar. Miktarı bilinmeyen bir maksimuma oranlamayın. Direnç ölçeği 75% referansını ve gerçek sayıları gösterir.

## Yerleşim ve erişim
Geniş ekranda ortalanmış ana alan, yatay dizin ve asimetrik iki sütun. Dar alanda açılır dizin, 2×2 kaynak grubu ve dokunmatik slotlar. Metni yatay taşırmayın. Seçimler hem metin hem şekille belirtilir. Odak halkasını koruyun. Escape ile menüden çıkılır. Sayfa ve seçim girişleri kısa, tek seferlik; azaltılmış hareket tercihinde animasyon kapalıdır. Grafiklerin tablo karşılığını koruyun. Eksik ölçümleri çizgiyle belirtin.

## Doğrulama · 18 Aralık 2026

Playwright ve yerel Chrome ile 20 görünüm 1920, 1440, 1024, 768, 390 ve 360 pikselde açıldı. Sayfa genişliğini aşan görünüm bulunmadı. İlk taramada marka düğmesinin erişilebilir adı ile etiketi arasındaki fark giderildi. İkinci taramada axe-core WCAG 2.0 ve 2.1 A/AA etiketleriyle açık masaüstü durumlarında ihlal bildirmedi. Klavye ile minyon ayrıntısı açma, Escape ile dizini kapatma, odak dönüşü ve mobil navigasyon otomatik testte doğrulandı. Bu kontroller tam WCAG uygunluğu veya fiziksel mobil cihaz testi anlamına gelmez.

| Next.js üretim çıktısı, gzip | Önce | Sonra |
|---|---:|---:|
| Tüm statik JS parçaları | 462.498 B | 465.917 B |
| Sayfa JS parçası | 4.653 B | 6.475 B |
| CSS | 3.894 B | 9.529 B |

Her dosya Node zlib ile ayrı sıkıştırılarak toplandı. Sayfa JS satırı toplam JS içinde yer alır. Toplamlar ilk istekte aktarılan miktarı göstermez. Recharts ve ayrıntılar dinamik yüklenir.

1440 piksel yerel geliştirme sunucusunda tarayıcı Resource Timing transferSize ile portre 41.668 B, minyon görselleri 34.528 B ve altı WOFF2 dosyası 94.504 B ölçüldü. Ekipman atlası yalnızca o görünümde kullanılır. Isınmış arayüzde 10 yuva seçimi, programatik tıklamadan ikinci requestAnimationFrame çağrısına 28–33 ms sürdü. Bu yerel ölçüm INP veya Lighthouse puanı değildir.

Sürgün koleksiyonunun altı görünümü boyunca üç çalışma alanı isteği gözlendi. Bunlar kimlik, özet geçmişi ve seçili snapshot ayrıntısıdır. The Legion görünüm alanına yaklaştığında üçüncü istek yapılır ve ilgili detay ekranları aynı sorguyu kullanır. Sürekli sorgu yoktur. Canlı servis faturası ölçülmedi.

Özel ekran görüntüleri .local-review dizininde Git dışında saklanır. before.png ve after.png 20 görünümün karşılaştırma sayfalarıdır. full0.png, full2.png, full4.png, full7.png ve full9.png sırasıyla karakter, ekipman, pasifler, geçmiş ve demirhane ekranlarını içerir.
