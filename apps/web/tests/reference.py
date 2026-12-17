"""Independent cross-check for the trusted local WynxuS export only."""
import base64
import json
import sys
import zlib
from pathlib import Path
from xml.etree import ElementTree as ET

encoded = Path(sys.argv[1]).read_text().strip()
root = ET.fromstring(zlib.decompress(base64.urlsafe_b64decode(encoded + "===")))
items = root.find("Items")
defs = {i.get("id"): i.text.strip() for i in items.findall("Item")}
active = items.find("ItemSet[@id='%s']" % items.get("activeItemSet"))
tree = root.find("Tree")
spec = tree.findall("Spec")[int(tree.get("activeSpec")) - 1]
skills = root.find("Skills")
groups = skills.find("SkillSet[@id='%s']" % skills.get("activeSkillSet"))
config = root.find("Config")
settings = config.find("ConfigSet[@id='%s']" % config.get("activeConfigSet"))


def stats(tag):
    return {p.get("stat"): float(p.get("value")) for p in root.findall("Build/" + tag)}


def resolve(node, name):
    item_id = node.get("itemId")
    return [name, int(item_id), defs[item_id]]


print(json.dumps(dict(
    stats=stats("PlayerStat"), minion=stats("MinionStat"),
    nodes=list(map(int, spec.get("nodes").split(","))),
    equipment=[resolve(s, s.get("name")) for s in active.findall("Slot") if int(s.get("itemId"))],
    jewels=[resolve(s, int(s.get("nodeId"))) for s in spec.findall("Sockets/Socket")],
    skills=[[[g.get("nameSpec"), int(g.get("level")), int(g.get("quality")), g.get("enabled") == "true"]
             for g in group.findall("Gem")] for group in groups.findall("Skill")],
    quests=[v.attrib for v in settings.findall("Input") if v.get("name").startswith("quest")],
)))
