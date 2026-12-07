import copy
from fastapi.testclient import TestClient

from api import _get_cors_origins, app
from jobfeed.feed import (
    dedupe,
    fresher_feed,
    is_fresher,
    load,
    min_years,
    normalize_city,
    search,
    suggest_titles,
)


client = TestClient(app)


def test_normalize_city_aliases_and_whitespace():
    assert normalize_city("  bangalore ") == "Bengaluru"
    assert normalize_city("GURGAON") == "Gurugram"
    assert normalize_city("delhi") == "New Delhi"
    assert normalize_city("  navi   mumbai ") == "Mumbai"
    assert normalize_city("  new   delhi ") == "New Delhi"
    assert normalize_city("remote") == "Remote"
    assert normalize_city("") == ""
    assert normalize_city(None) == ""


def test_min_years_and_is_fresher_edge_cases():
    assert min_years("0 to 1 year") == 0
    assert min_years("0-1 years") == 0
    assert min_years("2+ years") == 2
    assert min_years("Fresher") == 0
    assert min_years("Freshers welcome") == 0
    assert min_years("Internship") == 0
    assert min_years("") is None
    assert min_years(None) is None
    assert min_years("Experience not specified") is None

    assert is_fresher({"experience": "0-2 yrs"}) is True
    assert is_fresher({"experience": "1-3 years"}) is True
    assert is_fresher({"experience": "2+ years"}) is False
    assert is_fresher({"experience": None}) is False
    assert is_fresher({}) is False


def test_dedupe_normalizes_and_preserves_first_occurrence():
    first = {
        "id": "J1",
        "company": "  Acme   Labs ",
        "title": "Data Analyst",
        "city": "Bangalore",
        "url": "https://x/1",
    }
    second = {
        "id": "J2",
        "company": "acme labs",
        "title": "DATA   ANALYST",
        "city": "bengaluru",
        "url": "https://x/1?utm_source=feed",
    }
    unrelated = {
        "id": "J3",
        "company": "Acme Labs",
        "title": "Backend Engineer",
        "city": "Bengaluru",
        "url": "https://x/2",
    }
    result = dedupe([first, second, unrelated])
    assert [item["id"] for item in result] == ["J1", "J3"]
    assert dedupe([]) == []
    assert dedupe(None) == []


def test_search_filters_sorting_and_immutability():
    sample = [
        {
            "id": "1",
            "title": "Data Analyst",
            "company": "Acme Labs",
            "city": "pune",
            "experience": "0-2 yrs",
            "posted_on": "2026-11-10",
            "url": "https://x/1",
        },
        {
            "id": "2",
            "title": "Senior Data Analyst",
            "company": "Orbit Retail",
            "city": "Pune",
            "experience": "3-5 years",
            "posted_on": "2026-11-25",
            "url": "https://x/2",
        },
        {
            "id": "3",
            "title": "Business Analyst",
            "company": "Quanta AI",
            "city": "PUNE",
            "experience": "Fresher",
            "posted_on": "2026-11-22",
            "url": "https://x/3",
        },
        {
            "id": "4",
            "title": "Frontend Developer",
            "company": "Kite Finance",
            "city": "bangalore",
            "experience": "Internship",
            "posted_on": "2026-11-28",
            "url": "https://x/4",
        },
    ]
    snapshot = copy.deepcopy(sample)

    pune_analysts = search(sample, city="Pune", role_contains="analyst")
    assert [j["id"] for j in pune_analysts] == ["3", "1"]
    assert all(j["city"] == "Pune" for j in pune_analysts)

    all_pune_analysts = search(sample, city="pune", role_contains="ANALYST", fresher_only=False)
    assert [j["id"] for j in all_pune_analysts] == ["2", "3", "1"]

    blr = search(sample, city="Bengaluru")
    assert [j["id"] for j in blr] == ["4"]
    assert blr[0]["city"] == "Bengaluru"

    assert search(sample, city="Chennai") == []
    assert search([], city="Pune") == []
    assert search(None) == []
    assert sample == snapshot


def test_search_on_real_dataset():
    jobs = load("data/jobs.json")
    assert len(jobs) == 325

    fresher_all = search(jobs)
    assert len(fresher_all) == len(fresher_feed(jobs))
    assert len(fresher_all) > 0
    dates = [j["posted_on"] for j in fresher_all]
    assert dates == sorted(dates, reverse=True)
    assert all(is_fresher(j) for j in fresher_all)

    all_levels = search(jobs, fresher_only=False)
    assert len(all_levels) == len(dedupe(jobs))
    assert len(all_levels) > len(fresher_all)

    pune_analysts = search(jobs, city="Pune", role_contains="analyst", fresher_only=True)
    assert len(pune_analysts) > 0
    assert all(j["city"] == "Pune" and "analyst" in j["title"].lower() and is_fresher(j) for j in pune_analysts)


def test_api_root_health_and_stats():
    root_res = client.get("/")
    assert root_res.status_code == 200
    assert root_res.json()["status"] == "ok"

    health_res = client.get("/health")
    assert health_res.status_code == 200
    assert health_res.json() == {"status": "ok", "jobs_loaded": 325}

    stats_res = client.get("/stats")
    assert stats_res.status_code == 200
    stats = stats_res.json()
    assert stats["raw_total"] == 325
    assert stats["total_jobs"] == 231
    assert stats["fresher_jobs"] == 164
    assert stats["unique_companies"] == 8
    assert stats["unique_cities"] == 7
    assert "Data Analyst" in stats["titles"]
    assert "Frontend Developer" in stats["titles"]


def test_api_jobs_endpoint_and_cors():
    res = client.get("/jobs", params={"city": "Pune", "q": "analyst"}, headers={"Origin": "http://localhost:5173"})
    assert res.status_code == 200
    assert res.headers.get("access-control-allow-origin") == "http://localhost:5173"
    body = res.json()
    assert body["count"] == len(body["jobs"])
    assert body["city"] == "Pune"
    assert body["q"] == "analyst"
    assert body["fresher_only"] is True
    assert body["count"] > 0
    dates = [j["posted_on"] for j in body["jobs"]]
    assert dates == sorted(dates, reverse=True)
    assert all(j["city"] == "Pune" and "analyst" in j["title"].lower() for j in body["jobs"])

    all_res = client.get("/jobs", params={"city": "bangalore", "fresher_only": "false"})
    assert all_res.status_code == 200
    all_body = all_res.json()
    assert all_body["city"] == "Bengaluru"
    assert all_body["fresher_only"] is False
    assert any(not is_fresher(j) for j in all_body["jobs"])

    empty_res = client.get("/jobs", params={"city": "NonExistentCity"})
    assert empty_res.status_code == 200
    assert empty_res.json()["count"] == 0
    assert empty_res.json()["jobs"] == []

    bad_res = client.get("/jobs", params={"fresher_only": "notabool"})
    assert bad_res.status_code == 422


def test_api_missing_dataset_returns_503(monkeypatch):
    monkeypatch.setenv("JOBS_DATA_PATH", "data/does_not_exist.json")
    res = client.get("/health")
    assert res.status_code == 503


def test_fuzzy_and_synonym_search_and_suggestions():
    jobs = load("data/jobs.json")

    expected_cases = [
        ("software", ["Senior Software Engineer", "Software Engineer Intern"]),
        ("soft", ["Software Engineer Intern", "Senior Software Engineer"]),
        ("softwere", ["Senior Software Engineer", "Software Engineer Intern"]),
        ("developer", ["Frontend Developer"]),
        ("developr", ["Frontend Developer"]),
        ("internship", ["Graphic Designer Intern", "Marketing Intern", "Software Engineer Intern"]),
        ("interns", ["Graphic Designer Intern", "Marketing Intern", "Software Engineer Intern"]),
        ("intership", ["Graphic Designer Intern", "Marketing Intern", "Software Engineer Intern"]),
        ("backend", ["Backend Engineer"]),
        ("front end", ["Frontend Developer"]),
        ("data anlyst", ["Data Analyst"]),
    ]

    for query, expected_titles in expected_cases:
        suggestions = suggest_titles(jobs, query)
        assert len(suggestions) == len(set(suggestions)), f"Duplicate suggestions for {query}"
        for expected_title in expected_titles:
            assert expected_title in suggestions, f"Missing {expected_title} for query={query}"
        results = search(jobs, role_contains=query, fresher_only=False)
        assert len(results) > 0, f"Expected results for query={query}"

    assert suggest_titles(jobs, "randomxyz123") == []
    assert search(jobs, role_contains="randomxyz123") == []
    assert suggest_titles(jobs, "@#$%^&*") == []
    assert search(jobs, role_contains="@#$%^&*") == []

    # Synonyms for Full Stack and React.js on matching role titles
    extra_jobs = [
        {
            "id": "E1",
            "title": "Full Stack Developer",
            "company": "Acme",
            "city": "Pune",
            "experience": "Fresher",
            "posted_on": "2026-11-30",
            "url": "https://x/e1",
        },
        {
            "id": "E2",
            "title": "React.js Engineer",
            "company": "Acme",
            "city": "Bengaluru",
            "experience": "0-1 years",
            "posted_on": "2026-11-29",
            "url": "https://x/e2",
        },
    ]
    assert suggest_titles(extra_jobs, "fullstack") == ["Full Stack Developer"]
    assert [j["id"] for j in search(extra_jobs, role_contains="fullstack")] == ["E1"]
    assert suggest_titles(extra_jobs, "reactjs") == ["React.Js Engineer"]
    assert [j["id"] for j in search(extra_jobs, role_contains="reactjs")] == ["E2"]


def test_fuzzy_search_combined_with_city_and_fresher_and_suggestions_api():
    res_pune_fuzzy = client.get("/jobs", params={"city": "Pune", "q": "data anlyst", "fresher_only": "true"})
    assert res_pune_fuzzy.status_code == 200
    body = res_pune_fuzzy.json()
    assert body["count"] == 1
    assert body["jobs"][0]["title"] == "Data Analyst"
    assert body["jobs"][0]["city"] == "Pune"

    res_fresher_intern = client.get("/jobs", params={"q": "intership", "fresher_only": "true"})
    assert res_fresher_intern.status_code == 200
    assert res_fresher_intern.json()["count"] > 0
    assert all(is_fresher(j) for j in res_fresher_intern.json()["jobs"])

    sug_res = client.get("/suggestions", params={"q": "softwere"})
    assert sug_res.status_code == 200
    sug_body = sug_res.json()
    assert sug_body["count"] >= 2
    assert "Software Engineer Intern" in sug_body["suggestions"]

    empty_sug = client.get("/suggestions", params={"q": "randomxyz123"})
    assert empty_sug.status_code == 200
    assert empty_sug.json()["suggestions"] == []


def test_production_cors_origin_and_env_parsing(monkeypatch):
    prod_origin = "https://nexora-job-feed.vercel.app"
    preflight = client.options(
        "/jobs",
        headers={
            "Origin": prod_origin,
            "Access-Control-Request-Method": "GET",
        },
    )
    assert preflight.status_code == 200
    assert preflight.headers.get("access-control-allow-origin") == prod_origin

    monkeypatch.setenv(
        "CORS_ORIGINS",
        " https://nexora-job-feed.vercel.app/ , *, http://localhost:5173 ",
    )
    assert _get_cors_origins() == [
        "https://nexora-job-feed.vercel.app",
        "http://localhost:5173",
    ]

