#!/usr/bin/env python3
"""Verzamelt openbare marketinginformatie van concurrenten. Alleen gratis bronnen.

Gebruik:  python3 verzamel.py [--uit MAP] [--merk ID ...] [--bron NAAM ...] [--bekend werkset.json]

Met --merk of --bron verzamel je een deel. De bronstatus blijft dan zoals hij was.
Met --bekend vragen we van advertenties die al weken gestopt zijn de details niet opnieuw op.

Schrijft MAP/verzameling.json. Print alleen aantallen, want logs kunnen openbaar zijn.
Respecteert robots.txt en omzeilt geen blokkades: een 403 of 429 wordt gemeld en overgeslagen.
"""
import argparse, concurrent.futures as cf, datetime as dt, gzip, hashlib, html, json, os, pathlib, re, threading, time
import urllib.error, urllib.parse, urllib.request, urllib.robotparser
import xml.etree.ElementTree as ET
from zoneinfo import ZoneInfo

HIER = pathlib.Path(__file__).parent
AGENT = "Mozilla/5.0 (compatible; concurrentie-monitor/1.0)"
VANDAAG = dt.datetime.now(ZoneInfo("Europe/Amsterdam")).date()
BING = "https://adlibrary.api.bingads.microsoft.com/api/v1"
ACTIE = re.compile(r"actie|aanbied|deal|sale|promoti|korting|voordeel|black-?friday|kerst|feestdag", re.I)
GEEN_ACTIE = re.compile(r"/nieuws/|/blog|/sku-|portal|recensie|review", re.I)
MAX_TEKST = 4000

BING_PAUZE = 0.15          # seconden tussen twee verzoeken aan Bing
_robots, _slot = {}, threading.Lock()
_per_host = {}
BEKEND = {}                # advertenties uit de vorige werkset, op ad_id
_bing_hek, _bing_vrij = threading.Lock(), [0.0]


class Overgeslagen(Exception):
    pass


def haal(url, robots=True, timeout=25, pogingen=2):
    host = urllib.parse.urlsplit(url).netloc
    if robots and not mag(url):
        raise Overgeslagen("robots.txt")
    with _slot:
        hek = _per_host.setdefault(host, threading.Semaphore(3 if robots else 10))
    with hek:
        for n in range(pogingen):
            try:
                req = urllib.request.Request(url, headers={"User-Agent": AGENT, "Accept-Encoding": "gzip"})
                with urllib.request.urlopen(req, timeout=timeout) as r:
                    data = r.read()
                if data[:2] == b"\x1f\x8b":
                    data = gzip.decompress(data)
                return data.decode("utf-8", "replace")
            except urllib.error.HTTPError as e:
                if e.code in (401, 403, 404, 410, 429):
                    raise Overgeslagen(f"HTTP {e.code}")
                fout = f"HTTP {e.code}"
            except Exception as e:
                fout = type(e).__name__
            time.sleep(1 + n)
        raise Overgeslagen(fout)


def bing_haal(pad):
    """Rustig tempo richting Bing. Bij een 429 wacht alles even, daarna nog een poging."""
    for poging in range(5):
        with _bing_hek:
            wacht = _bing_vrij[0] - time.monotonic()
            _bing_vrij[0] = max(_bing_vrij[0], time.monotonic()) + BING_PAUZE
        if wacht > 0:
            time.sleep(wacht)
        try:
            return json.loads(haal(BING + pad, robots=False))
        except Overgeslagen as e:
            if "429" not in str(e) or poging == 4:
                raise
            with _bing_hek:
                _bing_vrij[0] = max(_bing_vrij[0], time.monotonic() + 8)


def mag(url):
    d = urllib.parse.urlsplit(url)
    basis = f"{d.scheme}://{d.netloc}"
    with _slot:
        rp = _robots.get(basis)
    if rp is None:
        rp = urllib.robotparser.RobotFileParser()
        try:
            rp.parse(haal(basis + "/robots.txt", robots=False).lstrip("\ufeff").splitlines())
        except Overgeslagen as e:
            if "403" in str(e) or "429" in str(e):
                rp.disallow_all = True
            else:
                rp.allow_all = True
        with _slot:
            _robots[basis] = rp
    return rp.can_fetch(AGENT, url)


def sitemap(merk):
    uit = []
    for sm in merk["sitemaps"]:
        for blok in re.findall(r"<url>(.*?)</url>", haal(sm), re.S):
            loc = re.search(r"<loc>\s*(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?\s*</loc>", blok, re.S)
            lm = re.search(r"<lastmod>\s*(\d{4}-\d\d-\d\d)", blok)
            if loc:
                uit.append({"merk": merk["id"], "url": html.unescape(loc.group(1)), "gewijzigd": lm and lm.group(1)})
    # Staan bijna alle datums op dezelfde dag, dan zegt lastmod niets.
    datums = [u["gewijzigd"] for u in uit if u["gewijzigd"]]
    if datums and max(map(datums.count, set(datums))) > 0.9 * len(datums):
        for u in uit:
            u["gewijzigd"] = None
    return uit


def leesbaar(bron):
    bron = re.sub(r"<(script|style|noscript|svg|template)\b.*?</\1>|<!--.*?-->", " ", bron, flags=re.S | re.I)
    bron = re.sub(r"<(nav|header)\b.*?</\1>", "\n", bron, flags=re.S | re.I)
    bron = re.sub(r"</(p|div|li|h\d|section|a|button|td|tr)>|<br\s*/?>", "\n", bron, flags=re.I)
    regels, gezien = [], set()
    for r in html.unescape(re.sub(r"<[^>]+>", " ", bron)).splitlines():
        r = re.sub(r"\s+", " ", r).strip()
        if len(r) > 2 and r not in gezien:
            gezien.add(r)
            regels.append(r)
    return regels


SIGNAAL = re.compile(r"%|€|korting|gratis|cadeau|actie|sale|voordeel|t/m|tot en met|geldig|nieuw|alleen|laatste|\d{1,2} (?:jan|feb|maa|apr|mei|jun|jul|aug|sep|okt|nov|dec)", re.I)


LOOPTIJD = re.compile(r"(geldig|loopt|t/m|tot en met|actieperiode|promotie is).{0,120}\d{1,2} (?:jan|feb|maa|apr|mei|jun|jul|aug|sep|okt|nov|dec)", re.I)
ALLEEN_DATUM = re.compile(r"\d{1,2} \w+ 20\d\d")


def paginatekst(merk, url):
    bron = haal(url)
    titel = re.search(r"<title[^>]*>(.*?)</title>", bron, re.S | re.I)
    regels = leesbaar(bron)
    # Eerst looptijden en voorwaarden, dan regels over een actie, dan de bovenkant van de pagina.
    looptijd = [r for r in regels if LOOPTIJD.search(r)]
    sterk = [r for r in regels if SIGNAAL.search(r) and len(r) < 400 and r not in looptijd and not ALLEEN_DATUM.fullmatch(r)]
    delen = ["\n".join(d[:800] for d in looptijd)[:MAX_TEKST // 3], "\n".join(sterk)[:MAX_TEKST // 2], "\n".join(regels)]
    tekst = "\n---\n".join(d for d in delen if d)[:MAX_TEKST]
    return {"merk": merk["id"], "url": url, "titel": titel and html.unescape(titel.group(1)).strip()[:200],
            "tekst": tekst, "hash": hashlib.sha256("\n".join(sorted(looptijd + sterk)).encode()).hexdigest()}


def prijzen(merk, url):
    uit = {}

    def prijs_van(o):
        if isinstance(o, list):
            ps = [p for p in map(prijs_van, o) if p]
            return min(ps) if ps else None
        if isinstance(o, dict):
            for k in ("lowPrice", "price"):
                try:
                    p = float(str(o.get(k)).replace(",", "."))
                    if p > 0:
                        return p
                except ValueError:
                    pass
            return prijs_van(o.get("offers")) if o.get("offers") else None

    def loop(o):
        if isinstance(o, list):
            for v in o:
                loop(v)
        elif isinstance(o, dict):
            t = o.get("@type") or ""
            t = t if isinstance(t, str) else " ".join(map(str, t))
            if "Product" in t and o.get("name"):
                p = prijs_van(o.get("offers")) or prijs_van([v.get("offers") for v in o.get("hasVariant") or [] if isinstance(v, dict)])
                naam = html.unescape(str(o["name"])).strip()[:160]
                if p and (naam not in uit or p < uit[naam]["prijs"]):
                    uit[naam] = {"merk": merk["id"], "product": naam, "prijs": p, "url": o.get("url") or url}
            for v in o.values():
                loop(v)

    for blok in re.findall(r"<script[^>]*ld\+json[^>]*>(.*?)</script>", haal(url), re.S | re.I):
        try:
            loop(json.loads(blok, strict=False))
        except ValueError:
            pass
    return list(uit.values())


MAAND = "januari februari maart april mei juni juli augustus september oktober november december".split()
VAN_VOOR = re.compile(r"van ([\d.]+?)(?:,|\.)(?:-|(\d\d)) voor .{1,14}? geldt tot en met \w+ (\d{1,2}) (\w+) (20\d\d)")


def kortingsduur(merk, product):
    """Sommige winkels zetten de oude prijs en de einddatum van de korting op de productpagina."""
    m = VAN_VOOR.search(" ".join(r for r in leesbaar(haal(product["url"])) if "geldt tot en met" in r))
    if m and m.group(4) in MAAND:
        product["was"] = float(m.group(1).replace(".", "") + "." + (m.group(2) or "00"))
        product["geldig_tot"] = str(dt.date(int(m.group(5)), MAAND.index(m.group(4)) + 1, int(m.group(3))))
    return []


def bing(merk):
    ads, skip = [], 0
    for adv in merk["bing"]:
        skip = 0
        while True:
            d = bing_haal(f"/Ads?advertiserId={adv}&$top=24&$skip={skip}")
            ads += d.get("value", [])
            skip += 24
            if skip >= min(d.get("@odata.count", 0), 1000) or not d.get("value"):
                break
    ads = {a["AdId"]: a for a in ads if merk["domein"] in (a.get("DestinationUrl") or "").lower()
           and not re.search(r"/(nl-be|fr-be|be|de|en|fr)/", a.get("DestinationUrl") or "")}

    def detail(a):
        oud = BEKEND.get(str(a["AdId"]))
        try:
            if oud:
                x = {"StartDate": oud["start"], "EndDate": oud["eind"], "TotalImpressionsRange": oud["vertoningen"]}
            else:
                x = bing_haal(f"/Ads({a['AdId']})?$expand=AdDetails").get("AdDetails") or {}
        except Overgeslagen:
            x = {}
        try:
            beeld = next((b["AssetUrl"] for b in json.loads(a.get("AssetJson") or "[]") if b.get("AssetType") == "Image"), None)
        except (ValueError, KeyError):
            beeld = None
        return {"platform": "bing", "ad_id": str(a["AdId"]), "merk": merk["id"], "titel": a.get("Title"), "tekst": a.get("Description"),
                "url": a.get("DestinationUrl"), "beeld": beeld, "start": x.get("StartDate"), "eind": x.get("EndDate"),
                "vertoningen": x.get("TotalImpressionsRange")}

    with cf.ThreadPoolExecutor(3) as ex:
        return list(ex.map(detail, ads.values()))


def meta(merk):
    """Alleen als er een gratis token is van de officiële Meta Ad Library API."""
    token, uit = os.environ.get("META_AD_LIBRARY_TOKEN"), []
    q = {"ad_reached_countries": "['NL']", "ad_type": "ALL", "ad_active_status": "ALL", "limit": "200", "access_token": token,
         "search_page_ids": json.dumps(merk["meta_paginas"]), "ad_delivery_date_min": str(VANDAAG - dt.timedelta(days=365)),
         "fields": "id,ad_creative_bodies,ad_creative_link_titles,ad_delivery_start_time,ad_delivery_stop_time,ad_snapshot_url,eu_total_reach"}
    url = "https://graph.facebook.com/v25.0/ads_archive?" + urllib.parse.urlencode(q)
    while url and len(uit) < 2000:
        d = json.loads(haal(url, robots=False))
        for a in d.get("data", []):
            uit.append({"platform": "meta", "ad_id": a["id"], "merk": merk["id"], "titel": (a.get("ad_creative_link_titles") or [None])[0],
                        "tekst": (a.get("ad_creative_bodies") or [None])[0], "url": f"https://www.facebook.com/ads/library/?id={a['id']}",
                        "start": (a.get("ad_delivery_start_time") or "")[:10] or None,
                        "eind": (a.get("ad_delivery_stop_time") or "")[:10] or None,
                        "vertoningen": a.get("eu_total_reach") and f"bereik EU {a['eu_total_reach']}"})
        url = d.get("paging", {}).get("next")
    return uit


def youtube(merk):
    ns = {"a": "http://www.w3.org/2005/Atom", "y": "http://www.youtube.com/xml/schemas/2015", "m": "http://search.yahoo.com/mrss/"}
    uit = []
    for kanaal in merk["youtube"]:
        for e in ET.fromstring(haal(f"https://www.youtube.com/feeds/videos.xml?channel_id={kanaal}", robots=False)).findall("a:entry", ns):
            vid, st = e.findtext("y:videoId", None, ns), e.find(".//m:statistics", ns)
            uit.append({"id": vid, "merk": merk["id"], "titel": e.findtext("a:title", None, ns), "gepubliceerd": e.findtext("a:published", "", ns)[:10],
                        "url": f"https://www.youtube.com/watch?v={vid}", "weergaven": st is not None and int(st.get("views", 0)) or None})
    return uit


def nieuws(merk):
    q = urllib.parse.urlencode({"q": merk["nieuws"] + " when:1y", "hl": "nl", "gl": "NL", "ceid": "NL:nl"})
    uit = []
    for i in ET.fromstring(haal("https://news.google.com/rss/search?" + q, robots=False)).iter("item"):
        titel, bron = i.findtext("title") or "", i.findtext("source")
        if bron and titel.endswith(" - " + bron):
            titel = titel[: -len(bron) - 3]
        dag = dt.datetime.strptime(i.findtext("pubDate")[5:16], "%d %b %Y").date()
        uit.append({"merk": merk["id"], "titel": titel, "bron": bron, "url": i.findtext("link"), "dag": str(dag)})
    return sorted(uit, key=lambda n: n["dag"], reverse=True)[:40]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--uit", default=str(HIER / "uitvoer"))
    ap.add_argument("--merk", nargs="*")
    ap.add_argument("--bron", nargs="*")
    ap.add_argument("--bekend")
    args = ap.parse_args()
    if args.bekend and pathlib.Path(args.bekend).exists():
        grens = str(VANDAAG - dt.timedelta(days=21))
        BEKEND.update({a["ad_id"]: a for a in json.loads(pathlib.Path(args.bekend).read_text("utf-8")).get("advertenties", [])
                       if a["platform"] == "bing" and a["start"] and a["eind"] and a["eind"] < grens})
    merken = [m for m in json.loads((HIER / "merken.json").read_text("utf-8")) if not args.merk or m["id"] in args.merk]
    res = {k: [] for k in ("paginas", "teksten", "prijzen", "advertenties", "videos", "nieuws", "sitemap_compleet", "bronnen")}

    def meld(merk, bron, aantal, fout=None):
        res["bronnen"].append({"merk": merk["id"], "bron": bron, "status": "fout" if fout else "ok", "aantal": aantal, "reden": fout})
        print(f"{merk['id']:<11} {bron:<14} {aantal:>5}  {fout or 'ok'}")

    def taak(merk, bron, soort, fn, *a):
        try:
            r = fn(merk, *a)
            return merk, bron, soort, r, None
        except Overgeslagen as e:
            return merk, bron, soort, [], str(e)
        except Exception as e:
            return merk, bron, soort, [], f"{type(e).__name__}"

    wil = lambda bron: not args.bron or bron in args.bron
    with cf.ThreadPoolExecutor(16) as ex:
        ronde = []
        for m in merken:
            for sleutel, bron, soort, fn in (("sitemaps", "website", "paginas", sitemap), ("bing", "bing", "advertenties", bing),
                                             ("youtube", "youtube", "videos", youtube), ("nieuws", "nieuws", "nieuws", nieuws)):
                if m.get(sleutel) and (wil(bron) or (bron == "website" and wil("actiepaginas"))):
                    ronde.append(ex.submit(taak, m, bron, soort, fn))
            if m.get("meta_paginas") and os.environ.get("META_AD_LIBRARY_TOKEN") and wil("meta"):
                ronde.append(ex.submit(taak, m, "meta", "advertenties", meta))
            for u in m.get("prijspaginas", []) if wil("prijzen") else []:
                ronde.append(ex.submit(taak, m, "prijzen", "prijzen", prijzen, u))
        samen = {}
        for f in cf.as_completed(ronde):
            m, bron, soort, r, fout = f.result()
            res[soort] += r
            if bron == "website" and not fout and r:
                res["sitemap_compleet"].append(m["id"])
            s = samen.setdefault((m["id"], bron), [m, bron, 0, None])
            s[2] += len(r)
            s[3] = s[3] or fout
        # Tweede ronde: vaste pagina's plus actiepagina's die recent zijn gewijzigd of geen datum hebben.
        tekst = []
        for m in merken:
            patroon = m.get("prijs_uit_sitemap")
            if patroon and wil("prijzen"):
                urls = [p["url"] for p in res["paginas"] if p["merk"] == m["id"] and re.search(patroon, p["url"])][:40]
                tekst += [ex.submit(taak, m, "prijzen", "prijzen", prijzen, u) for u in urls]
            if m.get("kortingsduur_op_product"):
                tekst += [ex.submit(taak, m, "prijzen", "prijzen", kortingsduur, p) for p in res["prijzen"] if p["merk"] == m["id"]]
            if not wil("actiepaginas"):
                continue
            urls = list(m.get("kernpaginas", []))
            kand = [p for p in res["paginas"] if p["merk"] == m["id"] and ACTIE.search(urllib.parse.urlsplit(p["url"]).path)
                    and not GEEN_ACTIE.search(p["url"])
                    and urllib.parse.urlsplit(p["url"]).path.count("/") <= 4]
            kand.sort(key=lambda p: p["gewijzigd"] or "", reverse=True)
            grens = str(VANDAAG - dt.timedelta(days=60))
            urls += [p["url"] for p in kand if (p["gewijzigd"] is None or p["gewijzigd"] > grens) and p["url"] not in urls][:14]
            tekst += [ex.submit(taak, m, "actiepaginas", "teksten", lambda mm, u: [paginatekst(mm, u)], u) for u in urls]
        for f in cf.as_completed(tekst):
            m, bron, soort, r, fout = f.result()
            res[soort] += r
            s = samen.setdefault((m["id"], bron), [m, bron, 0, None])
            s[2] += len(r)
            s[3] = s[3] or (fout if fout != "robots.txt" else None)
    for m, bron, n, fout in sorted(samen.values(), key=lambda s: (s[0]["id"], s[1])):
        if bron == "bing" and not fout:
            zonder = sum(1 for a in res["advertenties"] if a["merk"] == m["id"] and a["platform"] == "bing" and not a["start"])
            fout = f"{zonder} advertenties zonder datum" if zonder > n * 0.1 else None
        meld(m, bron, n, fout or (None if n else "niets gevonden"))
    for m in merken:
        if not m.get("sitemaps"):
            meld(m, "website", 0, "site blokkeert automatische bezoeken")
        if not (m.get("meta_paginas") and os.environ.get("META_AD_LIBRARY_TOKEN")):
            meld(m, "meta", 0, "nog geen toegang tot de Meta Ad Library API")

    if args.merk or args.bron:
        del res["bronnen"]
    res.update(dag=str(VANDAAG), merken=[{k: m.get(k, False) for k in ("id", "naam", "is_eigen")} for m in merken])
    uit = pathlib.Path(args.uit)
    uit.mkdir(parents=True, exist_ok=True)
    (uit / "verzameling.json").write_text(json.dumps(res, ensure_ascii=False), "utf-8")
    print("klaar:", {k: len(v) for k, v in res.items() if isinstance(v, list)})


if __name__ == "__main__":
    main()
