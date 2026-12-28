#!/usr/bin/env python3
"""Program pages (ideas 2026-12-02 #1): writes one data/pages.json entry per program in data/programs.json,
at /merit-list/<slug>/, with a cross-university closing-merit table rendered live by [am_program_merit].

Usage:  python3 scripts/program_pages.py          rewrite the entries in data/pages.json
        python3 scripts/program_pages.py --check  exit 1 if data/pages.json differs (check.py runs this)

Rows mirror am_predict_rows() + am_uni_year() (inc/shortcodes.php, inc/growth.php): each university's
default list and category, newest official year (or the year before) per program/campus/shift.
Every figure in the answer, FAQ and Roman Urdu text comes from those rows, with its own year.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGES = ROOT / "data/pages.json"
PROGRAMS = ROOT / "data/programs.json"
HUB = "/merit-list/"
TODAY = "2026-12-03"
UPDATED = "2026-12-29"  # last change of the page template or its text


def pct(v: float) -> str:
    return f"{v:.2f}%"


def load(p: Path) -> dict:
    return json.loads(p.read_text(encoding="utf-8"))


def uni_year(u: dict, data_year: int) -> int:
    d = u.get("defaults", {}) or {}
    lst, cat = d.get("list", "Final"), d.get("category", "Open merit")
    years = {int(r["year"]) for r in u.get("merit", []) if isinstance(r.get("closing"), (int, float))
             and r.get("source_url") and r.get("list") == lst and r.get("category") == cat}
    if not years:
        return 0
    if d.get("year") and int(d["year"]) in years:
        return int(d["year"])
    upto = [y for y in years if y <= data_year]
    return max(upto) if upto else max(years)


def predict_rows(u: dict, data_year: int) -> list[dict]:
    dy = uni_year(u, data_year)
    d = u.get("defaults", {}) or {}
    lst, cat = d.get("list", "Final"), d.get("category", "Open merit")
    rows: dict[tuple, dict] = {}
    for r in u.get("merit", []):
        y = int(r.get("year", 0))
        if r.get("predict", True) is False or y > dy or y < dy - 1 or r.get("list") != lst or r.get("category") != cat \
                or not isinstance(r.get("closing"), (int, float)):
            continue
        k = (r.get("program", ""), r.get("campus", ""), r.get("shift", ""))
        if k not in rows or y > rows[k]["year"]:
            rows[k] = r
    return list(rows.values())


def program_rows(prog: dict, unis: dict, data_year: int) -> list[dict]:
    rx = re.compile(prog["match"], re.I)
    out = []
    for slug, u in unis.items():
        for r in predict_rows(u, data_year):
            if rx.search(r["program"]):
                out.append({**r, "uni": slug, "short": u.get("short", slug), "uname": u.get("name", slug),
                            "path": u.get("meritlist_path", ""), "calc": u.get("calculator_path", "")})
    out.sort(key=lambda r: (-r["closing"], r["short"]))
    return out


def where(r: dict) -> str:
    return ", ".join(x for x in (r.get("campus", ""), r.get("shift", "")) if x)


def cat_label(cat: str) -> str:
    """Mirror of am_cat_label(): "Open merit" -> "open merit"; codes ("A1 open merit", "K (Karachi)") keep their case."""
    first = cat.split(" ")[0]
    return cat[0].lower() + cat[1:] if re.fullmatch(r"[A-Z][a-z]+", first) else cat


def list_label(lst: str) -> str:
    return lst if re.search(r"\blist$|^(portal|walk-in|pref\.|leftover)", lst, re.I) else lst + " list"


def fit(desc: str, extras: list[str]) -> str:
    for e in extras:
        if len(desc) >= 140:
            break
        if len(desc) + len(e) <= 155:
            desc += e
    return desc


def build(cfg: dict, unis: dict, data_year: int, source_labels: dict) -> list[dict]:
    progs = cfg["programs"]
    built = []
    for prog in progs:
        rows = program_rows(prog, unis, data_year)
        if len({r["uni"] for r in rows}) >= cfg.get("min_unis", 3):
            built.append((prog, rows))
    paths = [HUB + p["slug"] + "/" for p, _ in built]
    out = []
    for prog, rows in built:
        name, short, ru = prog["name"], prog["short"], prog["ru"]
        path = HUB + prog["slug"] + "/"
        order = list(dict.fromkeys(r["uni"] for r in rows))
        by = {s: [r for r in rows if r["uni"] == s] for s in order}
        names = [by[s][0]["short"] for s in order]
        n = len(order)
        hi, lo = rows[0], rows[-1]

        def at(r: dict) -> str:
            return f"{r['short']} ({where(r)})" if where(r) else r["short"]

        def lst(r: dict) -> str:
            t = list_label(r["list"])
            return t[0].lower() + t[1:]

        def span(s: str) -> str:
            rs = by[s]
            yrs = sorted({r["year"] for r in rs})
            y = "-".join(str(x) for x in (yrs[0], yrs[-1])) if len(yrs) > 1 else str(yrs[0])
            if len(rs) == 1:
                return f"{pct(rs[0]['closing'])} ({y})"
            return f"{pct(rs[-1]['closing'])} to {pct(rs[0]['closing'])} ({y})"

        joined = ", ".join(names[:-1]) + " and " + names[-1]
        joined_ru = ", ".join(names[:-1]) + " aur " + names[-1]
        answer = (f"Official {name} closing merits at {n} universities: highest {at(hi)}, {pct(hi['closing'])} in the {hi['year']} {lst(hi)}; "
                  f"lowest {at(lo)}, {pct(lo['closing'])} in the {lo['year']} {lst(lo)}. By university: "
                  + "; ".join(f"{by[s][0]['short']} {span(s)}" for s in order)
                  + ". Each university uses its own aggregate formula, so compare your aggregate for each one.")
        # A university without a calculator here (UVAS) explains its formula on its merit list page.
        check = (f"check your aggregate with the {lo['short']} calculator" if lo["calc"]
                 else f"work out your aggregate with the formula on the {lo['short']} merit list page")
        faq = [
            {"q": f"Which university has the highest merit for {name}?",
             "a": f"{at(hi)}: {pct(hi['closing'])} in the {hi['year']} {lst(hi)}. That is the highest percentage on this page, but on {hi['short']}'s own formula: it does not prove the seat is harder to get than one at a university with a lower figure."},
            {"q": f"Which university has the lowest merit for {name}?",
             "a": f"{at(lo)}: {pct(lo['closing'])} in the {lo['year']} {lst(lo)}. Its aggregate uses {lo['short']}'s own formula, so {check} before comparing."},
        ]
        for s in order:
            rs = by[s]
            u = rs[0]
            many = len({r["program"] for r in rs}) > 1

            def lab(r: dict) -> str:
                return ", ".join(x for x in ((r["program"] if many else ""), where(r)) if x) or r["short"]
            if len(rs) == 1:
                a = f"{pct(u['closing'])} at {lab(u)} in the {u['year']} {lst(u)} ({cat_label(u['category'])})."
            else:
                a = (f"From {pct(rs[0]['closing'])} at {lab(rs[0])} ({rs[0]['year']}) down to {pct(rs[-1]['closing'])} at {lab(rs[-1])} ({rs[-1]['year']}), "
                     f"{cat_label(u['category'])}, {lst(u)}.")
            faq.append({"q": f"What is the {name} merit at {u['short']}?", "a": a})
        faq += [
            {"q": f"Can I compare {name} merits of different universities directly?",
             "a": "Not one to one. Each university has its own formula: UET uses ECAT 33%, FSc 50% and Matric 17%; COMSATS uses NTS NAT 50%, FSc 40% and Matric 10%; KU ranks by Intermediate marks after its entrance test. The same marks give a different aggregate at each, so work out your aggregate for each university and compare it with that university's row."},
            {"q": f"{ru} ka merit kitna jata hai?", "lang": "ur-Latn",
             "a": f"Official lists mein {ru} ka closing merit {pct(lo['closing'])} ({lo['short']}) se {pct(hi['closing'])} ({hi['short']}) tak raha. Har university ka formula alag hai, is liye apna aggregate har university ke calculator se nikalein."},
            {"q": f"Kam merit par {ru} kahan milta hai?", "lang": "ur-Latn",
             "a": f"Is table mein sab se kam closing merit {at(lo)} ka tha: {pct(lo['closing'])} ({lo['year']}). Lekin yeh {lo['short']} ke apne formula par hai."},
        ]
        ru_html = (f"<p>Yahan {ru} ka <strong>official closing merit</strong> {n} universities ({joined_ru}) ka aik table mein hai, "
                   f"har university alag. Sab se zyada {pct(hi['closing'])} ({hi['short']}) aur sab se kam {pct(lo['closing'])} ({lo['short']}) tha.</p>"
                   "<p>Har university ka aggregate formula alag hai, is liye apne marks <a href=\"/aggregate-calculator/\">aggregate calculator</a> mein aik dafa daal kar har university ka aggregate dekhein, "
                   "phir <a href=\"/predictor/\">merit predictor</a> se apne chances check karein.</p>")
        title = next(t for t in (f"{name} Merit List {{season_year}}: {', '.join(names)}",
                                 f"{name} Merit List {{season_year}}: {n} Universities",
                                 f"{name} Merit {{season_year}}: {n} Universities",
                                 f"{name} Merit {{season_year}}")
                     if len(t.replace("{season_year}", "2026")) <= 60)
        desc = fit(f"{name} closing merit at {n} universities in one table: {joined}. Highest {pct(hi['closing'])}, lowest {pct(lo['closing'])}",
                   [". Official lists, year and campus for each.", ". Official lists only.", ". Official data.", " Updated."])
        sources, seen = [], set()
        for r in rows:
            url = r.get("source_url", "")
            if not url or url in seen:
                continue
            seen.add(url)
            known = source_labels.get(url)
            lab, fetched = (f"{r['short']}, {known[0]}", known[1]) if known else (f"{r['uname']}: official closing merit, {r['year']}", "2026-10-31")
            sources.append({"label": lab, "url": url, "fetched": fetched})
        related = [unis[s]["meritlist_path"] for s in order if unis[s].get("meritlist_path")]
        related += ["/aggregate-calculator/", "/predictor/", "/compare/"] + [p for p in paths if p != path] + [HUB]
        out.append({
            "path": path,
            "keyword": f"{name.lower()} merit list",
            "title": title,
            "description": desc,
            "h1": f"{name} Merit List {{season_year}}: {n} Universities Compared",
            "crumb": f"{short} merit",
            "subtitle": f"Official closing merits of {joined}, by university",
            "parents": [HUB],
            "type": "content",
            "template": "default",
            "published": TODAY,
            "updated": UPDATED,
            "updated_from_data": True,
            "generated": True,
            "trust_label": f"Figures from official {joined} lists",
            "program": prog["slug"],
            "answer": answer,
            "answer_source": hi.get("source_url", ""),
            "content": f"<p>{name} closing merits from the official lists of {joined}, in one table, grouped by university because each has its own formula. Tap a university to see the program in its full merit list.</p>[am_program_merit program=\"{prog['slug']}\"]"
                       + (f"<h2>{prog['explainer']['heading']}</h2>{prog['explainer']['html']}" if prog.get("explainer") else ""),
            "faq": faq,
            "roman_urdu": ru_html,
            "ru_heading": f"{ru} ka merit kitna jata hai?",
            "sources": sources,
            "related": related,
        })
    return out


def main() -> int:
    data = load(PAGES)
    site = load(ROOT / "data/site.json")
    cfg = load(PROGRAMS)
    unis = {p.stem: load(p) for p in sorted((ROOT / "data/universities").glob("*.json")) if not p.stem.startswith("_")}
    labels = {}
    for u in load(ROOT / "data/sources.json").get("universities", []):
        for d in u.get("documents", []):
            if d.get("url") and d.get("label"):
                labels[d["url"]] = (d["label"], d.get("fetched", "2026-10-31"))
    want = build(cfg, unis, int(site["data_year"]), labels)
    pages = data["pages"]
    have = [p for p in pages if p.get("program")]
    if "--check" in sys.argv:
        if have != want:
            print("program pages in data/pages.json differ from the merit data: run python3 scripts/program_pages.py")
            return 1
        return 0
    rest = [p for p in pages if not p.get("program")]
    at = next(i for i, p in enumerate(rest) if p.get("path") == HUB) + 1
    data["pages"] = rest[:at] + want + rest[at:]
    PAGES.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {len(want)} program pages: " + ", ".join(p["path"] for p in want))
    return 0


if __name__ == "__main__":
    sys.exit(main())
