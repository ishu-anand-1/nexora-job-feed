# NEXORA — Beep Engineering Task Submission

Backend-first implementation of the **Beep Engineering Hiring Task** (Primary Track: **Backend**), paired with an additional **NEXORA** React + TypeScript early-career job discovery frontend wired to the FastAPI service.

> **Disclaimer:** This project uses the supplied fictional dataset ([data/jobs.json](data/jobs.json), 325 sample records with placeholder `jobs.example.com` URLs) for demonstration purposes. It is not an official product and does not list real vacancies or process applications.

---

## Track Scope & Disclosure

- **Primary Track (Assessed):** Python bug fixes in `jobfeed/feed.py`, `search(...)` implementation, FastAPI HTTP endpoints (`GET /`, `/health`, `/jobs`, `/stats`), pytest verification, and `NOTES.md`.
- **Additional Frontend Scope:** A responsive light-theme React interface (`frontend/`, branded **NEXORA**) inspired by clean editorial product design, connected to the live FastAPI backend. The original supplied tests (`tests/test_feed.py`) and dataset (`data/jobs.json`) remain unmodified.

---

## Features

### Backend (`jobfeed/feed.py` & `api.py`)
- **City normalization (`normalize_city`):** Case-insensitive and whitespace-normalized mapping (`bangalore` -> `Bengaluru`, `gurgaon` -> `Gurugram`, `delhi` -> `New Delhi`, `navi mumbai` -> `Mumbai`) plus clean title-casing.
- **Experience parsing (`min_years`, `is_fresher`):** Extracts the smallest year count from ranges (`0-2 yrs` -> `0`, `1-3 years` -> `1`), treats `Fresher` / `Internship` labels as `0`, and safely handles empty/malformed values.
- **Duplicate removal (`dedupe`):** Case-insensitive, whitespace-normalized deduplication across `(company, title, normalized_city)` preserving the first occurrence.
- **Search (`search` & `suggest_titles`):** Supports optional `city`, `role_contains` (exact, partial, synonym, and typo-tolerant fuzzy matching), and `fresher_only=True` filtering, newest-first sorting by `posted_on`, and non-mutating output.
- **FastAPI Endpoints:** `GET /`, `GET /health`, `GET /stats`, `GET /jobs`, and `GET /suggestions` with configurable CORS and structured JSON responses.

### Frontend (`frontend/` — NEXORA)
- **Clean Light Design System:** Warm off-white background (`#F7F8FA`), deep navy typography (`#101828`), white rounded cards (`16px`), soft borders (`#E4E7EC`), and electric blue accent (`#3867F5`).
- **Smart Fuzzy Autocomplete & Two-Column Discovery:** Hero and desktop sidebar comboboxes (`SearchAutocomplete`) with real-time debounced role suggestions, match highlighting, synonym/typo tolerance, keyboard navigation, and empty states synchronized with numbered pagination (`6` jobs per page), loading skeletons, error retry, and collapsible mobile filters.
- **Signature Jelly Scroll:** Passive scroll-velocity + `requestAnimationFrame` spring deformation on job cards (resetting cleanly across page transitions), scaled down on mobile and disabled for `prefers-reduced-motion`.

---

## Tech Stack

- **Backend:** Python 3.11+, FastAPI, Uvicorn, Pytest, HTTPX
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Framer Motion, Lucide Icons, Vitest, React Testing Library

---

## Folder Structure

```text
job-feed-starter/
├── api.py                        # FastAPI entry point (/, /health, /stats, /jobs)
├── data/
│   └── jobs.json                 # Original 325 fictional job records (unmodified)
├── jobfeed/
│   ├── __init__.py
│   └── feed.py                   # Core cleaning, normalization, dedupe, and search() logic
├── tests/
│   ├── test_feed.py              # Original supplied tests (unmodified)
│   └── test_search_and_api.py    # Unit + FastAPI endpoint tests
├── frontend/                     # NEXORA React + Vite + TypeScript UI
│   ├── public/favicon.svg
│   ├── src/
│   │   ├── components/           # Navbar, Hero, JobDiscovery, JellyJobCard, Pagination, HowItWorks, Footer
│   │   ├── hooks/                # useDebouncedValue, useIsMobile
│   │   ├── lib/api.ts            # Environment-configured FastAPI client
│   │   ├── types/job.ts
│   │   └── App.test.tsx          # Vitest + Testing Library integration tests
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   ├── vercel.json
│   └── vite.config.ts
├── .env.example
├── .gitignore
├── ISSUE.md
├── NOTES.md
├── Procfile
├── README.md
└── requirements.txt
```

---

## Installation & Running Locally

### 1. Backend

```bash
pip install -r requirements.txt
uvicorn api:app --reload --host 127.0.0.1 --port 8000
```

Verify endpoints:
- `http://127.0.0.1:8000/`
- `http://127.0.0.1:8000/health`
- `http://127.0.0.1:8000/jobs?city=Pune&q=analyst&fresher_only=true`

### 2. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`.

---

## Environment Variables

- **Backend:**
  - `PORT` (default `8000`)
  - `CORS_ORIGINS` (comma-separated allowed origins, defaults to local Vite origins)
  - `JOBS_DATA_PATH` (optional path override for `jobs.json`)
- **Frontend (`frontend/.env`):**
  - `VITE_API_BASE_URL` (e.g. `http://127.0.0.1:8000`)

---

## API Examples

### `GET /health`
```json
{ "status": "ok", "jobs_loaded": 325 }
```

### `GET /jobs?city=Pune&q=analyst&fresher_only=true`
```json
{
  "count": 1,
  "fresher_only": true,
  "city": "Pune",
  "q": "analyst",
  "jobs": [
    {
      "id": "J156",
      "title": "Data Analyst",
      "company": "Acme Labs",
      "city": "Pune",
      "experience": "0-2 yrs",
      "posted_on": "2026-11-13",
      "url": "https://jobs.example.com/156"
    }
  ]
}
```

---

## Running Tests

### Backend Tests
```bash
python -m pytest -v
```

### Frontend Tests, Typecheck & Production Build
```bash
cd frontend
npm test
npm run typecheck
npm run build
```

---

## Deployment Notes

- **Backend (Render):**
  - Root Directory: blank (repository root)
  - Build Command: `pip install -r requirements.txt`
  - Start Command: `uvicorn api:app --host 0.0.0.0 --port $PORT` (configured in `Procfile`)
  - Environment Variable: `CORS_ORIGINS=https://nexora-job-feed.vercel.app`
- **Frontend (Vercel):**
  - Root Directory: `frontend`
  - Framework Preset: `Vite` (`frontend/vercel.json`)
  - Install Command: `npm install`
  - Build Command: `npm run build`
  - Output Directory: `dist`
  - Environment Variable: `VITE_API_BASE_URL=https://nexora-job-feed.onrender.com` (requires a redeploy after changing env vars)
