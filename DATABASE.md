# PostgreSQL

[Supabase bağlantı kılavuzu](https://supabase.com/docs/guides/database/connecting-to-postgres) üzerinden iki bağlantı alın. DATABASE_URL çalışma zamanı için transaction pooler bağlantısıdır. MIGRATION_URL doğrudan veya session bağlantısıdır. Drizzle CLI, MIGRATION_URL değişkenini çalıştırıldığı shell ortamından okur. Anahtarı Git'e eklemeyin.

1. Ayrı bir geliştirme projesinde MIGRATION_URL tanımlayıp depo kökünde pnpm migrate çalıştırın.
2. Drizzle tablolarını, history indeksini ve tüm uygulama tablolarında RLS durumunu denetleyin. PostgreSQL sunucu bağlantısında tablo sahibi kullanılır. anon ve authenticated için doğrudan erişim politikası yoktur.
3. İlk import profiles, game_accounts ve characters kayıtlarını aynı işlem içinde oluşturur. İlk fixture sadece yerel geliştirme ekranından okunur.
4. Şema değişikliği için pnpm generate ile yeni SQL üretin. Yeni tabloların RLS kurallarını ayrıca ekleyin. Mevcut migration dosyasını değiştirmeyin.

Karakter ve sahip ikilisi yabancı anahtarlarla korunur. Aynı karakter, kaynak ve hash ikinci kaydı engeller. Eski snapshot silme işlemi yoktur. records.kind alanı stash, tab, currency, trade, quest, goal, note, watch, price, backup, planner, alert ve priority içerir. Import başarısı snapshot ile temsil edilir. Başarısız girişler için kalıcı günlüğe veri yazılmaz.

Boş kurulumda apps/web/rollback.sql uygulama tablolarını kaldırabilir. Migration günlüğü ayrı yönetilir. Veri varsa SQL durur. Bu durumda önceki sürümü ayrı bir veritabanına geri yükleyin, kontrollerden sonra bağlantıyı değiştirin.
