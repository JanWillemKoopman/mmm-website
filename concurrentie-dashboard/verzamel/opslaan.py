#!/usr/bin/env python3
"""Praat met Supabase.

  opslaan.py verzameling BESTAND.json   verzamelde data opslaan
  opslaan.py werkset BESTAND.json       alles ophalen wat nodig is voor de analyse
  opslaan.py analyse BESTAND.json       de analyse opslaan (wordt eerst gecontroleerd)

De sleutel komt uit SUPABASE_SECRET_KEY. In een cloudsessie met een netwerkgeheim voor
Supabase vult de proxy de sleutel zelf in en is de variabele niet nodig.
"""
import json, os, re, sys, urllib.error, urllib.request

PROJECT = os.environ.get("SUPABASE_URL", "https://pzpoptfljgrskebnuggt.supabase.co")
SLEUTEL = os.environ.get("SUPABASE_SECRET_KEY", "wordt-door-proxy-ingevuld")
ZEKER = {"bevestigd", "gemeten", "gezien"}


def rpc(naam, body):
    req = urllib.request.Request(f"{PROJECT}/rest/v1/rpc/{naam}", json.dumps(body).encode(),
                                 {"apikey": SLEUTEL, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"Supabase weigerde {naam}: HTTP {e.code} {e.read().decode()[:400]}")


def controleer(a, merken):
    f = [f"'{k}' ontbreekt" for k in ("titel", "samenvatting", "belangrijkste", "acties", "merken", "campagnes", "niet_gemeten") if not a.get(k)]
    ids = set()
    for c in a.get("campagnes", []):
        n = c.get("id", "?")
        if n in ids:
            f.append(f"campagne {n}: id komt dubbel voor")
        ids.add(n)
        if c.get("merk") not in merken:
            f.append(f"campagne {n}: onbekend merk {c.get('merk')}")
        for k in ("start", "eind"):
            d, z = c.get(k), c.get(k + "_zekerheid")
            if d and not re.fullmatch(r"\d{4}-\d\d-\d\d", d):
                f.append(f"campagne {n}: {k} moet JJJJ-MM-DD zijn")
            if bool(d) != bool(z) or (z and z not in ZEKER):
                f.append(f"campagne {n}: {k} en {k}_zekerheid horen bij elkaar ({', '.join(sorted(ZEKER))})")
        if c.get("start") and c.get("eind") and c["start"] > c["eind"]:
            f.append(f"campagne {n}: eindigt voor de start")
        if not c.get("bewijs"):
            f.append(f"campagne {n}: geen bewijs")
    for p in a.get("belangrijkste", []):
        if not p.get("bewijs"):
            f.append(f"punt '{p.get('kop')}': geen bewijs")
    for b in [b for x in a.get("campagnes", []) + a.get("belangrijkste", []) for b in x.get("bewijs", [])]:
        if not str(b.get("url", "")).startswith("https://"):
            f.append(f"bewijs '{b.get('label')}': geen https-link")
    return f


def main():
    if len(sys.argv) != 3 or sys.argv[1] not in ("verzameling", "werkset", "analyse"):
        sys.exit(__doc__)
    soort, pad = sys.argv[1:]
    if soort == "werkset":
        d = rpc("concurrentie_werkset", {})
        json.dump(d, open(pad, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print("werkset:", {k: len(v) for k, v in d.items() if isinstance(v, (list, dict))})
        return
    d = json.load(open(pad, encoding="utf-8"))
    if soort == "analyse":
        fouten = controleer(d, {m["id"] for m in rpc("concurrentie_werkset", {})["merken"]})
        if fouten:
            sys.exit("Niet opgeslagen:\n- " + "\n- ".join(fouten))
    print(rpc("concurrentie_opslaan", {"p_soort": soort, "p_data": d}))


if __name__ == "__main__":
    main()
