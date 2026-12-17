# Dağıtım

1. Özel GitHub deposuna göndermeden önce git status ve git check-ignore fixtures/wynxus-pob-import.txt komutlarıyla özel dosyaları kontrol edin. CI test, lint, derleme ve bağımlılık denetimi yapar.
2. Ayrı Supabase projelerinde [migration](DATABASE.md) çalıştırın. Auth kullanıcı kaydını kapatın, kullanıcıyı yönetim ekranında oluşturun ve UUID değerini OWNER_IDS içine ekleyin.
3. [Vercel](https://vercel.com/docs) Git bağlantısında Next.js projesinin kökünü apps/web seçin. Workspace kilit dosyasının erişilebilir olduğundan emin olun. Node 24 kullanın. Önizleme ve üretim ortamlarını ayırın.
4. apps/web/.env.example şablonuna göre APP_ORIGIN, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, OWNER_IDS ve DATABASE_URL değerlerini sağlayıcı ortamına girin. MIGRATION_URL yalnızca CLI içindir. APP_ORIGIN sondaki eğik çizgi olmadan gerçek HTTPS origin olmalı. Preview için ayrı sabit adres kullanın. Yerel fixture modunda .env dosyası gerekmez.
5. İlk dağıtımda tüm isteğe bağlı özellikleri kapalı tutun. Login, logout, gerçek bir import, erişim iptali, özel özet ve güvenli yedek testlerini yapın. ENABLE_RAW_IMPORT_STORAGE için private-imports adlı kapalı bucket ve SUPABASE_SERVICE_ROLE_KEY gerekir.
6. Üretim alan adı poe.tamerakdeniz.com için Vercel alan adı doğrulamasını başlatmadan önce sahibin onayını alın. Yalnızca Vercel'in proje için verdiği DNS kayıtlarını uygulayın. TLS ve APP_ORIGIN değerini doğrulayın.
7. İsteğe bağlı piyasa için MARKET_CONTACT ve ENABLE_MARKET_WATCHLIST ayarlayın. Günlük zamanlama istenirse apps/web/vercel.cron.example.json dosyasını vercel.json olarak kullanın, CRON_SECRET ve ENABLE_SCHEDULES tanımlayın. [Cron kotalarını](https://vercel.com/docs/cron-jobs/usage-and-pricing) kontrol edin. Varsayılan olarak zamanlama kaydı yoktur.

Kod geri alma için önceki Vercel dağıtımına dönün. Şema geriye uyumlu değilse eski veritabanını ayrı bağlantıyla açın. Preview ortamında üretim sırlarını kullanmayın.
