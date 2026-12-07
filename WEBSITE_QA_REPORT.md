# WEBSITE_QA_REPORT — NEXORA / JOBVERSE End-to-End QA Audit

**Audit Date:** 2026-12-07  
**Environment Verified:** Python `3.11.8` (`uvicorn` FastAPI on `127.0.0.1:8010`) + Vite `6.4.6` / React `19` (`127.0.0.1:5174`) + Headless Google Chrome (`playwright-core`)  
**Allowed Statuses Used:** `PASS` | `FAIL` | `BLOCKED` | `NOT IMPLEMENTED`

---

## 1. Total Tests Executed

- **Total checks executed:** **96** (`27` automated suite checks + `67` live Playwright browser & API checks + `2` blocked external checks)

## 2. Passed Tests

- **PASS:** **94**
  - Automated suites: `13` pytest + `1` `compileall` + `11` Vitest + `1` `tsc --noEmit` + `1` `vite build` = **`27` PASS**
  - Live Playwright browser & API audit (`qa_full_audit.mjs`): `3` homepage/navigation/reload + `21` search queries/paste-Enter + `5` autocomplete interactions + `5` UI city filters + `2` fresher toggle/combined checks + `4` pagination checks + `4` Jelly Scroll checks (desktop, touch emulation, reduced-motion, non-card isolation) + `9` viewport responsiveness/non-overlap checks + `1` offline API error-state check + `13` live API endpoint checks = **`67` PASS**

## 3. Failed Tests

- **FAIL:** **0** (1 punctuation-only query bug was discovered during the initial QA pass, fixed, and retested to `PASS`.)

## 4. Blocked Tests

- **BLOCKED:** **2**
  1. **Physical Mobile Device Touch Verification (`BLOCKED`):** Touch interaction and scroll deformation were verified under Playwright Chromium mobile emulation (`hasTouch: true, isMobile: true` at `390×844`), not on physical iOS/Android hardware.
  2. **Live Cloud Deployment Verification (`BLOCKED`):** No remote GitHub repository or Render/Vercel hosting credentials exist in the local workspace, so live production URL verification could not run.

## 5. Bugs Discovered

1. **Special-character-only query (`"@#$%^&*"`) returned all `164` jobs instead of `0`:**
   - **Location:** `_score_title_match` in [jobfeed/feed.py](file:///d:/job/job-feed-starter/jobfeed/feed.py).
   - **Cause:** `_normalize_role_text("@#$%^&*")` stripped punctuation to `""`, and `_score_title_match` returned `1` when `norm_query` was empty instead of distinguishing whitespace-only queries from punctuation-only queries.

## 6. Bugs Fixed

1. **Fixed punctuation-only query handling (`PASS` after retest):**
   - Updated `_score_title_match` in [jobfeed/feed.py](file:///d:/job/job-feed-starter/jobfeed/feed.py) to return `1` only when `raw_query` is `None`/whitespace, and `0` when a non-empty query normalizes to empty.
   - Added regression assertions in [tests/test_search_and_api.py](file:///d:/job/job-feed-starter/tests/test_search_and_api.py).
   - Retested live in Chrome (`qa_full_audit.mjs`): `"@#$%^&*"` now returns `"0 opportunities"` and `suggestions: []`.

## 7. Search and Autocomplete Test Results

Verified live in `#hero-role-search` against `uvicorn` (`qa_full_audit.mjs`) and unit-tested in `pytest` & `vitest`:

| Input | Live Website Result (`GET /jobs`) | Live Autocomplete Suggestions | Status | Evidence |
| --- | --- | --- | --- | --- |
| `software` | `Showing 1–6 of 33 opportunities` | `["Software Engineer Intern", "Senior Software Engineer"]` | `PASS` | Chrome DOM + pytest |
| `soft` | `Showing 1–6 of 33 opportunities` | `["Software Engineer Intern", "Senior Software Engineer"]` | `PASS` | Prefix match + `<mark>` highlight |
| `softwere` | `Showing 1–6 of 33 opportunities` | `["Software Engineer Intern", "Senior Software Engineer"]` | `PASS` | Damerau-Levenshtein fuzzy match |
| `softwar` | `Showing 1–6 of 33 opportunities` | `["Software Engineer Intern", "Senior Software Engineer"]` | `PASS` | Fuzzy match verified |
| `developer` | `Showing 1–6 of 19 opportunities` | `["Frontend Developer"]` | `PASS` | Exact token match |
| `developr` | `Showing 1–6 of 19 opportunities` | `["Frontend Developer"]` | `PASS` | Fuzzy match verified |
| `internship` | `Showing 1–6 of 55 opportunities` | `["Graphic Designer Intern", "Marketing Intern", "Software Engineer Intern"]` | `PASS` | Synonym (`internship` -> `intern`) |
| `interns` | `Showing 1–6 of 55 opportunities` | `["Graphic Designer Intern", "Marketing Intern", "Software Engineer Intern"]` | `PASS` | Synonym (`interns` -> `intern`) |
| `intership` | `Showing 1–6 of 55 opportunities` | `["Graphic Designer Intern", "Marketing Intern", "Software Engineer Intern"]` | `PASS` | Fuzzy + synonym combined |
| `backend` | `Showing 1–6 of 16 opportunities` | `["Backend Engineer"]` | `PASS` | Exact match |
| `front end` | `Showing 1–6 of 19 opportunities` | `["Frontend Developer"]` | `PASS` | Multi-word phrase normalization |
| `fullstack` | `0 opportunities` on `data/jobs.json` (0 Full Stack roles in dataset); synthetic `"Full Stack Developer"` matches | `[]` on `data/jobs.json`; `["Full Stack Developer"]` on synthetic list | `PASS` | Synonym verified in `pytest` & `vitest`; dataset lacks Full Stack roles |
| `data analyst` | `Showing 1–6 of 13 opportunities` | `["Data Analyst"]` | `PASS` | Chrome DOM verified |
| `data anlyst` | `Showing 1–6 of 13 opportunities` | `["Data Analyst"]` | `PASS` | Multi-token fuzzy match |
| `reactjs` | `0 opportunities` on `data/jobs.json` (0 React roles in dataset); synthetic `"React.js Engineer"` / `"React.js Developer"` match | `[]` on `data/jobs.json`; `["React.Js Engineer"]` / `["React.js Developer"]` on synthetic list | `PASS` | Synonym verified in `pytest` & `vitest`; dataset lacks React roles |
| `randomxyz123` | `0 opportunities` | `[]` (`No matching roles found`) | `PASS` | Clean empty state |
| `DATA ANALYST` | `Showing 1–6 of 13 opportunities` | `["Data Analyst"]` | `PASS` | Case-insensitive |
| `  analyst  ` | `Showing 1–6 of 13 opportunities` | `["Data Analyst"]` | `PASS` | Whitespace trimmed |
| `@#$%^&*` | `0 opportunities` | `[]` | `PASS` | Fixed & retested |
| `a` × 120 | `0 opportunities` | `[]` | `PASS` | Long query handled safely |
| Paste `"Backend"` + `Enter` | `Showing 1–6 of 16 opportunities` | `["Backend Engineer"]` | `PASS` | Clipboard paste + immediate submit |

- **Autocomplete Interactions (`PASS`):**
  - Dropdown renders below input, `<= 6` unique suggestions, `<mark>` match highlight verified.
  - `ArrowDown` / `ArrowUp` / `Enter` navigation selects highlighted suggestion and updates job list (`PASS`).
  - `Escape` closes dropdown without erasing input (`PASS`); outside click closes dropdown (`PASS`).
  - `350ms` typing debounce verified (`typingQueries: ["marketing"]`), `/stats` requested once before reload (`statsRequestsBeforeReload: 1`), `0` `/suggestions` requests fired while typing (`PASS`).

### City & Fresher Filter Checks (`PASS`)
- UI city filter: `Pune` (`26`), `Mumbai` (`30`), `Bengaluru` (`23`), `Hyderabad` (`18`), `New Delhi` (`25`); clearing restores `164` (`PASS`).
- Fresher toggle OFF -> `Showing 1–6 of 231 opportunities`; ON -> `Showing 1–6 of 164 opportunities`; combined `Pune` + `data anlyst` + `fresher_only=true` -> `1` opportunity (`PASS`).
- **Ambiguity Note on `1-3 years` Experience Values:** In [data/jobs.json](file:///d:/job/job-feed-starter/data/jobs.json), the `164` fresher-filtered deduplicated jobs comprise `'Fresher': 28`, `'Internship': 28`, `'Freshers welcome': 23`, `'0-2 yrs': 23`, `'0-1 years': 22`, `'0 to 1 year': 17`, and `'1-3 years': 23` (non-fresher `67` jobs: `'3-5 years': 25`, `'5+ years': 23`, `'2+ years': 19`). `'1-3 years'` posts are included per `is_fresher` (`min_years <= 1`) and [tests/test_feed.py](file:///d:/job/job-feed-starter/tests/test_feed.py) (`assert min_years("1-3 years") == 1`), even though `1-3 years` literally requires >= 1 year of experience.

## 8. Pagination Test Results

- `PASS`: `6` jobs per page (`28` pages for `164` fresher jobs), zero `Load More` / `Show all` buttons.
- `PASS`: Pages `1` (`1–6`), `2` (`7–12`), `3` (`13–18`) display `18` unique IDs with zero duplicates.
- `PASS`: `Previous` disabled on Page 1; Page 28 (`163–164 of 164`, 2 cards) disables `Next`; `Previous` returns to Page 27 (`157–162`).
- `PASS`: Changing city to `Pune` resets active page (`aria-current="page"`) to `Page 1`; empty/single-page results hide pagination.
- `PASS`: Mobile pagination renders compact `< 1 2 3 ... 28 >` (`284px` wide, `40px` touch target height) with zero wrapping.

## 9. Jelly Scroll Test Results

- `PASS`: Desktop scroll deformation observed in Chrome: `jellyActive = matrix3d(0.994026, 0.00951325, 0, 0, -0.00218568, 1.0126, 0, 0, 0, 0, 1, -0.00111111, 0, 1.60339, 0, 1)` -> settled `jellySettled = matrix3d(0.999997, 5.22622e-06, 0, 0, -1.22315e-06, 1.00001, 0, 0, 0, 0, 1, -0.00111111, 0, 0.000891944, 0, 1)`.
- `PASS`: Mobile touch-emulation (`hasTouch: true, isMobile: true`, `390×844`) tap-filter + scroll deformation: `touchJelly = matrix3d(0.997996, 0.00300717, 0, 0, -0.000747295, 1.004, 0, 0, 0, 0, 1, -0.00111111, 0, 0.500532, 0, 1)`.
- `PASS`: `prefers-reduced-motion: reduce` keeps cards at `transform: "none"` (`reducedJelly: "none"`).
- `PASS`: Non-card UI elements (Navbar, Pagination) stay `"none"`; `Apply` anchors remain clickable; passive scroll listener & `requestAnimationFrame` cleanup verified in Vitest.
- `BLOCKED`: Physical iOS/Android hardware touch scroll check.

## 10. Mobile Responsiveness Results

All **9** viewports passed in live Chrome (`qa_full_audit.mjs`) with `scrollWidth === innerWidth`, `cardOverlap: false`, and `0` console/page/network errors:

| Viewport | `scrollWidth` / `innerWidth` | Pagination Width | Card Overlap | Status |
| --- | --- | ---: | --- | --- |
| `320 × 568` (portrait) | `320 / 320` | `284px` | `false` | `PASS` |
| `360 × 800` (portrait) | `360 / 360` | `284px` | `false` | `PASS` |
| `390 × 844` (portrait) | `390 / 390` | `284px` | `false` | `PASS` |
| `430 × 932` (portrait) | `430 / 430` | `284px` | `false` | `PASS` |
| `568 × 320` (landscape) | `568 / 568` | `284px` | `false` | `PASS` |
| `844 × 390` (landscape) | `844 / 844` | `523px` | `false` | `PASS` |
| `768 × 1024` (tablet) | `768 / 768` | `523px` | `false` | `PASS` |
| `1024 × 768` (laptop) | `1024 / 1024` | `523px` | `false` | `PASS` |
| `1440 × 900` (desktop) | `1440 / 1440` | `523px` | `false` | `PASS` |

## 11. API Test Results

| Endpoint | HTTP Status | Observed Result | Status |
| --- | ---: | --- | --- |
| `GET /` | `200` | API status JSON | `PASS` |
| `GET /health` | `200` | `{"status":"ok","jobs_loaded":325}` | `PASS` |
| `GET /stats` | `200` | `total_jobs: 231`, `fresher_jobs: 164`, `cities: 7`, `companies: 8` | `PASS` |
| `GET /jobs` | `200` | `count: 164`, sorted newest-first, unique IDs | `PASS` |
| `GET /jobs?city=Pune` | `200` | `count: 26` | `PASS` |
| `GET /jobs?q=Backend` | `200` | `count: 16` | `PASS` |
| `GET /jobs?city=Pune&q=Backend` | `200` | `count: 4` | `PASS` |
| `GET /jobs?city=Mumbai&q=Backend` | `200` | `count: 1` | `PASS` |
| `GET /jobs?city=Unknowncity&q=xyz123` | `200` | `count: 0`, `jobs: []` | `PASS` |
| `GET /jobs?fresher_only=false` | `200` | `count: 231` | `PASS` |
| `GET /jobs?city=Delhi` | `200` | `count: 25` (`New Delhi`) | `PASS` |
| `GET /jobs?city=Patna` | `200` | `count: 0`, `jobs: []` | `PASS` |
| `GET /jobs?fresher_only=invalid` | `422` | Validation error JSON | `PASS` |
| Missing dataset (`JOBS_DATA_PATH`) | `503` | `Job dataset is unavailable.` (`pytest`) | `PASS` |

- Browser error-state test (aborting `/jobs` route): renders `"Could not reach the job feed API"` (`PASS`).
- Reload, `goBack`/`goForward`, `Tab`/`Shift+Tab` keyboard focus, and CORS verified with `0` console errors, `0` page errors, and `0` failed requests (`PASS`).

## 12. Build and Pytest Results

- `python -m compileall jobfeed`: **`PASS`** (exit `0`)
- `python -m pytest -v`: **`PASS`** (`13/13` passed in `6.49s` — `3/3` original in [tests/test_feed.py](file:///d:/job/job-feed-starter/tests/test_feed.py) untouched + `10/10` in [tests/test_search_and_api.py](file:///d:/job/job-feed-starter/tests/test_search_and_api.py))
- `npm test` (`vitest run`): **`PASS`** (`11/11` passed in [frontend/src/App.test.tsx](file:///d:/job/job-feed-starter/frontend/src/App.test.tsx))
- `npm run typecheck` (`tsc --noEmit`): **`PASS`** (exit `0`)
- `npm run build` (`tsc -b && vite build`): **`PASS`** (`4.60s`, `dist/index.html` `1.03 kB`, CSS `21.74 kB`, JS `392.31 kB`)

## 13. Remaining Issues

1. **Physical Mobile Hardware (`BLOCKED`):** Verified via Playwright Chromium touch emulation (`hasTouch: true, isMobile: true`), not on physical mobile hardware.
2. **Cloud Deployment (`BLOCKED`):** Local workspace has no git remote or cloud deployment credentials.
3. **Dataset Coverage & `1-3 years` Rule:** [data/jobs.json](file:///d:/job/job-feed-starter/data/jobs.json) has no `Full Stack` or `React.js` records (queries return `0` on live data despite verified synonym support) and includes `23` `'1-3 years'` posts under `fresher_only=true` per the original `min_years <= 1` specification.
