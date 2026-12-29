---
license: cc-by-4.0
pretty_name: Pakistan University Closing Merit 2023-2026
language:
- en
tags:
- education
- universities
- admissions
- pakistan
- tabular
size_categories:
- 1K<n<10K
configs:
- config_name: closing_merit
  data_files: closing_merit.csv
  default: true
- config_name: uhs_list_by_list
  data_files: uhs_list_by_list.csv
- config_name: aggregate_formulas
  data_files: aggregate_formulas.csv
---

# Pakistan University Closing Merit 2023-2026

Closing merit is the aggregate of the last student admitted to a program. In Pakistan it decides who gets a seat, but universities publish it in separate PDFs, images and web pages, and old lists often disappear. This dataset puts those figures in one table, and every row links to the official document it came from.

It is maintained by [Apna Merit](https://apnamerit.com/), where the same data is shown as searchable merit lists.

## Files

- **closing_merit.csv** (2,780 rows): closing merit by university, year, list, program, campus and category. Covers UHS Punjab, NUMS, UET Lahore, UET Taxila, Punjab University, Karachi University, COMSATS, ITU and UVAS.
- **uhs_list_by_list.csv** (637 rows): how the closing merit of each UHS medical and dental college moved from one list to the next.
- **aggregate_formulas.csv** (75 rows): the admission formula of each university, one row per component with its weight.

## Main columns

- `year`: admission year, so 2025 means session 2025-26.
- `list`: which merit list the figure belongs to.
- `closing_merit`: lowest aggregate admitted, in percent. For Karachi University test-based programs it is the academic percentage, and `note` gives the minimum test score.
- `category`: seat category as the university prints it.
- `source_url`: official page or file, or its Wayback Machine copy.

## Limits

- Coverage differs by university and year. A missing program means no official figure was found, not that the program had no merit.
- Formulas differ between universities, so do not compare their closing merits directly.
- Where a university prints no closing figure, the lowest merit in its list is used and `note` says so.
- No student names, roll numbers or other personal data are included.

## Licence

CC BY 4.0. Please cite as "Apna Merit, apnamerit.com". Method: https://apnamerit.com/methodology/

## Load it

```python
from datasets import load_dataset

merit = load_dataset("AliAhmad7980/pakistan-university-closing-merit", "closing_merit", split="train")
```
