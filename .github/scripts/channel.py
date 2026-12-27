"""Reads the public numbers of the YouTube channel and saves them for the website.
Runs every day from .github/workflows/channel.yml. If YouTube does not answer properly, the old numbers stay."""
import json, pathlib, re, sys, time, urllib.request

CHANNEL = "https://www.youtube.com/@mr.khalokar"
FILE = pathlib.Path(__file__).resolve().parents[2] / "assets/data/channel.json"
KEEP = 24  # how many of the most-viewed videos are remembered
HEAD = {
    "User-Agent": "Mozilla/5.0 (X11; Linux x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
    "Accept-Language": "en-US,en;q=0.9",
    "Cookie": "SOCS=CAI",
}
# shorter names for the website; every other title is only tidied up
NAMES = {
    "xyIh6Y__jRk": "IBPS Clerk salary after 3 years",
    "tPElq6hsCgc": "IBPS Clerk salary after 10 years",
    "pn_z4EIK_4c": "How IBPS really sets the paper",
    "UC8_iZm2M_k": "A bank manager’s salary after 35 years",
    "QdmLHMpte9A": "A Regional Manager’s salary slip",
}
UNIT = {"": 1, "k": 1e3, "thousand": 1e3, "m": 1e6, "million": 1e6, "b": 1e9, "billion": 1e9}


def tidy(v):
    """no emoji, no hashtags, nothing after the first bar"""
    t = re.sub(r"#\w+", "", v["title"].split(" | ")[0])
    t = re.sub(r"[^\w\s.,:;!?'’‘“”\"()&%₹$+/=–-]", "", re.sub(r"[\u200d\ufe0f]", "", t))
    return {**v, "title": NAMES.get(v["id"]) or re.sub(r"\s+", " ", t).strip() or v["title"]}


def page(tab):
    return urllib.request.urlopen(urllib.request.Request(f"{CHANNEL}/{tab}", headers=HEAD), timeout=30).read().decode("utf8", "replace")


def views(text):
    m = re.search(r"([\d.,]+)\s*(K|M|B|thousand|million|billion)?\s+views?\b", text or "", re.I)
    return round(float(m[1].replace(",", "")) * UNIT[(m[2] or "").lower()]) if m else None


def walk(node):
    if isinstance(node, dict):
        yield node
        node = list(node.values())
    if isinstance(node, list):
        for n in node:
            yield from walk(n)


def listed(tab):
    """every video shown on the channel's Videos or Shorts page, with its view count"""
    data = json.loads(re.search(r"var ytInitialData = (\{.*?\});</script>", page(tab), re.S)[1])
    for n in walk(data):
        if "shortsLockupViewModel" in n:
            s = n["shortsLockupViewModel"]
            text = s.get("accessibilityText", "")
            ids = [x["videoId"] for x in walk(s) if isinstance(x.get("videoId"), str)]
            title, v = re.sub(r", [\d.,]+ ?\w* views?\b.*$", "", text), views(text[-60:])
            if ids and v:
                yield {"id": ids[0], "title": title.strip(), "views": v, "short": True}
        elif "lockupViewModel" in n:
            s = n["lockupViewModel"]
            title = s.get("metadata", {}).get("lockupMetadataViewModel", {}).get("title", {}).get("content")
            v = next((views(x["content"]) for x in walk(s.get("metadata", {})) if isinstance(x.get("content"), str) and re.fullmatch(r"[\d.,]+\s?[KMB]? views?", x["content"])), None)
            if title and v and s.get("contentId"):
                yield {"id": s["contentId"], "title": title.strip(), "views": v, "short": False}


def number(text, key, word):
    m = re.search(rf'"{key}":"([\d,]+) {word}s?"', text)
    return int(m[1].replace(",", "")) if m else None


def read(old):
    about = page("about")
    subs = re.search(r'"subscriberCountText":"([\d.,]+[KMB]?) subscribers?"', about)
    # videos that no longer fit on the first page keep their last known count
    best = {v["id"]: v for v in old.get("top", [])}
    for tab in ("videos", "shorts"):
        best.update({v["id"]: v for v in listed(tab)})
    return {
        "views": number(about, "viewCountText", "view"),
        "videos": number(about, "videoCountText", "video"),
        "subscribers": subs[1] if subs else old.get("subscribers"),
        "top": [tidy(v) for v in sorted(best.values(), key=lambda v: -v["views"])[:KEEP]],
    }


old = json.loads(FILE.read_text("utf8")) if FILE.exists() else {}
for attempt in range(3):
    if attempt:
        time.sleep(10 * attempt)
    try:
        new = read(old)
    except (OSError, TypeError, KeyError, ValueError) as e:
        print("YouTube did not answer properly:", repr(e))
        continue
    # a half-loaded page must never put a wrong number on the site
    if new["views"] and new["videos"] and new["top"] and new["views"] > old.get("views", 0) * 0.5:
        FILE.parent.mkdir(parents=True, exist_ok=True)
        FILE.write_text(json.dumps(new, ensure_ascii=False, indent=1) + "\n", "utf8")
        print("Views", new["views"], "videos", new["videos"], "best", [(v["views"], v["id"]) for v in new["top"][:6]])
        sys.exit(0)
sys.exit("The numbers could not be read. The site keeps the last ones.")
