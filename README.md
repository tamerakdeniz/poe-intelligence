# PoE Intelligence

Türkçe Path of Exile 2 karakter günlüğü ve gelişim arşivi. Path of Building 2 kodlarını (`pobb.in`/`pastebin.com` paylaşım bağlantıları ve `.xml` dosyaları dahil) okur; resmi GGG OAuth anahtarları tanımlandığında kullanıcı onayıyla resmi Path of Exile API'sinden karakter çekebilir.

## Yerel kullanım

Node 24 ve pnpm 10.33 ile depo kökünde çalıştırın.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

[localhost:3000](http://localhost:3000) adresini açın. Veritabanı adresi tanımlanmamışsa geliştirme sunucusu tek kullanıcıyla yerel PGlite açar. Sunucuyu internete açmayın. İlk ekranda **WynxuS dosyasını yükle** düğmesini kullanın veya kodu yapıştırın. Sayfa açmak import yapmaz. Yerel veriler apps/web/.local-poe içinde kalır. Başka bir ortamda aynı klasörü eşzamanlı açmayın.

## Doğrulama

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm e2e
pnpm build
pnpm audit --prod
pnpm -F web report
```

Gerçek dosya varsa Python 3 ElementTree ve TypeScript saxes aynı alanları bağımsız çıkarır. report işlemi fixtures/wynxus.normalized.json üretir. Dosya yoksa özel testler atlanır, sentetik testler çalışır. E2E yerelde Chrome kullanır. CI, Playwright Chromium kurar. Yerel testler gerçek Supabase, GGG, Vercel veya ChatGPT hesabı kullanmaz.

## Dizinler

| Yol | İçerik |
| --- | --- |
| apps/web/app | App Router, 20 görünüm, REST ve MCP |
| apps/web/lib | Parser, hesaplamalar, kimlik, erişim, piyasa ve veri katmanı |
| apps/web/drizzle | PostgreSQL migration ve şema geçmişi |
| apps/web/tests ve e2e | Vitest, Python referansı ve Playwright |
| fixtures | Özel kodun yerel konumu |
| .github/workflows | CI |

[Uygulama](ARCHITECTURE.md) · [Veritabanı](DATABASE.md) · [Güvenlik](SECURITY.md) · [API](API.md) · [MCP](MCP.md) · [Dağıtım](DEPLOYMENT.md) · [Maliyet](COST_OPTIMIZATION.md) · [Yedek](BACKUP_RESTORE.md) · [Sürüm](CHANGELOG.md)
