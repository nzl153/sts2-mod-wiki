"""从三个 mod 的源码和本地化里导出百科数据：site/data/<mod>.json + site/art/<mod>/..."""
import json, re, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "docs"
# 各 mod 源码仓库在本机的位置，写在 tools/paths.local.json（不提交），格式见 paths.example.json
LOCAL_PATHS = ROOT / "tools" / "paths.local.json"

MODS = {
    "kakarot": dict(
        res="Kakarot", code="KakarotCode", prefix="KAKAROTMOD-",
        card_art=lambda cls, src: f"Images/Cards/{snake(cls).lower()}.png",
        relic_art=lambda cls, src: f"Images/Relics/{snake(cls).lower()}.png",
    ),
    "aurora": dict(
        res="Aurora", code="AuroraCode", prefix="AURORAMOD-",
        card_art=lambda cls, src: (m := re.search(r'ArtName\s*=>\s*"(\w+)"', src)) and f"Images/Cards/{m.group(1)}.png",
        relic_art=lambda cls, src: relic_art_guess(cls, src),
        # 队伍里的非奥萝拉角色才会看到的选项
        event_others={"LEAVE", "STUDY_RECORDS"},
    ),
    "gohan": dict(
        res="Gohan", code="GohanCode", prefix="GOHANMOD-",
        card_art=lambda cls, src: (m := re.search(r'ArtFileName\s*=\s*"(\w+)"', src)) and f"Images/Cards/{m.group(1)}.png",
        relic_art=lambda cls, src: relic_art_guess(cls, src),
    ),
}


def snake(name):
    return re.sub(r"(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])", "_", name).upper()


def relic_art_guess(cls, src):
    m = re.search(r'"(\w+)\.png"', src)
    return f"Images/Relics/{m.group(1)}.png" if m else None


# ---------- 常量与动态变量 ----------

def collect_consts(code_dir):
    consts = {}
    for f in code_dir.rglob("*.cs"):
        cls = f.stem
        for m in re.finditer(r"const\s+(?:int|decimal|float)\s+(\w+)\s*=\s*(-?[\d.]+)m?\s*;", f.read_text(encoding="utf-8", errors="ignore")):
            v = float(m.group(2))
            consts[m.group(1)] = v
            consts[f"{cls}.{m.group(1)}"] = v
    return consts


def eval_num(expr, consts):
    expr = expr.strip().rstrip("m").strip()
    expr = re.sub(r"\b(\d+(?:\.\d+)?)m\b", r"\1", expr)
    expr = re.sub(r"\(decimal\)|\(int\)", "", expr)

    def rep(m):
        key = m.group(0)
        for k in (key, key.split(".")[-1]):
            if k in consts:
                return repr(consts[k])
        raise KeyError(key)

    try:
        expr = re.sub(r"[A-Za-z_][\w.]*", rep, expr)
        v = eval(expr, {"__builtins__": {}})
        return int(v) if float(v).is_integer() else round(v, 2)
    except Exception:
        return None


BASE_VARS = ["HpLoss", "MaxHp", "Damage", "Block", "Energy", "Cards", "Heal", "Gold", "Repeat", "Forge", "Stars"]
VAR_ALIASES = {"Weak": "WeakPower", "Vulnerable": "VulnerablePower"}


def parse_vars(src, consts):
    vars_ = {}
    for m in re.finditer(r'new \w*Var\(\s*"(\w+)"\s*,\s*([^,)]+)', src):
        vars_[m.group(1)] = eval_num(m.group(2), consts)
    for m in re.finditer(r"new (\w+?)Var\(\s*([^,)\"]+)", src):
        if m.group(1) in ("Dynamic", "Power"):
            continue
        base = next((b for b in BASE_VARS if m.group(1).endswith(b)), m.group(1))
        vars_.setdefault(base, eval_num(m.group(2), consts))
    for m in re.finditer(r"new PowerVar<(\w+)>\(\s*([^,)]+)", src):
        vars_[m.group(1)] = eval_num(m.group(2), consts)
    ups = {}
    for m in re.finditer(r'DynamicVars(?:\.(\w+)|\["(\w+)"\]|\[(\w+)\])\.UpgradeValueBy\(\s*([^)]+)\)', src):
        name = m.group(1) or m.group(2) or m.group(3)
        name = VAR_ALIASES.get(name, name)
        if name not in vars_ and name + "Power" in vars_:
            name += "Power"
        d = eval_num(m.group(4), consts)
        if d is not None:
            ups[name] = d
    return vars_, ups


# ---------- SmartFormat 子集 ----------

def split_top(s, sep="|"):
    out, depth, cur = [], 0, ""
    for ch in s:
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
        if ch == sep and depth == 0:
            out.append(cur)
            cur = ""
        else:
            cur += ch
    out.append(cur)
    return out


def plural_index(n, rule, count):
    n = int(n) if isinstance(n, (int, float)) else 2
    if rule == "ru" and count >= 3:
        if n % 10 == 1 and n % 100 != 11:
            return 0
        return 1 if 2 <= n % 10 <= 4 and not 12 <= n % 100 <= 14 else 2
    return 0 if n == 1 else min(1, count - 1)


def render(text, vals, upgraded, base_vals):
    res, i = "", 0
    while i < len(text):
        ch = text[i]
        if ch != "{":
            res += ch
            i += 1
            continue
        depth, j = 0, i
        while j < len(text):
            if text[j] == "{":
                depth += 1
            elif text[j] == "}":
                depth -= 1
                if depth == 0:
                    break
            j += 1
        body = text[i + 1:j]
        i = j + 1
        name, _, fmt = body.partition(":")
        if name == "IfUpgraded" and fmt.startswith("show:"):
            opts = split_top(fmt[5:])
            res += render(opts[0] if upgraded else (opts[1] if len(opts) > 1 else ""), vals, upgraded, base_vals)
            continue
        val = vals.get(name)
        m = re.match(r"choose\(([^)]*)\):(.*)", fmt, re.S)
        if m:
            keys = m.group(1).split("|")
            opts = split_top(m.group(2))
            v = str(int(val)) if isinstance(val, (int, float)) else "0"
            idx = keys.index(v) if v in keys else len(opts) - 1
            res += render(opts[min(idx, len(opts) - 1)], vals, upgraded, base_vals)
            continue
        m = re.match(r"plural(?:\((\w+)\))?:(.*)", fmt, re.S)
        if m:
            forms = split_top(m.group(2))
            res += forms[plural_index(val, m.group(1), len(forms))]
            continue
        if fmt.startswith("energyIcons"):
            res += f'<span class="energy">{val if val is not None else "?"}</span>'
            continue
        if val is None:
            res += '<span class="var">X</span>'
            continue
        changed = upgraded and base_vals.get(name) != val
        res += f'<span class="num{" up" if changed else ""}">{val}</span>'
    return res


def bbcode(s):
    s = s.replace("\n", "<br>")
    s = re.sub(r"\[gold\](.*?)\[/gold\]", r'<em class="kw">\1</em>', s)
    s = re.sub(r"\[green\](.*?)\[/green\]", r'<span class="up">\1</span>', s)
    s = re.sub(r"\[b\](.*?)\[/b\]", r"<b>\1</b>", s)
    s = re.sub(r"\[/?\w+(=[^\]]*)?\]", "", s)
    return s


def describe(desc, vars_, ups):
    up_vals = {k: (v + ups.get(k, 0) if isinstance(v, (int, float)) else v) for k, v in vars_.items()}
    base = bbcode(render(desc, vars_, False, vars_))
    up = bbcode(render(desc, up_vals, True, vars_))
    return base, up


# ---------- 图片 ----------

def export_image(src, dst, width, trim=False):
    if not src or not src.exists():
        return None
    dst.parent.mkdir(parents=True, exist_ok=True)
    if trim or not dst.exists() or dst.stat().st_mtime < src.stat().st_mtime:
        im = Image.open(src).convert("RGBA")
        if trim:
            # 部分事件图左右带黑边，按亮度裁掉
            box = im.convert("L").point(lambda v: 255 if v > 18 else 0).getbbox()
            if box:
                im = im.crop(box)
        if im.width > width:
            im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        im.save(dst, "WEBP", quality=82, method=6)
    return dst.relative_to(SITE).as_posix()


# ---------- 主流程 ----------

# 网站语言 -> 游戏本地化目录；mod 没有的语言退回英语
LANGS = {"zh": "zhs", "en": "eng", "ja": "jpn", "ko": "kor", "ru": "rus"}

RARITY_ORDER = ["Basic", "Common", "Uncommon", "Rare", "Ancient", "Event", "Token", "Status", "Curse", "Quest"]


def extract(key, cfg):
    repo = Path(json.loads(LOCAL_PATHS.read_text(encoding="utf-8"))[key])
    res = repo / cfg["res"]
    code = repo / cfg["code"]
    consts = collect_consts(code)
    loc = {}
    for lang in LANGS.values():
        d = {}
        for f in (res / "localization" / lang).glob("*.json"):
            d.update(json.loads(f.read_text(encoding="utf-8")))
        if d:
            loc[lang] = d
    for site, lang in LANGS.items():
        build_lang(key, cfg, res, code, consts, loc[lang] if lang in loc else loc["eng"], loc["eng"], site,
                   fallback=lang not in loc)


def build_lang(key, cfg, res, code, consts, tx, eng, site, fallback):

    cards = []
    for f in sorted((code / "Cards").rglob("*.cs")):
        src = f.read_text(encoding="utf-8", errors="ignore")
        m = re.search(r"class (\w+)\(\)\s*:\s*\w+\(\s*(-?\w+)\s*,\s*CardType\.(\w+)\s*,\s*CardRarity\.(\w+)", src)
        if not m:
            continue
        cls, cost, ctype, rarity = m.groups()
        cid = cfg["prefix"] + snake(cls)
        title = tx.get(f"{cid}.title")
        if not title:
            continue
        if "MultiplayerOnly => true" in src:
            pool = "multi"
        else:
            pool = "solo"
        vars_, ups = parse_vars(src, consts)
        desc = tx.get(f"{cid}.description", "")
        base, up = describe(desc, vars_, ups)
        cost_up = re.search(r"EnergyCost\.UpgradeBy\(\s*(-?\d+)", src)
        cost_v = eval_num(cost, consts) if not cost.lstrip("-").isdigit() else int(cost)
        art_rel = cfg["card_art"](cls, src)
        big = res / art_rel.replace("Images/Cards/", "Images/Cards/Big/") if art_rel else None
        art_src = big if big and big.exists() else (res / art_rel if art_rel else None)
        art = export_image(art_src, SITE / "art" / key / "cards" / f"{snake(cls).lower()}.webp", 480)
        cards.append(dict(
            id=cid, title=title, title_en=eng.get(f"{cid}.title", ""),
            cost=cost_v, cost_up=(cost_v + int(cost_up.group(1))) if cost_up and isinstance(cost_v, int) else None,
            type=ctype, rarity=rarity, pool=pool, desc=base, desc_up=up, art=art,
            folder=f.parent.name,
        ))
    cards.sort(key=lambda c: (RARITY_ORDER.index(c["rarity"]) if c["rarity"] in RARITY_ORDER else 99, c["type"], c["title"]))

    relics = []
    for f in sorted((code / "Relics").rglob("*.cs")):
        src = f.read_text(encoding="utf-8", errors="ignore")
        if re.search(r"abstract class", src):
            continue
        m = re.search(r"class (\w+)\s*(?:\(\))?\s*:", src)
        if not m:
            continue
        cls = m.group(1)
        rid = cfg["prefix"] + snake(cls)
        title = tx.get(f"{rid}.title")
        if not title:
            continue
        rar = re.search(r"RelicRarity\.(\w+)", src)
        vars_, _ = parse_vars(src, consts)
        desc = bbcode(render(tx.get(f"{rid}.description", ""), vars_, False, vars_))
        art_rel = cfg["relic_art"](cls, src)
        art_src = res / art_rel if art_rel else None
        if not (art_src and art_src.exists()):
            art_src = res / f"Images/Relics/{snake(cls).lower()}.png"
        art = export_image(art_src, SITE / "art" / key / "relics" / f"{snake(cls).lower()}.webp", 256)
        relics.append(dict(id=rid, title=title, rarity=rar.group(1) if rar else "", desc=desc,
                           flavor=bbcode(tx.get(f"{rid}.flavor", "")), art=art))

    powers = []
    for k, v in tx.items():
        if k.endswith(".title") and k.replace(".title", "").endswith("_POWER"):
            pid = k[:-6]
            d = tx.get(f"{pid}.description") or tx.get(f"{pid}.smartDescription", "")
            powers.append(dict(id=pid, title=v, desc=bbcode(render(d, {}, False, {}))))

    events = build_events(key, cfg, res, tx)
    out = dict(mod=key, cards=cards, relics=relics, powers=powers, events=events, fallback=fallback)
    (SITE / "data").mkdir(parents=True, exist_ok=True)
    (SITE / "data" / f"{key}.{site}.js").write_text(
        f"(window.WIKI=window.WIKI||{{}})[{json.dumps(site + '/' + key)}]=" + json.dumps(out, ensure_ascii=False) + ";",
        encoding="utf-8")
    miss_art = sum(1 for c in cards if not c["art"])
    unresolved = sum(1 for c in cards if 'class="var"' in c["desc"])
    print(f"{key}.{site}{'(英语代替)' if fallback else ''}: {len(cards)} 卡（缺图 {miss_art}，有未解析数值 {unresolved}），{len(relics)} 遗物，{len(powers)} 能力，{len(events)} 事件")


def build_events(key, cfg, res, tx):
    # 事件 = 本地化里带 pages.INITIAL.description 的条目；_LOCKED 是钱不够等情况下的灰色版本，不单列
    events = []
    ids = [k[:-6] for k in tx if k.endswith(".title") and f"{k[:-6]}.pages.INITIAL.description" in tx]
    for eid in sorted(ids, key=lambda e: "FRIEZA" in e):
        opt = re.compile(re.escape(eid) + r"\.pages\.INITIAL\.options\.(\w+)\.title$")
        options = []
        for k, v in tx.items():
            m = opt.match(k)
            if not m or m.group(1).endswith("_LOCKED"):
                continue
            o = m.group(1)
            # 接受挑战没有自己的结果页，打赢后显示 VICTORY
            result = tx.get(f"{eid}.pages.{o}.description") or (tx.get(f"{eid}.pages.VICTORY.description", "") if o == "ACCEPT" else "")
            options.append(dict(title=v, desc=bbcode(tx.get(f"{eid}.pages.INITIAL.options.{o}.description", "")),
                                result=bbcode(result), others=o in cfg.get("event_others", ())))
        short = eid.removeprefix(cfg["prefix"]).lower()
        art_src = next((f for f in (res.parent / "images/events" / f"{eid.lower()}.png", res.parent / "images/events" / f"{short}.png",
                                    res / "Images/Events" / f"{short}.png") if f.exists()), None)
        events.append(dict(id=eid, title=tx[f"{eid}.title"], desc=bbcode(tx[f"{eid}.pages.INITIAL.description"]),
                           art=export_image(art_src, SITE / "art" / key / "events" / f"{short}.webp", 960, trim=True), options=options))
    return events




# ---------- 手写文章：写这里/<角色>-攻略.md、<角色>-制作笔记.md ----------

WRITE_DIR = ROOT / "写这里"
NAMES = {"kakarot": "卡卡罗特", "aurora": "奥萝拉", "gohan": "悟饭"}


def md_to_html(md):
    md = re.sub(r"<!--.*?-->", "", md, flags=re.S).strip()
    html, para, in_list = [], [], False

    def inline(s):
        s = s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
        s = re.sub(r"`(.+?)`", lambda m: "<code>" + m.group(1) + "</code>", s)
        return re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)

    def flush():
        nonlocal in_list
        if para:
            html.append("<p>" + "<br>".join(inline(x) for x in para) + "</p>")
            para.clear()
        if in_list:
            html.append("</ul>")
            in_list = False

    for line in md.splitlines():
        t = line.strip()
        if not t:
            flush()
        elif t.startswith("#"):
            flush()
            level = max(2, min(len(t) - len(t.lstrip("#")), 4))
            html.append(f"<h{level}>{inline(t.lstrip('#').strip())}</h{level}>")
        elif t.startswith(("- ", "* ")):
            if para:
                html.append("<p>" + "<br>".join(inline(x) for x in para) + "</p>")
                para.clear()
            if not in_list:
                html.append("<ul>")
                in_list = True
            html.append(f"<li>{inline(t[2:])}</li>")
        else:
            para.append(t)
    flush()
    return "\n".join(html)


def is_filled(md):
    # 只有标题、空列表项、问句的模板不算写了
    body = re.sub(r"<!--.*?-->", "", md, flags=re.S)
    for t in (x.strip() for x in body.splitlines()):
        if not t or t.startswith("#"):
            continue
        if re.fullmatch(r"[-*]\s*[^：:]*[：:]?\s*", t) or re.fullmatch(r"\*\*.*\*\*", t):
            continue
        return True
    return False


def read_writing(site, fname):
    # 中文原文在 写这里/，译文在 写这里/<语言>/ 同名文件；缺译文时退回英语、再退回中文
    for d in ([WRITE_DIR] if site == "zh" else [WRITE_DIR / site, WRITE_DIR / "en", WRITE_DIR]):
        f = d / fname
        if f.exists() and is_filled(text := f.read_text(encoding="utf-8")):
            return md_to_html(text)
    return None


def build_writings():
    for site in LANGS:
        out = {}
        for key, name in NAMES.items():
            for kind, fname in (("guide", "攻略"), ("notes", "制作笔记"), ("plan", "后续计划")):
                if html := read_writing(site, f"{name}-{fname}.md"):
                    out.setdefault(key, {})[kind] = html
        if html := read_writing(site, "常见问题.md"):
            out["_faq"] = html
        (SITE / "data" / f"writings.{site}.js").write_text(
            f"(window.WRITINGS=window.WRITINGS||{{}})[{json.dumps(site)}]=" + json.dumps(out, ensure_ascii=False) + ";",
            encoding="utf-8")
    print("文章已按", "/".join(LANGS), "导出")


if __name__ == "__main__":
    if "--text" not in sys.argv:
        for k in ([a for a in sys.argv[1:] if not a.startswith("-")] or ["kakarot", "aurora"]):
            extract(k, MODS[k])
    build_writings()
