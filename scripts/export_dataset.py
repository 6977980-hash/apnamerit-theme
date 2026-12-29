#!/usr/bin/env python3
"""Export the public closing-merit data to CSV for open-data sites (Kaggle, Hugging Face).

Usage: python3 scripts/export_dataset.py  -> writes dataset/*.csv
"""
import csv
import glob
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "dataset")
MERIT = ["university", "university_slug", "year", "list", "category", "program", "campus",
         "shift", "field", "closing_merit", "note", "source_url"]
TRAIL = ["university", "year", "sector", "program", "campus", "list_no", "closing_merit", "source_url"]
FORMULA = ["university", "university_slug", "formula", "component", "weight_percent", "source_url"]


def write(name, cols, rows):
    with open(os.path.join(OUT, name), "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, cols, lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    print(f"{name}: {len(rows)} rows")


def main():
    os.makedirs(OUT, exist_ok=True)
    merit, trail, formula = [], [], []
    for path in sorted(glob.glob(os.path.join(ROOT, "data/universities/*.json"))):
        with open(path, encoding="utf-8") as fh:
            d = json.load(fh)
        uni = {"university": d["name"], "university_slug": d["slug"]}
        for r in d.get("merit", []):
            merit.append({**uni, **{c: r.get(c, "") for c in MERIT[2:]}, "closing_merit": r["closing"]})
        for key, sector in (("list_trail", "public"), ("private_trail", "private")):
            for r in d.get(key, []):
                row = {c: r.get(c, "") for c in TRAIL}
                trail.append({**row, "university": d["name"], "sector": sector, "closing_merit": r["closing"]})
        for f in d.get("formulas", []):
            for p in f["parts"]:
                formula.append({**uni, "formula": f["label"], "component": p.get("label", ""),
                                "weight_percent": p.get("weight", ""), "source_url": f["source_url"]})
    write("closing_merit.csv", MERIT, merit)
    write("uhs_list_by_list.csv", TRAIL, trail)
    write("aggregate_formulas.csv", FORMULA, formula)


if __name__ == "__main__":
    main()
