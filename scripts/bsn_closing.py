#!/usr/bin/env python3
"""UHS BS Nursing (public sector) closing FSc % per college and list -> data/bsn.json + tables in content/nursing-merit-list.html.

Usage:  python3 -I scripts/bsn_closing.py parse <session> <list no> <morning|evening> <saved.html> [more pages.html ...]
        python3 -I scripts/bsn_closing.py render
Lists: 2025-26 https://www.uhs.edu.pk/<n>slbsn<shift>2025.php (one page each);
       2026-27 https://bsnadmissions.uhs.edu.pk/merit-lists/<id>?page=<k> (50 rows a page; save every page).
Only the lowest percentage per college is stored: never names, IDs or dates of birth. Keep saved pages out of the repo.
"""
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data/bsn.json"
PAGE = ROOT / "content/nursing-merit-list.html"


def rows(path: str):
    t = Path(path).read_text(encoding="utf-8")
    clean = lambda c: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", c))).strip()
    head = [clean(h) for h in re.findall(r"(?s)<th[^>]*>(.*?)</th>", t)]
    body = [[clean(c) for c in re.findall(r"(?s)<td[^>]*>(.*?)</td>", r)] for r in re.findall(r"(?s)<tr[^>]*>(.*?)</tr>", t)]
    return head, [r for r in body if len(r) == len(head)]


def college(raw: str) -> str:
    n = raw.replace("Ghazi Kahn", "Ghazi Khan").replace("Shahdrah", "Shahdara").replace("Service Hospital", "Services Hospital").replace("’", "'")
    n = re.sub(r"\s*/\s*", " / ", re.sub(r"^College of Nursing,\s*", "", n))
    return n.replace("(male candidates only)", "(men only)").strip()


def parse(session: str, no: str, shift: str, paths: list[str]) -> None:
    low: dict[str, float] = {}
    total = 0
    for p in paths:
        head, body = rows(p)
        pct = next(i for i, h in enumerate(head) if h in ("Aggregate", "HSSC_Percentage", "HSSC%"))
        col = next(i for i, h in enumerate(head) if h in ("Assigned College", "College"))
        for r in body:
            k = college(r[col])
            low[k] = min(low.get(k, 100.0), float(r[pct]))
            total += 1
    d = json.loads(DATA.read_text(encoding="utf-8"))
    d["sessions"].setdefault(session, {"morning": {}, "evening": {}})[shift][no] = {"rows": total, "closing": dict(sorted(low.items()))}
    DATA.write_text(json.dumps(d, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(session, no, shift, "colleges", len(low), "rows", total, "lowest", min(low.values()))


def render() -> None:
    s = json.loads(DATA.read_text(encoding="utf-8"))["sessions"]["2025-26"]
    f = lambda v: "–" if v is None else f"{v:.2f}%"
    c = lambda shift, no, k: s[shift][no]["closing"].get(k)
    last = max(s["morning"], key=int)
    names = sorted(s["morning"][last]["closing"], key=lambda k: -c("morning", last, k))
    out = ['<div class="am-table-wrap"><table class="am-table"><caption>UHS BS Nursing 2025-26: lowest FSc percentage selected, by college</caption><thead><tr><th scope="col">College of Nursing</th><th scope="col">Morning 1st list</th><th scope="col">Morning 3rd list</th><th scope="col">Morning 9th list</th><th scope="col">Evening 1st list</th><th scope="col">Evening 3rd list</th><th scope="col">Evening 9th list</th></tr></thead><tbody>']
    for k in names:
        cells = "".join(f"<td>{'<strong>' if n == last else ''}{f(c(sh, n, k))}{'</strong>' if n == last else ''}</td>" for sh in ("morning", "evening") for n in ("1", "3", last))
        out.append(f'<tr><th scope="row">{html.escape(k, quote=False)}</th>{cells}</tr>')
    out.append("</tbody></table></div>")
    trail = ['<div class="am-table-wrap"><table class="am-table"><caption>Lowest FSc percentage selected anywhere in Punjab, list by list, 2025-26</caption><thead><tr><th scope="col">Selection list</th><th scope="col">Morning</th><th scope="col">Evening</th></tr></thead><tbody>']
    for n in sorted(s["morning"], key=int):
        o = {"1": "1st", "2": "2nd", "3": "3rd"}.get(n, n + "th")
        trail.append(f'<tr><th scope="row">{o}</th>' + "".join(f"<td>{f(min(s[sh][n]['closing'].values()))}</td>" for sh in ("morning", "evening")) + "</tr>")
    trail.append("</tbody></table></div>")
    t = PAGE.read_text(encoding="utf-8")
    for key, block in (("colleges", out), ("trail", trail)):
        t, n = re.subn(rf"(?s)(<!-- bsn:{key} -->).*?(<!-- /bsn:{key} -->)", lambda m: m[1] + "\n" + "\n".join(block) + "\n" + m[2], t)
        assert n == 1, key
    PAGE.write_text(t, encoding="utf-8")


if __name__ == "__main__":
    if sys.argv[1:2] == ["parse"] and len(sys.argv) > 5:
        parse(*sys.argv[2:5], sys.argv[5:])
    elif sys.argv[1:] == ["render"]:
        render()
    else:
        sys.exit(__doc__)
