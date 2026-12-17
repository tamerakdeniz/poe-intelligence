# MCP

ENABLE_MCP=true olduğunda HTTPS üzerinden https://poe.tamerakdeniz.com/api/mcp adresine Streamable HTTP POST ile bağlanın. İstemci Authorization Bearer başlığı gönderebilmelidir. Durumsuz SDK sunucusu tools/list ile kapsamına göre araçları gösterir.

get_character, get_equipment, get_stats, get_skills, get_passives, list_snapshots, compare_snapshots, get_progression, get_market_prices ve analyze_upgrade character kapsamı ister. get_stash için stash gerekir. all her ikisini açar. id karakter UUID, from ve to snapshot UUID, page sıfır tabanlıdır. analyze_upgrade ayrıca slot ve text alır. Yazma aracı yoktur.

[OpenAI özel MCP bağlantıları](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) plan, yönetici ve istemci koşullarını açıklar. Statik bearer desteklemeyen istemci için OAuth köprüsü gereklidir. Bu sürüm OAuth sağlayıcısı içermez. ChatGPT bağlantısı canlı doğrulanmadı. Alternatif olarak REST üzerinden seçili istatistikleri çıkarın. Tam özel yedeği paylaşmayın.
