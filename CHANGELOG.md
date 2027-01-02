# Changelog

## 0.77.5 (2027-01-02)

- `/nursing-merit-list/`: UHS corrigendum, the 100 evening seats at Children's Hospital, Lahore are for BSN (Paediatrics).

## 0.77.4 (2027-01-02)

- `/nursing-merit-list/`: final order of merit still not out at 1 PM on 2 January.

## 0.77.3 (2027-01-01)

- `/nums-merit-list/`: official date of the 1st NUMS BDS list (7 January 2027) in the text and a new FAQ.

## 0.77.2 (2027-01-01)

- `/nursing-merit-list/`: status of the UHS final order of merit (scheduled for 1 January, not out at 9 PM) in the schedule table and a new FAQ.

## 0.77.1 (2027-01-01)

- Version bump only: the deploy clears cached pages whose footer still said 2026.

## 0.77.0 (2026-12-31)

- ITU Lahore 2026: lowest merit score of all 21 BS merit lists (July and August 2026) in `data/universities/itu.json` and list by list on `/itu-merit-list/`; new title, answer and FAQ. The predictor, calculator and program pages follow.

## 0.76.0 (2026-12-31)

- New page `/nursing-merit-list/`: lowest FSc percentage selected at each of the 45 government nursing colleges (UHS BSN Generic, nine morning and nine evening lists of 2025-26), the 2026-27 schedule and a merit-position comparison (`data/bsn.json`, `scripts/bsn_closing.py`).
- UET Lahore ADP Fall 2026: 2nd and 3rd merit lists and the waiting-queue list added to `/uet-merit-list/`.

## 0.75.0 (2026-12-30)

New year wording review:
- "Last year" / "this year" next to 2025 or 2024 figures now names the year (UHS, PU, UET Taxila, private MBBS trend, college profiles, FAQs, Roman Urdu), so nothing is wrong from 1 January 2027.
- NUST calculator is for 2027: formula re-read on nust.edu.pk, NET 2027 schedule and FAQ added.
- Home shows the season as 2026-27. Merit list and other calculator titles stay on 2026 until their 2027 admissions open.

## 0.74.2 (2026-12-29)

- UHS 5th list: hand-written mentions of the newest public list updated on the UHS admission, not-selected, result next steps, marks-needed, closing merit and MDCAT hub texts.

## 0.74.1 (2026-12-29)

- NUMS hub: title and H1 name the 8th and final MBBS list ("nums 8th merit list" is its top new query).

## 0.74.0 (2026-12-29)

- UHS 2026-27 public MBBS 5th selection list (29 Dec; publicmbbs.uhs.edu.pk/merit-lists/5, all 3,946 rows read): open-merit closing per college as `list_trail` list_no 5 (19 colleges), at most 0.0121 point below list 4. Private 4th list not published yet.
- College page and hub descriptions regenerated; MDCAT hub newest-list paragraph, live box, season status and updates entry.

## 0.73.0 (2026-12-29)

- New page `/uvas-merit-list/`: UVAS Phase I and Phase II closing merit of 2026, list by list, and the last merit of 2025, for Lahore, Ravi Campus, Jhang and Narowal (`data/universities/uvas.json`, 146 records), with formula, minimum marks and 2025-26 changes.
- Pharm-D and BS Computer Science program pages, the predictor, compare and the merit list hub now include UVAS.
- Program pages: a university without a calculator here points to the formula on its merit list page.

## 0.72.0 (2026-12-29)

- NUMS: 8th and final MBBS selection list of 28 December 2026 (NUMS: no further list) replaces the 7th on the hub, the 8 college pages, the predictor, the calculator page and the NUMS vs UHS guide.

## 0.71.0 (2026-12-27)

GSC audit #5, P0 + P1 (approved by the owner):
- NUMS: 7th MBBS selection list of 22 December 2026 replaces the 3rd list as the newest 2026-27 list on the hub, the 8 college pages, the predictor, the calculator page and the NUMS vs UHS guide.
- NUMS college pages: the BDS answer names the BDS list's own session (CMH Lahore showed its MBBS figure as BDS 2026-27).
- UHS admission title and description lead with the BDS last date; BDS hub title names the 2025 closing merit and the 2026-27 dates.
- MDCAT marks guide: `[am_mdcat_needed list="newest"]` shows the newest lists of the running season instead of the 1st lists.
- Private MBBS: the trend guide is titled as a comparison and links to the merit list first; the private hub's answer block is generated from the newest list.
- `scripts/check.py` fails when two PHP files declare the same function (the first 0.71.0 push did, and was rolled back within two minutes).

## 0.70.0 (2026-12-25)

Saved-aggregate bypass (re-audit, approved by the owner):
- The predictor applies the calculator's rules to a saved or linked aggregate: only programs its formula ranks, minus those whose minimum the marks miss. Before, a PU no-test aggregate or an MDCAT under 55% showed "Strong" rows.
- Predictor links and the remembered last visit carry `f` (formula), `low` (missed minimum, e.g. mdcat55, never the marks) and `agg0` (KU aggregate without Hafiz marks). Old saved values are matched to the calculator entry on the device.
- A typed aggregate at a university with more than one formula names the formula it assumes.
- Texts no longer say every public college has a page (17 of 19 do).

## 0.69.0 (2026-12-25)

Re-audit follow-up, approved by the owner:
- Home "Next" line reads every UHS date (MBBS, BDS public / private / other-province quota), not only the MBBS column. The quota dates are now fields in data/calendar.json.
- Chance lists say "newest published final closing merits" instead of "last completed admission", and flag rows two or more admissions old (UET Taxila and some PU rows, 2024).
- MDCAT hub table: rows for the two new public colleges (Mianwali, Mandi Bahauddin), marked subject to PM&DC approval, no page of their own.

## 0.68.0 (2026-12-25)

Batch D of the 25 Dec audit verification:
- "Updated" dates follow the data: `updated_from_data` may be a list of university slugs or "updates"; uhs.json and comsats.json carry their real last data date; `scripts/check.py` fails when a page is older than the data it prints.
- "Added within 48 hours" (lists) is now "usually within a few days"; the 48-hour promise for corrections stays.
- Program pages and the predictor link to a table row only when it is in the default view.
- Documents a university removed (`gone`, `archive` in data/sources.json): links go to the archived copy, or a note replaces the dead link. FAST result link goes to the portal.
- UET 2026 figures in the predictor, home and merit-list FAQs; more internal links to four guides.

## 0.67.0 (2026-12-25)

Batch C of the 25 Dec audit verification:
- Predictor: a university is required (each has its own formula); old links without one ask for it instead of printing labels. A link with an aggregate of 101 or text shows the error. Home form the same.
- Every chance list says it compares merit only (not subjects, minimum marks, domicile, quota, seat category).
- UHS: chance lists, home card and the MDCAT hub table name the reference (last final list) and print the newest list of the running season next to it (`am_season_now()`, from list_trail / private_trail). MDCAT hub stale 2026-27 texts corrected.
- Program pages: table grouped by university, no cross-university "hardest seat" claim.
- KU: Hafiz +20 is not used for Pharm-D (bonus `not` pattern); test-score note about the 40/35/25 rounds; all-universities row names the 50% test minimum (eligibility `note`).

## 0.66.0 (2026-12-25)

Batch B of the 25 Dec audit verification:
- PU: the 75% academic + 25% entry test formula is the default (Admission Regulations 2026-27, p. 7-8: entry test mandatory). New 67% FSc + 33% test formula for engineering. The no-test formula is labelled for exempt seats only and is never compared with closing merits. Old `f=basic` links still work. PU minimums (Pharm-D 60%, engineering 60% FSc and 33% test) added.
- Formulas can name the programs they rank (`rows` in data/universities/*.json: match, exclude, field, note): UET non-ECAT and UET Taxila science no longer compared with ECAT programs; PU engineering in the predictor needs Field = Engineering. PU BFA and Architecture (drawing test) out of the predictor.
- All-universities calculator: own fields for the PU entry test and the NUMS MDCAT (out of 200).
- PU texts corrected on the calculator, merit list, CS / Pharm-D / EE program pages, Matric + FSc guide, percentage calculator.

## 0.65.0 (2026-12-25)

Batch A of the 25 Dec audit verification (owner approved batches A-D):
- UHS BDS dates: UHS public notice of 24 December 2026 extends BDS applications (public 14 Jan 2027, other-province quota 12 Jan, private 15 Jan) and moves every later BDS step. New "BDS (private)" column, notice link, .ics, guides, BDS hub, updates entry; MBBS texts moved to the past tense.
- Privacy: marks no longer sit in the page address, where GA4 and AdSense read them. Shared links use "#"; `am_marks_guard()` (inc/analytics.php) cleans old "?" links before GTM/AdSense load; WhatsApp buttons keep the text out of href.
- A damaged %-code in a link no longer stops the predictor form.

## 0.64.1 (2026-12-24)

- /uhs-mbbs-admission/ description: four public MBBS selection lists out (4th on 17 Dec); BDS dates unchanged (UHS advertisement last modified 21 Oct 2026). From the 24 Dec GSC recheck.

## 0.64.0 (2026-12-18)

- UHS 2026-27 public MBBS 4th selection list (15 Dec, revised 17 Dec; publicmbbs.uhs.edu.pk/merit-lists/4, all 3,946 rows read): open-merit closing per college as `list_trail` list_no 4 (19 colleges), less than 0.01 point below list 3. Private 4th list not published yet.
- College page and hub descriptions regenerated (scripts/college_pages.py); MDCAT hub newest-list paragraph, live box, season status and updates entry.

## 0.63.0 (2026-12-12)

AdSense P2: six original analysis guides from the site's official data (content/guide-*.html, built once from the data; figures and sources as of 2026-12-12):
- /guides/private-mbbs-merit-trend/ (3rd UHS private list 2026-27 vs 2025, all colleges)
- /guides/public-vs-private-mbbs-punjab/ (merit, fall per list, seats, UHS fee, PM&DC fee caps)
- /guides/nums-vs-uhs-merit/
- /guides/morning-vs-evening-merit/ (PU 2025 pairs, KU 2026)
- /guides/does-merit-go-up-every-year/ (PU 2023-25, KU 2025-26, UHS 1st list 2025-26)
- /guides/mbbs-vs-bds-merit/ (same college, UHS private 2025)
College profiles: PM&DC tuition fee caps for Abu Umara and Sahara.

## 0.62.0 (2026-12-12)

AdSense P2 trust: author page and About page now have the owner's photo (assets/img/ali-ahmad.webp/.jpg), city (Okara), education (BS Sociology), that he runs the site alongside a government job, and why he started it (owner's own reasons, 2026-12-12). Person schema gets image and city.

## 0.61.0 (2026-12-11)

AdSense "Low value content" P1, program pages: hand-written analysis section on the 6 program pages (data/programs.json `explainer`, added by scripts/program_pages.py): campus spread, test vs no-test formulas, morning vs evening, SE/AI/Cyber against CS at the same university, EE against computing.

## 0.60.0 (2026-12-11)

AdSense "Low value content" P1, college pages.
- data/college_profiles.json: hand-written "About <college>" text for all 46 college pages: teaching hospitals (PM&DC list of recognised institutes with attached hospitals, 7 Nov 2025), PM&DC seat allocation (and the UHS 2026-27 seat table where it differs), Queens (UHS corrigendum, LHC order) and Watim (PM&DC court-order note), and what the lists show for that college (same-stage 2026-27 vs 2025, list-to-list fall). Each entry has its own FAQ and sources, merged into pages.json by scripts/college_pages.py.
- inc/college-about.php: renders the section on [am_college] and [am_pcollege] pages; adds a live "newest list vs same list last year" line once UHS publishes a list newer than the text's `as_of`.
- BDS-only college page links heading.

## 0.59.0 (2026-12-11)

AdSense "Low value content" P0 (review 2026-12-10; owner picked P0+P1+P2).
- Trust line label from `trust_label`: NUMS college pages "Figures from official NUMS lists", program pages name their universities (were "Figures from official UHS lists").
- Author box on generated pages: "Compiled from the official lists and checked by".
- College pages link the 3 colleges above and 3 below by closing merit (`am_near_keys`) plus the hubs, instead of every college.
- College pages: the Roman Urdu section answers the marks question only; the FAQ keeps the merit question (same answer was printed twice).
- Author page: predictor wording.

## 0.58.0 (2026-12-11)

COMSATS Spring 2026 (GSC gap item 6, Bing check; owner: "han theek he dhondo").
- comsats.json: Islamabad campus Spring 2026 1st closing merit (20 programs) and 3rd closing merit (16 figures; CS, AI, Cyber Security, SE "Closed"), lists "Spring 1st"/"Spring 3rd", shift "Spring intake", not in the predictor. Official admission-office images.
- /comsats-merit-list/: Spring 2026 section (#spring-2026) with 1st vs 3rd table, Spring 2026 column in the program-wise table, at-a-glance bullet, FAQ, sources, description.
- `[am_bands]` takes `shift`; COMSATS bands stay on Fall intake.

## 0.57.0 (2026-12-11)

GSC gap queries 2026-12-11 (report: project files `apnamerit.com/gsc/gsc-gap-queries-2026-12-11.md`), owner chose items 1 to 5.
- Public college page titles use the name people search plus "Merit List" (`title_name` in uhs.json `colleges`, e.g. "King Edward (KEMU) Merit List 2026-27: MBBS Closing Merit").
- BDS: `[am_bds_low]` table on /mdcat-merit-list/bds/ (every UHS public, UHS private and NUMS dental college, lowest merit first); BDS-only college page /mdcat-merit-list/margalla/ (`bds_colleges` in uhs.json, `build_bds` in scripts/college_pages.py, `[am_pcollege]` follows the college's `program`).
- Private hub: `[am_newest_list ... table="low"]` lists the newest 2026-27 list lowest first with city, plus a by-city line.
- NUMS college pages /nums-merit-list/wah-medical-college/, /nums-merit-list/hitec/, /nums-merit-list/qims/ (`private_colleges` in nums.json). NUMS session table now shows a session's newest list, not its 1st list.
- /ku-merit-list/: UBIT section (BSCS, BSAI, BSSE morning and evening closing, Admissions 2027) and FAQ.

## 0.56.0 (2026-12-11)

GSC recheck 2026-12-11 P1 (report: project files `apnamerit.com/gsc/gsc-recheck-2026-12-11.md`), owner chose "Poora P1".
- `[am_bands]` (inc/bands.php): aggregate bands (2-point) of the newest year's programs by closing merit, with programs cleared at the top of each band, on UET (4th list, A1), COMSATS (open merit) and KU (open merit, K) merit pages. Computed from data.
- /uet-merit-list/ title and description (1st to 4th list drop; ADP season over), /uhs-mbbs-admission/ description (current status: 3 MBBS lists out, BDS dates), /merit-list/ description (2026-27 UHS/NUMS and program pages).

## 0.55.0 (2026-12-11)

Fixes from the ChatGPT audit cross-check (report: project files `apnamerit.com/audit/2026-12-11-chatgpt-crosscheck/`), owner approved R-01 to R-05 and R-11.
- R-01: college pages (17 public, 20 private UHS) answer, "merit in 2026-27" FAQ and Roman Urdu now quote the newest 2026-27 list from list_trail/private_trail (3rd list, 3 Dec 2026), not only the 1st; newest list added to Sources (TRAIL_CHECKED in scripts/college_pages.py). UHS list-portal URLs labelled in data/sources.json. check.py [faq] accepts trail figures.
- R-02: UHS college page H1 and the two MDCAT hubs' H1 use {session:uhs} (2026-27), the same session as the titles. Titles unchanged.
- R-03: PM&DC Regulations 2026 link moved on pmdc.pk (new URL, 16 places); Regulations 2025 link (404) now the Wayback copy of 19 May 2026.
- R-04: /compare/ shows the newest selection list of a running season (UHS 2026-27: 3rd list) from the trails.
- R-05: list-day box is not rendered by the server two days after its date (am.js hid it after load: home CLS 0.19 on phones).
- R-11: predictor Borderline band per university (am_uni_band: median year-to-year change of the same program, rounded up to 0.5, minimum 1.5): UHS 1.5, KU 2, NUMS 2, PU 4.5, UET Lahore 6, others 1.5. Token {band:<slug>}; predictor, methodology and merit-list texts updated.

## 0.54.0 (2026-12-09)

- NUMS aggregate calculator /nums-aggregate-calculator/ (owner lifted the no-new-calculator rule for NUMS only): 50% NUMS MDCAT (out of 200: 150 Paper I + 50 psychological test) + 40% FSc + 10% Matric, pass marks 55% MBBS / 50% BDS, FSc 60%, from the NUMS 2026-27 admission notice and MDCAT 2026 syllabus.
- NUMS 2026-27 MBBS: 1st (1 Dec) and 3rd (8 Dec 2026) college-wise selection lists in nums.json (year 2026; QIMS rest-of-country + Baluchistan domicile). NUMS hub text/FAQ, college pages regenerated (newest list now 2026-27).
- College pages: "marks needed" uses each university's own test (NUMS MDCAT /200 for NUMS pages; MDCAT /180 for UHS) in inc/pcolleges.php and scripts/college_pages.py.
- Predictor and MDCAT passing marks: NUMS uses its own NUMS MDCAT (official 2026-27 pass marks).

## 0.53.0 (2026-12-09)

- KU Admissions 2027 BS 1st year evening closing (official EP closing list of 8 Dec 2026): 16 open merit rows (category K) + BSCS 71.81% / BSSE 64.00% test-based, year 2026, shift Evening. KU page evening section, FAQ and calendar status updated.
- Nine UHS private college pages from rows already in uhs.json: central-park, avicenna, fmh, abu-umara, lmdc, sialkot-medical, shahida-islam, azra-naheed, m-islam (2025 finals re-verified on uhs.edu.pk 5th private list). OG images added.
- Program page /merit-list/cyber-security/ (COMSATS, UET Lahore, PU), linked from /merit-list/.

## 0.52.0 (2026-12-06)

- College pages /mdcat-merit-list/watim/, /mdcat-merit-list/sharif/, /mdcat-merit-list/aziz-fatima/ (UHS private, 2025 five lists + 2026-27 lists 1-3) and /nums-merit-list/cmh-bahawalpur/ (NUMS 2025-26 and 2024-25), from rows already in uhs.json/nums.json; 2025 finals re-verified on uhs.edu.pk (88.70%, 71.52%, 76.42%) and the NUMS CMH Bahawalpur 6th list PDF (84.80%). OG images added.

## 0.51.0 (2026-12-06)

- GSC audit #4 P0: college page descriptions lead with the newest 2026-27 UHS list (3rd list), then the 2025 final; MDCAT hub and private hub descriptions generated from the newest list (`scripts/college_pages.py`, checked by `--check`).
- Private hub: `[am_newest_list]` paragraph (highest and lowest closing of the newest private list) replaces the "where are the 2026-27 lists" text.
- UET merit list: ADP merit list 2026 in the description and an ADP bullet linking to `#adp`.

## 0.50.0 (2026-12-03)

- UHS 2026-27 3rd selection lists (3 Dec 2026, new list portals publicmbbs/merit-lists/2 and privatembbs/merit-lists/4; all 3,946 / 4,309 rows read): open-merit closing per college as `list_trail` / `private_trail` list_no 3 (19 public, 34 private). The private 3rd list has no Quota column; open merit = Category "Open Merit".
- MDCAT hub newest-list paragraph, live box, season status and updates entry.

## 0.49.1 (2026-12-03)

- Phones: program tables show Closing right after the university (program name last, cells wrap); the name-check guide table has two columns (university with its official link, how to search).

## 0.49.0 (2026-12-03)

- UHS 2026-27 2nd selection lists (24 Nov 2026), found on UHS's new list portals (publicmbbs.uhs.edu.pk/merit-lists/1, privatembbs.uhs.edu.pk/merit-lists/2, Livewire pages read with ?page=N; all 3,946 / 4,500 rows): open-merit closing per college added as `list_trail` / `private_trail` list_no 2 (19 public, 34 private).
- College and private college pages: the "New: 2026-27" line also gives the newest list's closing merit (`am_college_new_latest()`).
- MDCAT hub: 2nd-list summary under the 1st-list table; live box, season status and updates entry.

## 0.48.0 (2026-12-03)

Click-growth ideas #1 and #2 (owner picked them 2026-12-03):
- Program pages `/merit-list/computer-science/`, `/software-engineering/`, `/artificial-intelligence/`, `/electrical-engineering/`, `/pharm-d/`: one cross-university closing-merit table each (`[am_program_merit]`, `inc/programs.php`, config `data/programs.json`), rows = each university's predictor rows (default list + category, newest official year). Page text written by `scripts/program_pages.py` (check.py `program` runs `--check`).
- Guide `/guides/check-name-in-merit-list/`: where 12 universities publish their lists and how to search them (UHS MBBS lists on the new publicmbbs/privatembbs.uhs.edu.pk portals: search by name, tracking ID or CNIC). No personal data on our site.
- Links: /merit-list/ "Merit by program" section; related links from university merit pages and two list guides; two updates.json entries; OG images.

## 0.47.2 (2026-12-01)

- College pages (public and UHS private): answer, first FAQ ("merit in 2026-27"), Roman Urdu text and sources now carry the 2026-27 1st selection list figure and its change from the 2025 1st list (`scripts/college_pages.py`; the page body already showed it via `am_college_new_first()`).

## 0.47.1 (2026-12-01)

- Home: "Government medical college merit" section (`am_home_colleges()`) with links to every public college page; the 0.46.0 link in the home `content` field did not render (home uses `am_home_html()`).

## 0.47.0 (2026-12-01)

GSC audit #3 P1:
- UET ADP Fall 2026 merit list no. 1 (6 rows, list "ADP 1st list", `predict:false`) in uet.json and an `#adp` section + FAQ on /uet-merit-list/.
- COMSATS: Islamabad Fall 2026 (3rd list) bullet in "at a glance". No newer official COMSATS closing list was reachable (Islamabad Merit.aspx is a per-candidate search; Wah/Attock 403).
- New college pages from existing data: /mdcat-merit-list/queens/, /mdcat-merit-list/akhtar-saeed/ (with dental section), /nums-merit-list/cmh-lahore/ (with BDS), /nums-merit-list/kims/.
- college_pages.py: shorter description ending for long college names (fixes "…1st list Official data." on Continental and Independent).

## 0.46.0 (2026-12-01)

GSC audit #3 P0 (report `apnamerit.com/gsc/gsc-audit-2026-12-01.md`):
- /guides/mdcat-marks-needed/: title shows the UHS session (2026-27, was "(2025)"); new 2026-27 1st selection list table (`[am_mdcat_needed list="first"]`, `am_pcollege_first()`), answer, FAQ and sources updated.
- /merit-data-report-2026/: title/H1 "Closing Merit Trends 2024 to 2026" (was "2025 Season"); intro and UHS/PU FAQ mention the UET Fall 2026 and UHS 2026-27 1st lists.
- Home and /merit-list/ link every government medical college page (`[am_college_links]`): 11 of them were still "discovered, not indexed".

## 0.45.1 (2026-11-30)

- Privacy policy: Advertising section (Google AdSense cookies, Ads Settings and aboutads.info opt-outs, EEA/UK consent and US state opt-out messages).

## 0.45.0 (2026-11-30)

- AdSense (ca-pub-7880203432599449): `google-adsense-account` meta on every page, `adsbygoogle.js` loaded on first interaction or 4 s after load (not on 404, contact, privacy, terms, submit), `/ads.txt` served as text/plain. `am_ad()` / `[am_ad pos]` manual units render only once slot IDs are set in `data/site.json` `adsense.slots`; `.am-ad` reserves 280 px so CLS stays 0.

## 0.44.0 (2026-11-26)

GSC audit 2026-11-21 P0 (after the 26 Nov CTR recheck; owner approved 2026-11-21):
- /guides/merit-vs-open-merit/: title "Open Merit Meaning in Urdu | Merit vs Open Merit" and a Roman Urdu-led description (808 impr, pos 4.7, CTR 0.4% for "open merit meaning" queries).
- /percentage-calculator/: ready tables of common marks out of 1100/1200 and FSc Part-I out of 550 as percentages; title shows 950/1100 = 86.36% (queries "950 out of 1100 as a percentage", 243 impr, 0 clicks).
- UHS private college pages link every public MBBS college page ("Public MBBS college merit pages"), since public college pages are still "discovered - not indexed".
- Not done yet: 1st-2nd-final guide 2026 figures wait for the UHS 2026-27 2nd list.

## 0.43.2 (2026-11-25)

- UHS page titles show the current session (owner 2026-11-21, year only, no other wording): "2026-27" via `{session:uhs}` on the MDCAT hub, private colleges hub and public college pages; "2026" (`{season_year}`) where 2026-27 would pass 60 characters (BDS hub, private college pages, AMC, NSMC, SZMC). Descriptions keep their data year (they quote 2025 figures). `scripts/college_pages.py` `title_year()`.
- Live box: UHS second selection list still awaited (checked 25 Nov).

## 0.43.1 (2026-11-23)

- GTM loads on the first scroll/tap/key/mouse move or 4 s after the load event (whichever is first). Loading it right after load cost Lighthouse mobile 4-8 points (TBT 230-330 ms of GTM + GA4 script; 100 without it).

## 0.43.0 (2026-11-23)

- Google Tag Manager container `GTM-MNRN4VTX` (owner request), ID in `data/site.json` `gtm_id`, code in `inc/analytics.php`. Standard GTM pattern (dataLayer + `gtm.start` inline in `<head>`, noscript iframe after `<body>`), but `gtm.js` is requested only after the load event when the browser is idle, so it does not slow first paint. Not loaded on `/embed/<slug>/` widgets. The owner's pasted snippet had a `gtag()` stub; it is not needed for GTM and was left out.
- Privacy policy: "Cookies and analytics" section (GTM/Google Analytics cookies, opt-out), updated date 2026-11-23.

## 0.42.0 (2026-11-20)

- UHS 2026-27 1st selection lists: open-merit closing aggregate for 19 public and 34 private MBBS colleges (`uhs.json` merit rows year 2026 list 1st, `list_trail` / `private_trail` list 1), with closing merit numbers from the 2026 Final Orders of Merit (public 1ommbbsml26.php, private finalommbbsmlprivatep26.php). Verified independently against the public open-merit page.
- New section "UHS 1st selection list 2026-27" on /mdcat-merit-list/ (`[am_merit_table uni="uhs" list="1st"]`); college and private college pages show a "New: 2026-27 1st selection list" line (`am_college_new_first()`).
- `am_trail_year()`: list-drop and list-when tools show the season with the most lists, so the 2025 trail stays until 2026 has as many lists; private college tables show one season only.
- `scripts/uhs_positions.py` reads the 2026 order-of-merit headers (Tracking ID, Sr#).
- Live box: first selection list out; updates entry.

## 0.41.0 (2026-11-12)

- GSC audit item 5: **KU** open merit BS 1st year morning 2026 (Admissions 2027 closing list of 1 Nov 2026, 66 rows, category K) and **evening** programmes 2025 (Admissions 2026, 23 open merit + BSCS/BSSE test-based, from KU's last-year-closing guidance PDF p. 5); new KU sections "open merit 2026 department-wise" and "morning vs evening", FAQs. **UET** list-by-list table for the Lahore main campus (A1 open merit, lists 1-4 + left-over; lists 2 and 3 parsed from UET's closing merit reports, list 4 parse = data, 0 mismatches). **COMSATS** program-wise table by campus and intake and a cyber security section (existing official figures; no new campus or Islamabad final Fall 2026 figures are published or reachable: Wah/Attock 403, Abbottabad 502, Sahiwal/Vehari sites have none).
- GSC audit item 7: three guides under /guides/: `/guides/merit-vs-open-merit/`, `/guides/matric-fsc-aggregate/` (weights of 9 universities + worked example), `/guides/mdcat-marks-needed/` (`[am_mdcat_needed]`: MDCAT score that reached the highest and lowest 2025 closing merit of each UHS sector for FSc/Matric 900/1000/1050, pass mark as floor). Linked from MDCAT passing marks, percentage calculator, closing-merit guide and related lists.

## 0.40.0 (2026-11-12)

- GSC audit item 6: **8 private medical college pages** where official closing merits exist and Google already shows the site for the college query: UHS private `/mdcat-merit-list/{al-aleem,shalamar,rahbar,continental,independent,sahara}/` and NUMS `/nums-merit-list/{cmh-multan,cmh-kharian}/`. `[am_pcollege]` (`inc/pcolleges.php`): closing merit in every 2025 UHS private list (new `private_trail` in uhs.json: lowest open-merit aggregate per college in private MBBS lists 1-5 and private BDS lists 1-3, re-read from uhs.edu.pk 2026-11-12, lists 1 and last match the existing rows), or by session for NUMS (both 2025-26 PDFs re-read 2026-11-12: CMH Multan 86.538, CMH Kharian 84.479, CIMS Dental 84.8805), BDS where the college has a dental section (Rahbar, CIMS), closing position, rank with neighbours, gap to the lowest public college, MDCAT needed (55% pass mark shown when it binds). Page text from `scripts/college_pages.py` (`build_private`). Ameer-ud-Din already had a page (public college, `/mdcat-merit-list/amc/`).
- Links: `[am_pcollege_links]` on the private MBBS and NUMS pages, MDCAT hub "Other sectors".

## 0.39.0 (2026-11-12)

- GSC audit 2026-11-12, phase 1 (owner approved items 1-4). **CTR titles/descriptions** for 11 pages that rank 6-11 with ~1% CTR (COMSATS, KU, UET, PU, private MBBS, BDS, UET Taxila, merit-list hub, MDCAT hub, two guides): year, "closing merit", program/department/college-wise hooks and real figures.
- **/mdcat-merit-list/ hub** (crawled, not indexed): new intro and a college-wise table near the top (`[am_college_index uni="uhs" table="1"]`: final and 1st list of the newest year, previous final, closing position, each college linked), links to private/BDS/NUMS/compare; the old link list is replaced by the table.
- **Internal links** to discovered-not-indexed pages: every college page ends with links to all other public college pages + private/BDS (`am_college_links_html()`); `[am_college_links uni="uhs"]` on private, BDS and UHS admission pages; COMSATS → FAST/Air/Bahria/ITU calculators + ITU list + compare; PU → ITU list, UAF/ITU calculators, compare, report; KU → NED calculator; UET Taxila → UET campus pages; guides → KEMU/AIMC/Narowal, compare, report, provisional-list guide; related lists widened.
- `/embed/` hub `noindex` (out of the sitemap, llms.txt and IndexNow). Dataset name/temporal show one year when a view has one year ("2025", not "2025–2025"); `includedInDataCatalog` name + url already live.

## 0.38.1 (2026-11-05)

- Speed (Pakistan TTFB): HTML now sends `stale-while-revalidate=600` with `s-maxage=300`, so a Hostinger CDN edge can answer from its expired copy while it refreshes, instead of every visitor after five quiet minutes waiting on the UK origin (owner's browser in Pakistan: CDN HIT ~0.2 s, MISS ~1.2 s). Tested on the v0.38.0 deploy that the LiteSpeed purge does not clear hCDN (edge copies kept the old /guides/ until 300 s), so s-maxage was not raised.

## 0.38.0 (2026-11-05)

- **Admission documents checklist** `/guides/admission-documents-checklist/` (novel idea #7): `[am_doc_checklist]` (`inc/documents.php`) from `data/documents.json`. UHS Punjab MBBS/BDS 2026-27, KMU 2025-26, UET Lahore Fall 2026, UET Taxila 2025, COMSATS 2024-25, KU Admissions 2027: every item paraphrased from the official prospectus/policy with its printed page. Student picks a university and ticks their cases (A-Level, Hafiz, quota seats, outside province, father not alive...), the list keeps only their documents, split into "with the application" and "when selected"; ticks stay in localStorage; "Print or save as PDF" prints only the list. Works without JavaScript (all lists shown with case labels).

## 0.37.0 (2026-11-05)

- **IST Islamabad calculator** `/ist-aggregate-calculator/` (`data/universities/ist.json`): official Merit Determination Criteria read in the owner's Chrome (ugadmission.ist.edu.pk is 502 to the container; www.ist.edu.pk pages render client-side). Engineering FSc/DAE 20% Matric + 40% FSc Part-I/DAE + 40% entry test; engineering A-Level 40% O-Level equivalence + 60% test; computing/science 40% Matric + 60% FSc Part-I (no test). Eligibility floors (engineering Matric 60%, FSc 60%; CS/AI/DS/SE 50%), Fall 2026 seats and accepted tests (NAT, USAT, NET, ECAT, ETEA, MUET, NED, ACT) in the content. IST publishes no closing merit (status only after login on eportal.ist.edu.pk), so no merit page.

## 0.36.1 (2026-11-05)

- Audit H-3 (owner choice 2026-11-05: keep mailto, no Tally): after "Open email with these details", the submit form shows "Copy message" and "Copy email address" buttons, so phones without a mail app can send the merit list from Gmail or any app.

## 0.36.0 (2026-11-05)

- **MDCAT closing merit positions** (UHS 2025-26): `position` + `position_source_url` on 142 uhs.json merit rows (public MBBS Final + 1st, public BDS Final + 1st, private MBBS Final + 1st, private BDS 3rd + 1st) = merit number, in UHS's Final Order of Merit of that sector, of the open-merit student holding each college's closing aggregate. Built by `scripts/uhs_positions.py scripts/uhs_positions_2025.json --write` (IDs matched in memory only; no names/IDs stored). Two rows left blank where the two UHS pages disagree (UCMD private final, Pak Red Crescent private 1st).
- Merit tables show a sortable "Closing position" column when rows have one, plus a source line; college pages print the closing position line; /mdcat-merit-list/ section `#closing-position` + English and Roman Urdu FAQs.

## 0.35.2 (2026-11-02)

- List names such as "Portal, 14 Sep 2024", "Walk-in", "Pref. change (online)" and "Leftover seats" no longer get " list" appended ("Portal, 14 Sep 2024 list") in PHP (`am_list_label`) and the compare tool.

## 0.35.1 (2026-11-02)

- Compare: a year published without a shift (UET Lahore Fall 2024 portal) now joins the program's only shift entry, so e.g. UET CS Lahore shows 2026, 2025 and 2024 in one row (556 → 508 entries); links use a row's `archive_url` when it has one (old UET portal addresses are 404).

## 0.35.0 (2026-11-02)

- **"In which list would you have got in?"** `[am_list_when]` (inc/colleges.php, `AM.listWhen`): enter an MDCAT aggregate, see per Punjab public MBBS college the first of the 13 UHS 2025 selection lists whose open-merit closing reached it, from `uhs.json` `list_trail`. On `/guides/not-selected-in-first-merit-list/#which-list` and `/predictor/`; prefilled from `?agg=` (UHS only) or the saved MDCAT result.
- **All universities at once** `[am_all_aggregates]` (inc/profile.php, `AM.profileValues`): Matric, FSc, FSc Part-I and the test scores the student has, typed once; every university formula runs (23 formulas), each row links to the predictor or calculator. On `/aggregate-calculator/#all`.
- **"Is a retake or improvement worth it?"** in every calculator result (`AM.whatIf`): +10 MDCAT / +20 ECAT / +5% test / +20 FSc marks → new aggregate and the programs that newly reach their closing merit.
- `am_formula_cfg()` shared by calculators and the all-universities form. Engine tests +9.

## 0.34.0 (2026-11-02)

- UET Lahore Fall 2026 closing merit (610 rows: Merit Lists 1 and 4 and left-over seats; lists 2 and 3 parsed but left out to keep the table HTML light) from the live admission.uet.edu.pk portal; default view is now the Fall 2026 4th list with a change column against Fall 2025. Formula source: Undergraduate Prospectus Fall 2026, p. 20 (still 33/50/17). Fall 2025 and 2024 sources now point to their web.archive.org copies (old portal URLs are 404). Season line for UET, new chart `uet-lahore-closing-2026.webp`, rewritten figures on the UET merit list, campus pages, calculator and ECAT guide. check.py accepts half-up rounded figures (as PHP prints them).

## 0.33.2 (2026-11-01)

- wp-admin and wp-login.php now print the theme icon links (same as the front end), so the dashboard tab shows the new logo instead of a browser-cached old /favicon.ico. A wp-admin Site Icon can no longer override the theme icon.

## 0.33.1 (2026-11-01)
Schema: every Dataset's `includedInDataCatalog` now carries the DataCatalog `@type`, `name` and `url` inline (Search Console: Either "name" or "url" should be specified).

## 0.33.0 (2026-11-01)
Ranking: `/mdcat-merit-list/private/` (33 private MBBS colleges) and `/mdcat-merit-list/bds/` (public and private BDS) pages; `[am_merit_table program="…"]` keeps rows whose program contains the text.

## 0.32.0 (2026-11-01)
Student-intent ideas, Tier 2: `/compare/` (two programs or colleges side by side, `[am_compare]`, `inc/compare.php`), list-day live box (`calendar.json` `seasons.<slug>.live`, `am_live_html()`), "Copy top 10 for WhatsApp" on merit tables, "Save as image" result card, predictor College type filter and official UHS fee line.

## 0.31.0 (2026-11-01)
Expert audit v2 fixes and suggestions (owner approved all). See `HANDOFF.md` section "Audit v2 fixes (v0.31.0)" and `audit/2026-11-01-v2/` in project files.

## 0.30.0 (2026-11-01)
Student-intent ideas, Tier 1: shareable result URLs, marks needed for a target, preference order, post-result guides, updates page with RSS and calendar files.

## 0.29.1 (2026-11-01)
Mobile merit tables: row line under the sticky Program column.

## 0.29.0 (2026-11-01)
Light design pass (owner approved all 13 review points). Inner pages: green page-header band (breadcrumb, H1, subtitle) with a trust line (`am_trust_html()`: Official sources · Updated · Checked by Ali Ahmad with initials avatar). Tool pages (`meritlist`/`calculator` templates): `am_tool_first()` keeps the first intro block above the tool and moves the rest of a long pre-tool intro below it. Merit tables: wider on desktop (64rem), one-line cells, closing aggregate in bold green, rounded frame, sticky Program column and scroll hint on mobile. Calculator card shadow, grey prefilled "out of" boxes, result number in a green box. Predictor help text below the input. Home cards: outline Calculator buttons, 2-line descriptions. FAQ +/− marker, softer link underlines, tighter headings, Related links as pills, slim page disclaimer. `am.css` inline budget raised to 20 KB raw (~4.5 KB gzipped).

## 0.28.0 (2026-11-01)
New `/guides/` hub (CollectionPage, `[am_hub type="guides"]` lists every `/guides/` page plus `/mdcat-passing-marks/` and `/uhs-mbbs-admission/`). Header: "Guides" replaces "Methodology" (desktop only, hidden under 480 px; Methodology stays in the footer). Footer Tools column links Guides. Guide pages now have `/guides/` as breadcrumb parent.

## 0.27.0 (2026-11-01)
New logo and a redesigned header and footer. Logo mark = letter A on the green tile with a gold "top merit" dot, inline SVG (no request) via `am_logo_mark()` / `am_brand()`; same drawing in `assets/icons/icon.svg`, `icon-48.png`, `icon-180.png`, `favicon.ico` and new `logo-512.png` (Organization logo in JSON-LD). Header: accent top bar, wordmark with tagline on desktop and stacked wordmark on mobile, pill nav with the Predictor as a button (`"cta": true` in `data/nav.json`); one line from 360 px. Footer: dark green, brand column + Tools / Data / Site columns (`"col"` in `data/nav.json` footer items), disclaimer bar. `am.css` comments removed to stay under the 14 KB inline budget.

## 0.19.0 (2026-11-01)
Audit suggestions G-01 and G-02: `/mdcat-passing-marks/` (minimum marks table + live eligibility check, `[am_elig_check]`) and `/uhs-mbbs-admission/` (UHS 2026-27 official schedule from `data/calendar.json` `seasons.uhs`, `[am_season]`, next-step line in JS). New token `{session:<slug>}`. Details in `HANDOFF.md`.

## 0.18.1 (2026-11-01)
F-24 follow-up: comma message also where a browser gives no `badInput` (field typed into but empty), and no " marks" after labels with "score" or "%".

## 0.18.0 (2026-11-01)
Audit 2026-11-01, Phase 4 (UX): F-21 predictor saved-aggregate chips below the input with a "Using your saved…" line, F-22 header nav one line at 375 px, F-24 comma message and no "marks marks", F-18 in-content links to IBCC, percentage, report, open data and embed pages. F-20 verified (Lighthouse target-size passes), no change. Details in `HANDOFF.md`.

## 0.17.0 (2026-11-01)
Audit 2026-11-01, Phase 1: F-01 eligibility floors in calculators and predictor (UHS MDCAT 55/50 + HSSC 60, UET Taxila, Air, Bahria, COMSATS, ITU, UAF, NED). New `[am_eligibility]` shortcode, `check.py [elig]`. Details in `HANDOFF.md`.

## 0.16.0 (2026-11-01)
Audit 2026-11-01, Phase 3 (content and trust): F-02, F-03, F-04, F-05, F-09, F-10, F-11, F-12, F-13, F-14, F-15 fixed; F-26 already sourced. Details in `HANDOFF.md`. New `check.py` checks `[sources]` and `[copy]`.

## 0.15.1 and earlier
See `HANDOFF.md` sections per phase.
