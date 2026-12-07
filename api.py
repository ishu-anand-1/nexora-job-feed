"""FastAPI entry point for the JOBVERSE / Beep job-feed backend."""
import logging
import os
from functools import lru_cache
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from jobfeed.feed import dedupe, is_fresher, load, normalize_city, search, suggest_titles

logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_DATA_PATH = BASE_DIR / "data" / "jobs.json"

DEFAULT_CORS_ORIGINS = [
    "https://nexora-job-feed.vercel.app",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]


def _get_cors_origins() -> list[str]:
    raw = os.getenv("CORS_ORIGINS", "").strip()
    if not raw:
        return DEFAULT_CORS_ORIGINS
    origins = [
        origin.strip().rstrip("/")
        for origin in raw.split(",")
        if origin.strip() and origin.strip() != "*"
    ]
    return list(dict.fromkeys(origins)) or DEFAULT_CORS_ORIGINS


def _get_data_path() -> Path:
    custom = os.getenv("JOBS_DATA_PATH", "").strip()
    return Path(custom) if custom else DEFAULT_DATA_PATH


@lru_cache(maxsize=1)
def _cached_jobs(path_str: str) -> tuple[dict, ...]:
    data = load(path_str)
    if not isinstance(data, list):
        raise ValueError("Job dataset must be a JSON array.")
    return tuple(data)


def get_jobs_dataset() -> list[dict]:
    data_path = _get_data_path()
    try:
        return list(_cached_jobs(str(data_path)))
    except FileNotFoundError as exc:
        logger.exception("Dataset file not found at %s", data_path)
        raise HTTPException(status_code=503, detail="Job dataset is unavailable.") from exc
    except Exception as exc:
        logger.exception("Failed to load job dataset from %s", data_path)
        raise HTTPException(status_code=500, detail="Failed to load job dataset.") from exc


def compute_dataset_stats(raw_jobs: list[dict]) -> dict:
    deduped = dedupe(raw_jobs)
    fresher_jobs = [j for j in deduped if is_fresher(j)]
    cities = sorted({normalize_city(j.get("city")) for j in deduped if normalize_city(j.get("city"))})
    companies = sorted({str(j.get("company", "")).strip() for j in deduped if str(j.get("company", "")).strip()})
    titles = sorted(
        {
            " ".join(str(j.get("title", "")).split()).title()
            for j in deduped
            if str(j.get("title", "")).strip()
        }
    )
    return {
        "raw_total": len(raw_jobs),
        "total_jobs": len(deduped),
        "fresher_jobs": len(fresher_jobs),
        "unique_companies": len(companies),
        "unique_cities": len(cities),
        "cities": cities,
        "titles": titles,
        "dataset_note": "Derived from the supplied fictional sample dataset (data/jobs.json).",
    }


app = FastAPI(
    title="JOBVERSE API",
    description="Backend API for the Beep job-feed task using the supplied fictional dataset.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_get_cors_origins(),
    allow_credentials=False,
    allow_methods=["GET", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/")
def root() -> dict:
    return {
        "name": "JOBVERSE API",
        "status": "ok",
        "dataset": "data/jobs.json (fictional sample dataset)",
        "endpoints": {
            "health": "/health",
            "jobs": "/jobs",
            "stats": "/stats",
        },
    }


@app.get("/health")
def health() -> dict:
    jobs = get_jobs_dataset()
    return {
        "status": "ok",
        "jobs_loaded": len(jobs),
    }


@app.get("/stats")
def stats() -> dict:
    raw_jobs = get_jobs_dataset()
    return compute_dataset_stats(raw_jobs)


@app.get("/jobs")
def list_jobs(
    city: Optional[str] = Query(default=None, description="Optional city filter (case-insensitive, supports aliases)."),
    q: Optional[str] = Query(default=None, description="Optional role title search query."),
    fresher_only: bool = Query(default=True, description="Filter to fresher-eligible roles (<= 1 year)."),
) -> dict:
    raw_jobs = get_jobs_dataset()
    results = search(raw_jobs, city=city, role_contains=q, fresher_only=fresher_only)
    applied_city = normalize_city(city) if city and city.strip() else None
    applied_q = q.strip() if q and q.strip() else None
    return {
        "count": len(results),
        "fresher_only": fresher_only,
        "city": applied_city,
        "q": applied_q,
        "jobs": results,
    }


@app.get("/suggestions")
def list_suggestions(
    q: str = Query(default="", description="Role search prefix or fuzzy query."),
    city: Optional[str] = Query(default=None, description="Optional city filter."),
    fresher_only: bool = Query(default=False, description="Optionally scope suggestions to fresher roles."),
    limit: int = Query(default=6, ge=1, le=10, description="Maximum suggestions to return."),
) -> dict:
    raw_jobs = get_jobs_dataset()
    suggestions = suggest_titles(
        raw_jobs,
        query=q,
        city=city,
        fresher_only=fresher_only,
        limit=limit,
    )
    return {
        "q": q.strip(),
        "count": len(suggestions),
        "suggestions": suggestions,
    }

