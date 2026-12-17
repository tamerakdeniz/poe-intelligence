import { deflateSync } from "node:zlib";
export const encode = (s: string) => deflateSync(s).toString("base64url");
export const sample = `<PathOfBuilding2><Build targetVersion="0_1" level="42" className="Test"><PlayerStat stat="Life" value="400"/></Build><Items activeItemSet="2"><Item id="1">Rarity: RARE
Örnek
Hat
Implicits: 1
{rune}+10 to maximum Life</Item><Item id="2">Rarity: NORMAL
Boots</Item><ItemSet id="1"><Slot name="Boots" itemId="2"/></ItemSet><ItemSet id="2"><Slot name="Helmet" itemId="1"/><Slot name="Boots" itemId="0"/></ItemSet></Items></PathOfBuilding2>`;
