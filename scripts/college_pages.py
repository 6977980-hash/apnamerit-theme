#!/usr/bin/env python3
"""College pages (audit 2026-11-01 G-07): writes one data/pages.json entry per Punjab public MBBS
college from data/universities/uhs.json (`colleges`, Final/1st merit rows, `list_trail`).

Usage:  python3 scripts/college_pages.py          rewrite the entries in data/pages.json
        python3 scripts/college_pages.py --check  exit 1 if data/pages.json differs (check.py runs this)

Every figure in the answer, FAQ and Roman Urdu text comes from the data; the tables are rendered live
by [am_college] (inc/colleges.php). Years are literal (the data's own year); the title uses {year:uhs}.
"""
from __future__ import annotations

import json
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGES = ROOT / "data/pages.json"
UHS = ROOT / "data/universities/uhs.json"
PREFIX = "/mdcat-merit-list/"
TODAY = "2026-11-01"
TRAIL_CHECKED = "2026-12-11"  # newest UHS 2026-27 list read on the list portal; update when a newer list is added


SESSION = "2026-27"  # rendered {session:uhs} (data/calendar.json seasons.uhs.session), for title length only


def title_year(t: str) -> str:
    """UHS page titles carry the current session (owner 2026-11-21): {session:uhs} if it fits, else {season_year}."""
    full = t.replace("{y}", "{session:uhs}")
    return full if len(full.replace("{session:uhs}", SESSION)) <= 60 else t.replace("{y}", "{season_year}")

def pct(v: float) -> str:
    return f"{v:.2f}%"


def ordinal(n: int) -> str:
    suf = "th" if 10 <= n % 100 <= 20 else {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th")
    return f"{n}{suf}"


def mdcat_needed(uhs: dict, target: float, marks: float) -> int:
    f = uhs["formulas"][0]
    fixed = sum(marks / p["total"] * p["weight"] for p in f["parts"] if p["key"] != "mdcat")
    md = next(p for p in f["parts"] if p["key"] == "mdcat")
    need = math.ceil((target - fixed) / md["weight"] * md["total"] - 1e-9)
    return need if need <= md["total"] else 0


def fit(desc: str, extras: list[str]) -> str:
    """Description of 140-155 characters: add optional phrases until it fits."""
    for e in extras:
        if len(desc) >= 140:
            break
        if len(desc) + len(e) <= 155:
            desc += e
    return desc


def newest_list(trail: list[dict], program: str, campus: str, after: int) -> dict | None:
    """Newest list of a session newer than `after` (UHS list_trail/private_trail), or None."""
    rows = [t for t in trail if t["program"] == program and t["campus"] == campus and t["year"] > after]
    return max(rows, key=lambda t: (t["year"], t["list_no"]), default=None)


def newest_head(s: str, nl: dict, x: float, year: int, kind: str = "") -> str:
    """Description start: newest session's newest list, then last year's final list."""
    ny, k = nl["year"], nl["list_no"]
    head = f"{s} merit {ny}-{str(ny + 1)[2:]}: MBBS closed at {pct(nl['closing'])} in the {ordinal(k)} UHS{kind} list"
    if len(head) > 95:  # long names: drop "MBBS"
        head = head.replace(": MBBS closed at", ": closed at")
    return head + f", {pct(x)} in the final {year} list"


def build(uhs: dict) -> list[dict]:
    rows = [r for r in uhs["merit"] if r["program"] == "MBBS (public)" and r["category"] == "Open merit"]
    years = sorted({r["year"] for r in rows if r["list"] == "Final"})
    new, old = years[-1], (years[-2] if len(years) > 1 else None)
    final = {r["campus"]: r for r in rows if r["year"] == new and r["list"] == "Final"}
    first = {r["campus"]: r for r in rows if r["year"] == new and r["list"] == "1st"}
    prev = {r["campus"]: r for r in rows if r["year"] == old and r["list"] == "Final"} if old else {}
    order = sorted(final, key=lambda c: -final[c]["closing"])
    n = len(order)
    lists = max((t["list_no"] for t in uhs.get("list_trail", []) if t["year"] == new), default=0)
    out = []
    for i, campus in enumerate(order):
        meta = uhs["colleges"][campus]
        s, path = meta["short"], meta["path"]
        tn = meta.get("title_name", s)
        x = final[campus]["closing"]
        y = first[campus]["closing"]
        z = prev.get(campus, {}).get("closing")
        m1, m2 = mdcat_needed(uhs, x, 1000), mdcat_needed(uhs, x, 1050)
        above = order[i - 1] if i > 0 else None
        below = order[i + 1] if i < n - 1 else None
        drop = round(y, 2) - round(x, 2)  # printed values, so the text adds up
        nb = []
        if above:
            nb.append(f"{uhs['colleges'][above]['short']} ({pct(final[above]['closing'])}) above")
        if below:
            nb.append(f"{uhs['colleges'][below]['short']} ({pct(final[below]['closing'])}) below")
        yoy = ""
        if z is not None:
            d = x - z
            yoy = f", {'down' if d < 0 else 'up'} from {pct(z)} in the final {old} list"
        answer = (f"{campus} closed at {pct(x)} on open merit in the {ordinal(lists)} and final {new} UHS selection list "
                  f"for public MBBS, after {pct(y)} in the 1st list{yoy}. It had the {'highest' if i == 0 else 'lowest' if i == n - 1 else ordinal(i + 1) + ' highest'} closing merit "
                  f"of the {n} Punjab public medical colleges.")
        nf = max((r for r in rows if r["campus"] == campus and r["list"] == "1st" and r["year"] > new), key=lambda r: r["year"], default=None)
        if nf:
            ny = nf["year"]
            nsess = f"{ny}-{str(ny + 1)[2:]}"
            d1 = round(nf["closing"], 2) - round(y, 2)
            answer += f" In the {nsess} 1st list it closed at {pct(nf['closing'])}, {abs(d1):.2f} points {'lower' if d1 < 0 else 'higher'} than the {new} 1st list."
        nl = newest_list(uhs.get("list_trail", []), "MBBS (public)", campus, new)
        if nf and nl and nl["list_no"] > 1:  # cross-check 2026-12-11 X01: the newest list, not the 1st, is the current figure
            answer += f" The newest {nsess} list so far, the {ordinal(nl['list_no'])}, closed at {pct(nl['closing'])} (not final yet)."
            nq = (f"{pct(nl['closing'])} on open merit in the {ordinal(nl['list_no'])} UHS selection list for public MBBS of {nsess}, the newest list so far "
                  f"(1st list: {pct(nf['closing'])}). More lists can follow, so it is not final; in {new} the final list closed at {pct(x)}.")
        elif nf:
            nq = f"{pct(nf['closing'])} on open merit in the 1st UHS selection list for public MBBS of {nsess} (the {new} 1st list closed at {pct(y)}). Later lists usually close a little lower; in {new} the final list closed at {pct(x)}."
        faq = ([{"q": f"What is the {s} merit in {nsess}?", "a": nq}] if nf else []) + [
            {"q": f"What was the {s} merit in {new}?",
             "a": f"{pct(x)} on open merit in the {ordinal(lists)} and final UHS selection list for public MBBS ({new}-{str(new + 1)[2:]} session). The 1st list closed at {pct(y)}."},
        ]
        if z is not None:
            faq.append({"q": f"What was the {s} merit in {old}?",
                        "a": f"{pct(z)} in the last {old} UHS selection list (open merit), so {new} closed {abs(round(x, 2) - round(z, 2)):.2f} points {'lower' if x < z else 'higher'}."})
        faq += [
            {"q": f"How many MDCAT marks are needed for {s}?",
             "a": f"With 1000/1100 in both FSc and Matric, about {m1}/180 in MDCAT reaches {pct(x)}, the {new} final closing merit. With 1050/1100 in both, about {m2}/180."},
            {"q": f"How much did {s} merit drop from the 1st to the final list?",
             "a": f"{drop:.2f} points in {new}: from {pct(y)} in the 1st list to {pct(x)} in the {ordinal(lists)} list."},
            {"q": f"Where does {s} rank among Punjab public medical colleges?",
             "a": f"{ordinal(i + 1)} of {n} by {new} final closing merit" + (f", with {' and '.join(nb)}." if nb else ".")},
        ]
        st = uhs.get("seats", {}).get("mbbs", {}).get(campus)
        fee = uhs.get("fee", {})
        if st:
            faq.append({"q": f"How many MBBS seats does {s} have?",
                        "a": f"{st['total']} MBBS seats for session {uhs['seats']['session']}, of which {st['open']} are open merit (UHS prospectus {uhs['seats']['session']}, seat allocation)."})
        if fee.get("mbbs"):
            faq.append({"q": f"What is the MBBS fee at {s}?",
                        "a": f"Rs {fee['mbbs'][0]:,} in the first year (Rs {fee['tuition']:,} tuition plus admission fee and charges) and about Rs {fee['mbbs'][1]:,} a year after that, for session {fee['session']}. The fee is the same at every Punjab public medical college."})
        faq += [
            {"q": f"{s} ka merit kitna jata hai?", "lang": "ur-Latn",
             "a": f"{new} ki final UHS list mein {s} ka open merit {pct(x)} par close hua" + (f"; {old} mein {pct(z)} tha." if z is not None else ".") + (f" {nsess} ki pehli list mein {pct(nf['closing'])} raha" + (f", aur ab tak ki newest ({ordinal(nl['list_no'])}) list mein {pct(nl['closing'])}." if nl and nl["list_no"] > 1 else ".") if nf else "")},
            {"q": f"{s} ke liye MDCAT mein kitne number chahiye?", "lang": "ur-Latn",
             "a": f"FSc aur Matric dono 1000/1100 hon to taqreeban {m1}/180, aur dono 1050/1100 hon to taqreeban {m2}/180 ({new} ke merit {pct(x)} ke hisaab se)."},
        ]
        ru = (f"<p>{campus} ka MBBS open merit {new} ki final UHS list mein <strong>{pct(x)}</strong> par close hua. "
              f"Pehli list mein yeh {pct(y)} tha, yani aakhri list tak {drop:.2f} points neeche aaya.</p>"
              f"<p>FSc aur Matric dono 1000/1100 hon to is merit tak pohanchne ke liye MDCAT mein taqreeban {m1}/180 chahiye. "
              f"Apna aggregate <a href=\"/mdcat-aggregate-calculator/\">MDCAT aggregate calculator</a> se nikalein.</p>")
        if nl:  # GSC audit 2026-12-06: lead with the newest session's newest list, searchers type 2026
            head = newest_head(s, nl, x, new)
            end = ". Every list, rank and MDCAT needed." if len(head) <= 119 else ". Every list and rank."
            desc = fit(head, [end, " Official UHS data.", " Updated."])
        else:
            desc = fit(f"{s} MBBS closing merit {new}: {pct(x)} in the final UHS list, {pct(y)} in the 1st list",
                       ([f", {pct(z)} in {old}"] if z is not None else []) + [". Every list, rank and MDCAT needed.", " Official UHS data.", " Updated."])
        f24 = prev.get(campus, {})
        sources = [
            {"label": f"UHS {ordinal(lists)} and final selection list, public MBBS {new} (open merit)", "url": final[campus]["source_url"], "fetched": "2026-10-31"},
            {"label": f"UHS 1st to {ordinal(lists)} selection lists, public MBBS {new}", "url": f"https://uhs.edu.pk/1selecionlistpublicom{str(new)[2:]}.php", "fetched": TODAY},
        ]
        if nf:
            sources.insert(0, {"label": f"UHS 1st selection list, public MBBS {nsess} (open merit)", "url": nf["source_url"], "fetched": "2026-11-20"})
        if nf and nl and nl["list_no"] > 1:
            sources.insert(0, {"label": f"UHS {ordinal(nl['list_no'])} selection list, public MBBS {nsess} (open merit)", "url": nl["source_url"], "fetched": TRAIL_CHECKED})
        if f24:
            sources.append({"label": f"UHS last selection list {old}, {s} (open merit)", "url": f24["source_url"], "fetched": "2026-10-31"})
        if uhs.get("seats", {}).get("mbbs", {}).get(campus):
            sources.append({"label": f"UHS MBBS/BDS Prospectus, Session {uhs['seats']['session']}: seat allocation (p. 38) and fee (p. 61)", "url": uhs["seats"]["source_url"], "fetched": TODAY})
        related = ["/mdcat-merit-list/", "/mdcat-aggregate-calculator/"]
        related += [uhs["colleges"][c]["path"] for c in (above, below) if c]
        related += ["/uhs-mbbs-admission/", "/mdcat-passing-marks/"]
        out.append({
            "path": path,
            "keyword": f"{s.lower()} merit",
            # Title year = current UHS session (owner 2026-11-21); page figures keep their data year.
            # Same wording as before; "2026-27" where it fits in 60 characters, else "2026" ({season_year}).
            # GSC gap queries 2026-12-11: searchers type the full name and "merit list" (title_name in uhs.json).
            "title": title_year(next((t for t in (f"{tn} Merit List {{y}}: MBBS Closing Merit", f"{tn} Merit List {{y}}: Closing Merit")
                                      if len(t.replace("{y}", SESSION)) <= 60), f"{tn} Merit List {{y}}")),
            "description": desc,
            "h1": f"{campus} MBBS Merit {{session:uhs}}",  # cross-check R-02: same session as the title
            "crumb": f"{s} merit",
            "parents": ["/mdcat-merit-list/"],
            "type": "content",
            "template": "default",
            "published": TODAY,
            "updated_from_data": True,
            "college": meta["slug"],
            "answer": answer,
            "answer_source": final[campus]["source_url"],
            "content": f"[am_college uni=\"uhs\" college=\"{meta['slug']}\"]",
            "faq": faq,
            "roman_urdu": ru,
            "ru_heading": f"{s} ka merit kitna jata hai?",
            "sources": sources,
            "related": related,
        })
    return out


NUMS = ROOT / "data/universities/nums.json"


def build_private(uni: dict, uhs: dict) -> list[dict]:
    """Private college pages (GSC audit 2026-11-12): UHS private MBBS colleges and NUMS colleges
    in `private_colleges`, rendered live by [am_pcollege]."""
    nums = uni["slug"] == "nums"
    us = uni["short"]
    rows = [r for r in uni["merit"] if r["program"] == "MBBS (private)" and r["category"] == "Open merit"]
    newest = {}
    for r in rows:
        if r["list"] in ("1st", "1st list"):
            continue
        if r["campus"] not in newest or r["year"] > newest[r["campus"]]["year"]:
            newest[r["campus"]] = r
    top = max(r["year"] for r in newest.values())
    newest = {c: r for c, r in newest.items() if r["year"] == top}
    order = sorted(newest, key=lambda c: -newest[c]["closing"])
    n = len(order)
    trail = uni.get("private_trail", [])
    lists = max((t["list_no"] for t in trail if t["program"] == "MBBS (private)"), default=0)
    out = []
    for campus, meta in uni.get("private_colleges", {}).items():
        s, path, slug = meta["short"], meta["path"], meta["slug"]
        r = newest[campus]
        x, year = r["closing"], r["year"]
        i = order.index(campus)
        rank = "highest" if i == 0 else "lowest" if i == n - 1 else ordinal(i + 1) + " highest"
        fu = uni if uni.get("formulas") else uhs  # NUMS: NUMS MDCAT out of 200; UHS: PM&DC MDCAT out of 180
        mp = next(p for p in fu["formulas"][0]["parts"] if p["key"] == "mdcat")
        T, tn = mp["total"], mp["label"]
        m0, m1 = mdcat_needed(fu, x, 900), mdcat_needed(fu, x, 1000)
        floor = math.ceil(0.55 * T - 1e-9)  # MBBS pass mark, 55% (Punjab admission policy 2026-27, para 3; NUMS 2026-27 notice)

        def mr(m: int) -> str:
            return f"{m}/{T}" if m >= floor else f"{floor}/{T} (MBBS ke liye kam az kam 55%)"
        sess = f"{year}-{str(year + 1)[2:]}"
        tok = "{year:nums}" if nums else "{year:uhs}"
        nf = None
        if nums:
            fin = r.get("note", "").startswith("Eighth and final")  # NUMS called the 8th 2026-27 list its last (28 Dec 2026)
            en, ru_l = ("8th and final", "8th aur final") if fin else ("newest", "newest")
            prev = next((p for p in rows if p["campus"] == campus and p["year"] == year - 1 and p["list"] not in ("1st", "1st list")), None)
            z = prev["closing"] if prev else None
            answer = (f"{campus} closed at {pct(x)} on open merit in NUMS's {en} {sess} MBBS selection list"
                      + (f", {'down' if x < z else 'up'} from {pct(z)} in {year - 1}-{str(year)[2:]}" if z is not None else "")
                      + f". It had the {rank} closing merit of the {n} NUMS-affiliated private MBBS colleges.")
            faq = [{"q": f"What was the {s} merit in {sess}?",
                    "a": f"{pct(x)} on open merit, the lowest aggregate in NUMS's {en} {sess} MBBS selection list for {s}."}]
            if z is not None:
                faq.append({"q": f"What was the {s} merit in {year - 1}-{str(year)[2:]}?",
                            "a": f"{pct(z)} in the last NUMS selection list of session {year - 1}-{str(year)[2:]}, so {sess} closed {abs(round(x, 2) - round(z, 2)):.2f} points {'lower' if x < z else 'higher'}."})
            desc_head = f"{s} merit list {sess}: MBBS closed at {pct(x)} in the {en} NUMS list" + (f", {pct(z)} in {year - 1}-{str(year)[2:]}" if z is not None else "")
            ru_figs = f"NUMS ki {ru_l} {sess} list mein {s} ka MBBS open merit <strong>{pct(x)}</strong> par close hua" + (f"; {year - 1}-{str(year)[2:]} mein {pct(z)} tha." if z is not None else ".")
            ans_src = r["source_url"]
        else:
            first = next(p for p in rows if p["campus"] == campus and p["year"] == year and p["list"] == "1st")
            y = first["closing"]
            drop = round(y, 2) - round(x, 2)
            answer = (f"{campus} closed at {pct(x)} on open merit in the {ordinal(lists)} and final {year} UHS private MBBS selection list, "
                      f"after {pct(y)} in the 1st list. It had the {rank} closing merit of the {n} private medical colleges in Punjab.")
            faq = [{"q": f"What was the {s} merit in {year}?",
                    "a": f"{pct(x)} on open merit in the {ordinal(lists)} and final UHS private MBBS selection list ({sess} session). The 1st list closed at {pct(y)}."},
                   {"q": f"How much did {s} merit drop from the 1st to the final list?",
                    "a": f"{drop:.2f} points in {year}: from {pct(y)} in the 1st list to {pct(x)} in the {ordinal(lists)} list."}]
            desc_head = f"{s} merit list {year}: MBBS closed at {pct(x)} in the final UHS private list, {pct(y)} in the 1st list"
            ru_figs = (f"{year} ki final UHS private list mein {s} ka MBBS open merit <strong>{pct(x)}</strong> par close hua. "
                       f"Pehli list mein yeh {pct(y)} tha.")
            ans_src = r["source_url"]
            # Newer season's 1st list (shown live by am_college_new_first): answer, FAQ, Roman Urdu, source.
            nf = max((p for p in rows if p["campus"] == campus and p["list"] == "1st" and p["year"] > year), key=lambda p: p["year"], default=None)
            if nf:
                ny = nf["year"]
                nsess = f"{ny}-{str(ny + 1)[2:]}"
                d1 = round(nf["closing"], 2) - round(y, 2)
                answer += f" In the {nsess} 1st list it closed at {pct(nf['closing'])}, {abs(d1):.2f} points {'lower' if d1 < 0 else 'higher'} than the {year} 1st list."
                faq.insert(0, {"q": f"What is the {s} merit in {nsess}?",
                               "a": f"{pct(nf['closing'])} on open merit in the 1st UHS private MBBS selection list of {nsess} (the {year} 1st list closed at {pct(y)}). Later lists usually close lower; in {year} the final list closed at {pct(x)}."})
                ru_figs += f" {nsess} ki pehli list mein {s} ka merit <strong>{pct(nf['closing'])}</strong> raha."
                nl = newest_list(trail, "MBBS (private)", campus, year)
                if nl and nl["list_no"] > 1:  # cross-check 2026-12-11 X01: newest list is the current figure
                    k = ordinal(nl["list_no"])
                    answer += f" The newest {nsess} list so far, the {k}, closed at {pct(nl['closing'])} (not final yet)."
                    faq[0]["a"] = (f"{pct(nl['closing'])} on open merit in the {k} UHS private MBBS selection list of {nsess}, the newest list so far "
                                   f"(1st list: {pct(nf['closing'])}). More lists can follow, so it is not final; in {year} the final list closed at {pct(x)}.")
                    ru_figs += f" Ab tak ki newest ({k}) list mein <strong>{pct(nl['closing'])}</strong>."
        faq.append({"q": f"How many {tn} marks are needed for {s}?",
                    "a": (f"With 1000/1100 in both FSc and Matric, about {m1}/{T} in {tn} reaches {pct(x)}, the {year} closing merit. With 900/1100 in both, about {m0}/{T}."
                          if m1 >= floor else
                          f"The {tn} pass mark is the real limit: at least {floor}/{T} (55%) for MBBS. The {year} closing merit of {pct(x)} needed only about {m1}/{T} with 1000/1100 in FSc and Matric, or {m0}/{T} with 900/1100.")})
        nb = [f"{uni['private_colleges'].get(c, {}).get('short', c)} ({pct(newest[c]['closing'])})" for c in (order[i - 1] if i > 0 else None, order[i + 1] if i < n - 1 else None) if c]
        faq.append({"q": f"Where does {s} rank among private medical colleges?",
                    "a": f"{ordinal(i + 1)} of {n} {us} private MBBS colleges by {year} closing merit" + (f", between {' and '.join(nb)}." if len(nb) == 2 else f", next to {nb[0]}." if nb else ".")})
        bds = meta.get("bds_campus")
        if bds:
            b = sorted([p for p in uni["merit"] if p["program"].startswith("BDS") and p["campus"] == bds and p["category"] == "Open merit"], key=lambda p: (p["year"], p["list"]))
            if nums:
                bn = [p for p in b if p["list"] not in ("1st", "1st list")]
                if bn:  # BDS lists come out weeks after MBBS: name the BDS list's own session
                    by = bn[-1]["year"]
                    faq.append({"q": f"What was the BDS merit at {s}?", "a": f"{pct(bn[-1]['closing'])} in NUMS's newest {by}-{str(by + 1)[2:]} BDS list ({bds})."})
            else:
                b1 = next((p for p in b if p["year"] == year and p["list"] == "1st"), None)
                bl = next((p for p in b if p["year"] == year and p["list"] != "1st"), None)
                if b1 and bl:
                    faq.append({"q": f"What was the BDS merit at {s}?",
                                "a": f"{pct(bl['closing'])} in the {bl['list']} UHS private BDS list of {year} ({bds}), after {pct(b1['closing'])} in the 1st list."})
        faq += [
            {"q": f"{s} ka merit kitna jata hai?", "lang": "ur-Latn",
             "a": re.sub(r"</?strong>", "", ru_figs)},
            {"q": f"{s} ke liye {tn} mein kitne number chahiye?", "lang": "ur-Latn",
             "a": (f"FSc aur Matric dono 1000/1100 hon to taqreeban {m1}/{T}, aur dono 900/1100 hon to taqreeban {m0}/{T} ({year} ke merit {pct(x)} ke hisaab se)."
                   if m1 >= floor else f"MBBS ke liye {tn} mein kam az kam {floor}/{T} (55%) zaroori hain. {year} ka merit {pct(x)} is se kam number par bhi pura ho jata tha.")},
        ]
        ru = (f"<p>{ru_figs}</p><p>FSc aur Matric dono 1000/1100 hon to is merit tak pohanchne ke liye {tn} mein taqreeban {mr(m1)} chahiye. "
              f"Apna aggregate <a href=\"{fu.get('calculator_path', '/mdcat-aggregate-calculator/')}\">{'NUMS' if nums else 'MDCAT'} aggregate calculator</a> se nikalein.</p>")
        first = ". Every list, rank and MDCAT needed." if not nums else ". Rank and MDCAT needed."
        # Long college names: a shorter sentence end when the first one does not fit (155 characters).
        alt = [". Every list and rank."] if len(desc_head) + len(first) > 155 else []
        nl = None if nums else newest_list(trail, "MBBS (private)", campus, year)
        if nl:  # GSC audit 2026-12-06: newest session's newest list first
            desc_head = newest_head(s, nl, x, year, " private")
            alt = [". Every list and rank."] if len(desc_head) + len(first) > 155 else []
        desc = fit(desc_head, [first] + alt + [" Official data.", " Updated."])
        if nums:
            sources = [{"label": f"NUMS {en} {sess} MBBS selection list, {s}", "url": r["source_url"], "fetched": uni["updated"]}]
            if z is not None:
                sources.append({"label": f"NUMS last {year - 1}-{str(year)[2:]} MBBS selection list, {s}", "url": prev["source_url"].replace("http://", "https://", 1), "fetched": "2026-11-01"})
            sources.append({"label": f"NUMS: merit lists for private-sector affiliated medical colleges, MBBS open merit, session 2025-26",
                            "url": "https://numspak.edu.pk/news-detail/merit-lists-of-candidates-for-admission-in-private-sector-affiliated-medical-colleges-for-mbbs-open-merit-session-2025-26", "fetched": "2026-10-31"})
            parents, hub = ["/nums-merit-list/"], "/nums-merit-list/"
        else:
            sources = [{"label": f"UHS {ordinal(lists)} and final selection list, private MBBS {year} (open merit)", "url": r["source_url"], "fetched": "2026-11-12"},
                       {"label": f"UHS 1st to {ordinal(lists)} selection lists, private MBBS {year}", "url": f"https://uhs.edu.pk/1selecionlistprivateom{str(year)[2:]}.php", "fetched": "2026-11-12"}]
            if nf:
                sources.insert(0, {"label": f"UHS 1st selection list, private MBBS {nsess} (open merit)", "url": nf["source_url"], "fetched": "2026-11-20"})
                if nl and nl["list_no"] > 1:
                    sources.insert(0, {"label": f"UHS {ordinal(nl['list_no'])} selection list, private MBBS {nsess} (open merit)", "url": nl["source_url"], "fetched": TRAIL_CHECKED})
            if r.get("position_source_url"):
                sources.append({"label": f"UHS Final Order of Merit, private MBBS {year}", "url": r["position_source_url"], "fetched": "2026-11-05"})
            if bds:
                sources.append({"label": f"UHS 1st to 3rd selection lists, private BDS {year}", "url": f"https://uhs.edu.pk/1selecionlistprivatebdsom{str(year)[2:]}.php", "fetched": "2026-11-12"})
            parents, hub = ["/mdcat-merit-list/private/"], "/mdcat-merit-list/private/"
        related = [hub, "/mdcat-aggregate-calculator/", "/mdcat-merit-list/", "/compare/", "/uhs-mbbs-admission/" if not nums else "/mdcat-merit-list/private/", "/mdcat-passing-marks/"]
        out.append({
            "path": path,
            "keyword": f"{s.lower()} merit list",
            "title": (lambda t: t.replace("{y}", tok) if nums else title_year(t))(next(t for t in (f"{s} Merit List {{y}}: MBBS Closing Merit", f"{s} Merit List {{y}}: Closing Merit", f"{s} Merit {{y}}")
                          if len(t.replace("{y}", str(year))) <= 60)),
            "description": desc,
            "h1": f"{campus} Merit List {tok if nums else '{session:uhs}'}",  # cross-check R-02: same session as the title
            "crumb": f"{s} merit",
            "parents": parents,
            "type": "content",
            "template": "default",
            "published": "2026-11-12",
            "updated_from_data": True,
            "college": slug,
            "answer": answer,
            "answer_source": ans_src,
            "content": f"[am_pcollege uni=\"{uni['slug']}\" college=\"{slug}\"]",
            "faq": faq,
            "roman_urdu": ru,
            "ru_heading": f"{s} ka merit kitna jata hai?",
            "sources": sources,
            "related": related,
        })
    return out


def build_bds(uhs: dict) -> list[dict]:
    """BDS-only private colleges (GSC gap queries 2026-12-11, Margalla): `bds_colleges` in uhs.json,
    rendered live by [am_pcollege] with the college's `program`."""
    prog = "BDS (private)"
    rows = [r for r in uhs["merit"] if r["program"] == prog and r["category"] == "Open merit"]
    last = {}
    for r in rows:
        if r["list"] != "1st" and (r["campus"] not in last or r["year"] > last[r["campus"]]["year"]):
            last[r["campus"]] = r
    top = max(r["year"] for r in last.values())
    last = {c: r for c, r in last.items() if r["year"] == top}
    order = sorted(last, key=lambda c: -last[c]["closing"])
    n = len(order)
    md = next(p for p in uhs["formulas"][0]["parts"] if p["key"] == "mdcat")
    T = md["total"]
    floor = math.ceil(0.50 * T - 1e-9)  # BDS pass mark, 50% (PM&DC MDCAT regulations)
    out = []
    for campus, meta in uhs.get("bds_colleges", {}).items():
        s, path, slug = meta["short"], meta["path"], meta["slug"]
        r = last[campus]
        x, year, ln = r["closing"], r["year"], r["list"]
        y = next(p for p in rows if p["campus"] == campus and p["year"] == year and p["list"] == "1st")["closing"]
        i = order.index(campus)
        rank = "highest" if i == 0 else "lowest" if i == n - 1 else ordinal(i + 1) + " highest"
        sess = f"{year}-{str(year + 1)[2:]}"
        m0, m1 = mdcat_needed(uhs, x, 900), mdcat_needed(uhs, x, 1000)
        drop = round(y, 2) - round(x, 2)
        answer = (f"{campus} admits BDS students only, through UHS private-sector lists. It closed at {pct(x)} on open merit in the {ln} "
                  f"(latest published) {year} UHS private BDS selection list, after {pct(y)} in the 1st list, the {rank} of the {n} private dental colleges in Punjab.")
        need = (f"With 1000/1100 in both FSc and Matric, about {m1}/{T} in MDCAT reaches {pct(x)}. With 900/1100 in both, about {m0}/{T}."
                if m1 >= floor else
                f"The MDCAT pass mark is the real limit: at least {floor}/{T} (50%) for BDS. The {year} closing merit of {pct(x)} needed about {m1}/{T} with 1000/1100 in FSc and Matric.")
        ru_figs = (f"{year} ki {ln} (latest) UHS private BDS list mein {s} ka open merit <strong>{pct(x)}</strong> par close hua. "
                   f"Pehli list mein yeh {pct(y)} tha. Yahan sirf BDS hota hai, MBBS nahi.")
        faq = [{"q": f"What was the {s} BDS merit in {year}?",
                "a": f"{pct(x)} on open merit in the {ln} UHS private BDS selection list of {sess}, the latest UHS published. The 1st list closed at {pct(y)}."},
               {"q": f"How much did {s} merit drop from the 1st list?", "a": f"{drop:.2f} points in {year}: from {pct(y)} in the 1st list to {pct(x)} in the {ln} list."},
               {"q": f"Does {s} offer MBBS?", "a": f"No. In the UHS private-sector lists {campus} appears only for BDS (dentistry)."},
               {"q": f"How many MDCAT marks are needed for {s}?", "a": need},
               {"q": f"{s} ka merit kitna jata hai?", "lang": "ur-Latn", "a": re.sub(r"</?strong>", "", ru_figs)}]
        ru = (f"<p>{ru_figs}</p><p>BDS ke liye MDCAT mein kam az kam {floor}/{T} (50%) zaroori hain. "
              f"Apna aggregate <a href=\"/mdcat-aggregate-calculator/\">MDCAT aggregate calculator</a> se nikalein.</p>")
        desc = fit(f"{s} merit list {year}: BDS closed at {pct(x)} in the {ln} UHS private list, {pct(y)} in the 1st", [". Rank and MDCAT marks needed.", " BDS only.", " Official data."])
        out.append({
            "path": path,
            "keyword": f"{s.lower()} merit list",
            "title": title_year(next(t for t in (f"{s} Merit List {{y}}: BDS Closing Merit", f"{s} Merit {{y}}: BDS Closing Merit")
                                     if len(t.replace("{y}", SESSION)) <= 60)),
            "description": desc,
            "h1": f"{campus} Merit List {{session:uhs}}",
            "crumb": f"{s} merit",
            "parents": ["/mdcat-merit-list/bds/"],
            "type": "content",
            "template": "default",
            "published": "2026-12-11",
            "updated_from_data": True,
            "college": slug,
            "answer": answer,
            "answer_source": r["source_url"],
            "content": f"[am_pcollege uni=\"uhs\" college=\"{slug}\"]",
            "faq": faq,
            "roman_urdu": ru,
            "ru_heading": f"{s} ka merit kitna jata hai?",
            "sources": [{"label": f"UHS {ln} selection list, private BDS {year} (open merit)", "url": r["source_url"], "fetched": "2026-11-12"},
                        {"label": f"UHS 1st selection list, private BDS {year} (open merit)", "url": f"https://uhs.edu.pk/1selecionlistprivatebdsom{str(year)[2:]}.php", "fetched": "2026-11-12"}]
                       + ([{"label": f"UHS Final Order of Merit, private BDS {year}", "url": r["position_source_url"], "fetched": "2026-11-05"}] if r.get("position_source_url") else []),
            "related": ["/mdcat-merit-list/bds/", "/mdcat-merit-list/private/", "/mdcat-aggregate-calculator/", "/mdcat-passing-marks/", "/compare/", "/uhs-mbbs-admission/"],
        })
    return out


def hub_descriptions(uhs: dict) -> dict[str, str]:
    """GSC audit 2026-12-06: MDCAT hub and private hub descriptions lead with the newest list of the
    newest season (the pages show it live via [am_merit_table] / [am_newest_list])."""
    names = {**uhs.get("colleges", {}), **uhs.get("private_colleges", {})}

    def short(c: str) -> str:
        return names.get(c, {}).get("short") or c.split(",")[-1].strip()

    out = {}
    for path, program, trail in (("/mdcat-merit-list/", "MBBS (public)", "list_trail"), ("/mdcat-merit-list/private/", "MBBS (private)", "private_trail")):
        rows = [t for t in uhs.get(trail, []) if t["program"] == program]
        if not rows:
            continue
        y = max(t["year"] for t in rows)
        k = max(t["list_no"] for t in rows if t["year"] == y)
        r = sorted((t for t in rows if t["year"] == y and t["list_no"] == k), key=lambda t: -t["closing"])
        sess = f"{y}-{str(y + 1)[2:]}"
        if program == "MBBS (public)":
            d = (f"MDCAT merit list {sess}: college-wise MBBS closing merit in the {ordinal(k)} UHS list, "
                 f"{short(r[0]['campus'])} {pct(r[0]['closing'])} to {short(r[-1]['campus'])} {pct(r[-1]['closing'])}")
            out[path] = fit(d, [", with 2025 final lists and BDS.", ", with 2025 and BDS.", " Official UHS data."])
        else:
            def bare(c: str) -> str:
                return re.sub(r" Medical( & Dental)? College", "", short(c))
            d = (f"Private MBBS merit list {sess}: {ordinal(k)} UHS list closing merit of all {len(r)} Punjab private colleges, "
                 f"{bare(r[0]['campus'])} {pct(r[0]['closing'])} to {bare(r[-1]['campus'])} {pct(r[-1]['closing'])}")
            out[path] = fit(d, [", with 2025.", "."])
    return out


def private_hub_answer(uhs: dict) -> str:
    """GSC audit 2026-12-26: searchers of the private hub type the new session, so its answer block
    leads with the newest list; the last final list follows. Generated, so a new list needs no edit."""
    rows = [t for t in uhs["private_trail"] if t["program"] == "MBBS (private)"]
    y, k = max((t["year"], t["list_no"]) for t in rows)
    r = sorted((t for t in rows if (t["year"], t["list_no"]) == (y, k)), key=lambda t: -t["closing"])
    fin = [m for m in uhs["merit"] if m["program"] == "MBBS (private)" and m["category"] == "Open merit" and m["list"] != "1st"]
    fy = max(m["year"] for m in fin)
    f = sorted((m for m in fin if m["year"] == fy), key=lambda m: -m["closing"])
    low = sum(1 for t in r if t["closing"] <= 80)
    a = (f"In the newest {y}-{str(y + 1)[2:]} UHS private MBBS list (the {ordinal(k)}, open merit), {r[0]['campus']} closed highest at {pct(r[0]['closing'])} "
         f"and {re.sub(r' [(].*[)]', '', r[-1]['campus'])} lowest at {pct(r[-1]['closing'])}; {low} of {len(r)} colleges closed at or below 80%.")
    if y > fy:
        a += f" The final {fy}-{str(fy + 1)[2:]} list ran from {pct(f[0]['closing'])} to {pct(f[-1]['closing'])}."
    return a


def main() -> int:
    uhs = json.loads(UHS.read_text(encoding="utf-8"))
    data = json.loads(PAGES.read_text(encoding="utf-8"))
    pages = data["pages"]
    nums = json.loads(NUMS.read_text(encoding="utf-8"))
    want = build(uhs) + build_private(uhs, uhs) + build_bds(uhs) + build_private(nums, uhs)
    profiles = json.loads((ROOT / "data/college_profiles.json").read_text(encoding="utf-8"))
    for p in want:
        prof = profiles.get(p["college"], {})
        if prof:  # AdSense review 2026-12-10: hand-written college facts, their FAQ and sources
            ru_at = next((i for i, q in enumerate(p["faq"]) if q.get("lang") == "ur-Latn"), len(p["faq"]))
            p["faq"][ru_at:ru_at] = [q for q in prof.get("faq", []) if q not in p["faq"]]
            p["sources"] += [s for s in prof.get("sources", []) if s["url"] not in {x["url"] for x in p["sources"]}]
        # AdSense review 2026-12-10 (low value content): the Roman Urdu section under ru_heading already
        # gives these two answers, so they are not repeated in the FAQ.
        # The FAQ keeps the Roman Urdu merit answer; the Roman Urdu section now answers the marks
        # question only (it repeated the FAQ's figures under the same heading).
        need = next((q for q in p["faq"] if q.get("lang") == "ur-Latn" and "kitne number chahiye" in q["q"]), None)
        if need:
            p["faq"].remove(need)
            p["ru_heading"] = need["q"] if len(need["q"]) <= 70 else need["q"].replace(" mein kitne number chahiye?", " mein kitne number?")
        else:
            p["ru_heading"] = p["ru_heading"].replace(" ka merit kitna jata hai?", " ke liye MDCAT mein kitne number chahiye?")
        paras = re.findall(r"<p>.*?</p>", p["roman_urdu"], flags=re.S)
        if len(paras) > 1:
            p["roman_urdu"] = "".join(paras[1:]).replace("is merit tak", "upar diye gaye closing merit tak")
        if 'uni="nums"' in p.get("content", ""):
            p["trust_label"] = "Figures from official NUMS lists"
    have = [p for p in pages if p.get("college")]
    hubs = hub_descriptions(uhs)
    private = private_hub_answer(uhs)
    if "--check" in sys.argv:
        if have != want or any(p.get("answer") != private for p in pages if p.get("path") == "/mdcat-merit-list/private/") or any(p.get("description") != hubs[p["path"]] for p in pages if p.get("path") in hubs):
            print("college pages in data/pages.json differ from data/universities/uhs.json: run python3 scripts/college_pages.py")
            return 1
        return 0
    rest = [p for p in pages if not p.get("college")]
    for p in rest:
        if p.get("path") in hubs:
            p["description"] = hubs[p["path"]]
        if p.get("path") == "/mdcat-merit-list/private/":
            p["answer"] = private
            p["answer_source"] = max((t for t in uhs["private_trail"] if t["program"] == "MBBS (private)"), key=lambda t: (t["year"], t["list_no"]))["source_url"]
    at = next(i for i, p in enumerate(rest) if p.get("path") == PREFIX) + 1
    data["pages"] = rest[:at] + want + rest[at:]
    PAGES.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {len(want)} college pages")
    return 0


if __name__ == "__main__":
    sys.exit(main())
