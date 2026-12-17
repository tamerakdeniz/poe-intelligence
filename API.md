# REST v1

API ve MCP ekranında 30 günlük character, stash veya all anahtarı oluşturun. Değeri yalnızca bir kez gösterilir. Gizli anahtarı istemci ortamına veya URL'ye yazmayın.

```sh
curl -H "Authorization: Bearer $POE_TOKEN" https://poe.tamerakdeniz.com/api/v1/characters
```

| GET yolu | Sonuç |
| --- | --- |
| /api/v1/health | Uygulama yanıtı, DB testi içermez |
| /api/v1/characters | Sahibe ait karakter UUID listesi |
| /api/v1/characters/{id} | Son özet |
| /api/v1/characters/{id}/equipment | Aktif ekipman |
| /api/v1/characters/{id}/stats | Player ve minion |
| /api/v1/characters/{id}/skills | Gem grupları |
| /api/v1/characters/{id}/passives | Düğümler, jewel ve nitelik seçimleri |
| /api/v1/characters/{id}/snapshots?page=0 | 25 özet |
| /api/v1/characters/{id}/diff?from=UUID&to=UUID | İki snapshot farkı |
| /api/v1/stash?id=UUID | Stash yetkisi gerekir |
| /api/v1/market/watchlist?id=UUID | Hedefler |
| /api/v1/market/prices?id=UUID | Fiyat gözlemleri |
| /api/v1/progression?id=UUID | Sayfalı geçmiş |

Yetki yoksa 401, bulunamazsa 404, sahip başına dakika başına 60 yetkili okuma aşıldığında 429 döner. Özel yanıtlar private, no-store kullanır. ENABLE_PUBLIC_SHARE ve kullanıcı onayı birlikte gerekiyordur. /api/public/characters/wynxus/latest yalnızca ad, lig, sınıf, ascendancy, level, Life, ES, zaman ve kaynak verir. /api/workspace yalnızca arayüz içindir.
