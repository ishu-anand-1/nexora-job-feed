"""Tiny job feed for freshers. Read data/jobs.json, clean it, and filter it."""
from difflib import SequenceMatcher
import json
import re

CITY_ALIASES = {
    "bangalore": "Bengaluru",
    "gurgaon": "Gurugram",
    "delhi": "New Delhi",
    "navi mumbai": "Mumbai",
}

PHRASE_REPLACEMENTS = (
    ("front end", "frontend"),
    ("back end", "backend"),
    ("full stack", "fullstack"),
    ("react js", "reactjs"),
)

TOKEN_SYNONYMS = {
    "intern": "intern",
    "interns": "intern",
    "internship": "intern",
    "internships": "intern",
    "developer": "developer",
    "developers": "developer",
    "dev": "developer",
    "devs": "developer",
    "engineer": "engineer",
    "engineers": "engineer",
    "engineering": "engineer",
    "eng": "engineer",
    "analyst": "analyst",
    "analysts": "analyst",
    "analysis": "analyst",
    "analytics": "analyst",
    "frontend": "frontend",
    "backend": "backend",
    "fullstack": "fullstack",
    "javascript": "javascript",
    "js": "javascript",
    "reactjs": "react",
    "react": "react",
    "software": "software",
    "sw": "software",
    "senior": "senior",
    "sr": "senior",
    "associate": "associate",
    "assoc": "associate",
    "manager": "manager",
    "mgr": "manager",
    "designer": "design",
    "design": "design",
    "marketing": "marketing",
    "business": "business",
}

KNOWN_VOCAB = tuple(sorted(set(TOKEN_SYNONYMS.keys()) | set(TOKEN_SYNONYMS.values())))


def _norm_text(value):
    return " ".join(str(value or "").strip().lower().split())


def _normalize_role_text(value):
    text = str(value or "").lower()
    text = re.sub(r"[-_./,]+", " ", text)
    text = re.sub(r"[^a-z0-9\s]+", " ", text)
    text = " ".join(text.split())
    for src, dst in PHRASE_REPLACEMENTS:
        text = re.sub(rf"\b{re.escape(src)}\b", dst, text)
    return text


def _canonical_token(token):
    return TOKEN_SYNONYMS.get(token, token)


def _damerau_levenshtein(a, b):
    if a == b:
        return 0
    la, lb = len(a), len(b)
    if la == 0:
        return lb
    if lb == 0:
        return la
    dp = [[0] * (lb + 1) for _ in range(la + 1)]
    for i in range(la + 1):
        dp[i][0] = i
    for j in range(lb + 1):
        dp[0][j] = j
    for i in range(1, la + 1):
        for j in range(1, lb + 1):
            cost = 0 if a[i - 1] == b[j - 1] else 1
            dp[i][j] = min(
                dp[i - 1][j] + 1,
                dp[i][j - 1] + 1,
                dp[i - 1][j - 1] + cost,
            )
            if i > 1 and j > 1 and a[i - 1] == b[j - 2] and a[i - 2] == b[j - 1]:
                dp[i][j] = min(dp[i][j], dp[i - 2][j - 2] + cost)
    return dp[la][lb]


def _is_fuzzy_token_match(a, b):
    if a == b:
        return True
    # Short words (<= 4 chars) only match exact/prefix/synonyms to avoid false positives.
    if len(a) < 5 or len(b) < 5:
        return False
    max_edits = 1 if min(len(a), len(b)) <= 7 else 2
    if abs(len(a) - len(b)) > max_edits:
        return False
    dist = _damerau_levenshtein(a, b)
    if dist > max_edits:
        return False
    return SequenceMatcher(None, a, b).ratio() >= 0.72


def _resolve_query_token(token):
    canon = _canonical_token(token)
    if canon != token or len(token) < 5:
        return canon
    best_vocab = None
    best_dist = 99
    for vocab_word in KNOWN_VOCAB:
        if len(vocab_word) < 5:
            continue
        max_edits = 1 if min(len(token), len(vocab_word)) <= 7 else 2
        if abs(len(token) - len(vocab_word)) > max_edits:
            continue
        dist = _damerau_levenshtein(token, vocab_word)
        if dist <= max_edits and dist < best_dist and SequenceMatcher(None, token, vocab_word).ratio() >= 0.72:
            best_dist = dist
            best_vocab = vocab_word
    return _canonical_token(best_vocab) if best_vocab else canon


def _score_title_match(title, raw_query):
    """Return relevance score (0 = no match, higher = stronger match)."""
    if not raw_query or not str(raw_query).strip():
        return 1
    norm_query = _normalize_role_text(raw_query)
    if not norm_query:
        return 0

    norm_title = _normalize_role_text(title)
    if not norm_title:
        return 0

    raw_lower_title = _norm_text(title)
    raw_lower_query = _norm_text(raw_query)

    if raw_lower_title == raw_lower_query or norm_title == norm_query:
        return 100
    if norm_title.startswith(norm_query):
        return 90
    if norm_query in norm_title or raw_lower_query in raw_lower_title:
        return 80

    compact_title = norm_title.replace(" ", "")
    compact_query = norm_query.replace(" ", "")
    if len(compact_query) >= 3 and compact_query in compact_title:
        return 75

    title_tokens = norm_title.split()
    title_canons = [_canonical_token(t) for t in title_tokens]
    query_tokens = norm_query.split()

    total_score = 0
    for qt in query_tokens:
        q_canon = _resolve_query_token(qt)
        token_best = 0
        for idx, (tt, tc) in enumerate(zip(title_tokens, title_canons)):
            pos_bonus = 3 if idx == 0 else 0
            if tt == qt:
                token_best = max(token_best, 70 + pos_bonus)
            elif tc == q_canon:
                token_best = max(token_best, 65 + pos_bonus)
            elif len(qt) >= 2 and (tt.startswith(qt) or tc.startswith(q_canon)):
                token_best = max(token_best, 60 + pos_bonus)
            elif len(qt) >= 3 and (qt in tt or q_canon in tc):
                token_best = max(token_best, 52 + pos_bonus)
            elif _is_fuzzy_token_match(qt, tt) or _is_fuzzy_token_match(q_canon, tc):
                token_best = max(token_best, 45 + pos_bonus)
        if token_best == 0:
            return 0
        total_score += token_best

    return total_score // len(query_tokens)


def matches_role_query(title, query):
    return _score_title_match(title, query) > 0


def suggest_titles(jobs, query, city=None, fresher_only=False, limit=7):
    """Return deduplicated, relevance-ranked job title suggestions from jobs."""
    if not jobs or not query or not str(query).strip():
        return []

    target_city = normalize_city(city).lower() if city and str(city).strip() else None
    safe_limit = max(1, min(int(limit), 10))

    title_best = {}
    for job in dedupe(jobs):
        if fresher_only and not is_fresher(job):
            continue
        if target_city and normalize_city(job.get("city")).lower() != target_city:
            continue
        raw_title = str(job.get("title") or "").strip()
        if not raw_title:
            continue
        score = _score_title_match(raw_title, query)
        if score <= 0:
            continue
        display_title = " ".join(raw_title.split()).title()
        key = display_title.lower()
        existing = title_best.get(key)
        if existing is None or score > existing[0]:
            title_best[key] = (score, display_title)

    ranked = sorted(title_best.values(), key=lambda item: (-item[0], item[1]))
    return [item[1] for item in ranked[:safe_limit]]


def load(path="data/jobs.json"):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def normalize_city(city):
    if not city:
        return ""
    cleaned = " ".join(str(city).strip().split())
    if not cleaned:
        return ""
    return CITY_ALIASES.get(cleaned.lower(), cleaned.title())


def min_years(experience):
    """Smallest number of years a post accepts. 'Fresher'/'Internship' = 0."""
    if not experience:
        return None
    e = str(experience).lower()
    if "fresher" in e or "intern" in e:
        return 0
    nums = re.findall(r"\d+", e)
    return min(int(n) for n in nums) if nums else None


def is_fresher(job):
    """A post is for freshers if it accepts 0 or 1 years."""
    if not isinstance(job, dict):
        return False
    y = min_years(job.get("experience"))
    return y is not None and y <= 1


def dedupe(jobs):
    """Remove the same post listed twice (same company + title + city)."""
    if not jobs:
        return []
    seen, out = set(), []
    for j in jobs:
        if not isinstance(j, dict):
            continue
        k = (
            _norm_text(j.get("company")),
            _norm_text(j.get("title")),
            normalize_city(j.get("city")).lower(),
        )
        if k not in seen:
            seen.add(k)
            out.append(j)
    return out


def fresher_feed(jobs):
    return [dict(j, city=normalize_city(j.get("city"))) for j in dedupe(jobs) if is_fresher(j)]


def search(jobs, city=None, role_contains=None, fresher_only=True):
    """Filter, normalize, dedupe, and sort jobs newest-first."""
    if not jobs:
        return []

    target_city = normalize_city(city).lower() if city and str(city).strip() else None
    has_role_query = bool(role_contains and str(role_contains).strip())

    results = []
    for job in dedupe(jobs):
        if fresher_only and not is_fresher(job):
            continue
        normalized_city = normalize_city(job.get("city"))
        if target_city and normalized_city.lower() != target_city:
            continue
        if has_role_query and not matches_role_query(job.get("title"), role_contains):
            continue
        results.append(dict(job, city=normalized_city))

    return sorted(results, key=lambda j: str(j.get("posted_on") or ""), reverse=True)
