const PHRASE_REPLACEMENTS: ReadonlyArray<readonly [string, string]> = [
  ["front end", "frontend"],
  ["back end", "backend"],
  ["full stack", "fullstack"],
  ["react js", "reactjs"],
];

const TOKEN_SYNONYMS: Record<string, string> = {
  intern: "intern",
  interns: "intern",
  internship: "intern",
  internships: "intern",
  developer: "developer",
  developers: "developer",
  dev: "developer",
  devs: "developer",
  engineer: "engineer",
  engineers: "engineer",
  engineering: "engineer",
  eng: "engineer",
  analyst: "analyst",
  analysts: "analyst",
  analysis: "analyst",
  analytics: "analyst",
  frontend: "frontend",
  backend: "backend",
  fullstack: "fullstack",
  javascript: "javascript",
  js: "javascript",
  reactjs: "react",
  react: "react",
  software: "software",
  sw: "software",
  senior: "senior",
  sr: "senior",
  associate: "associate",
  assoc: "associate",
  manager: "manager",
  mgr: "manager",
  designer: "design",
  design: "design",
  marketing: "marketing",
  business: "business",
};

const KNOWN_VOCAB = Array.from(
  new Set([...Object.keys(TOKEN_SYNONYMS), ...Object.values(TOKEN_SYNONYMS)])
).sort();

export function normalizeRoleText(value: string): string {
  let text = String(value ?? "")
    .toLowerCase()
    .replace(/[-_./,]+/g, " ")
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  for (const [src, dst] of PHRASE_REPLACEMENTS) {
    text = text.replace(new RegExp(`\\b${src}\\b`, "g"), dst);
  }
  return text;
}

function canonicalToken(token: string): string {
  return TOKEN_SYNONYMS[token] ?? token;
}

function damerauLevenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (la === 0) return lb;
  if (lb === 0) return la;

  const dp: number[][] = Array.from({ length: la + 1 }, () =>
    Array<number>(lb + 1).fill(0)
  );
  for (let i = 0; i <= la; i += 1) dp[i][0] = i;
  for (let j = 0; j <= lb; j += 1) dp[0][j] = j;

  for (let i = 1; i <= la; i += 1) {
    for (let j = 1; j <= lb; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        val = Math.min(val, dp[i - 2][j - 2] + cost);
      }
      dp[i][j] = val;
    }
  }
  return dp[la][lb];
}

function similarityRatio(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - damerauLevenshtein(a, b) / maxLen;
}

function isFuzzyTokenMatch(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length < 5 || b.length < 5) return false;
  const maxEdits = Math.min(a.length, b.length) <= 7 ? 1 : 2;
  if (Math.abs(a.length - b.length) > maxEdits) return false;
  const dist = damerauLevenshtein(a, b);
  return dist <= maxEdits && similarityRatio(a, b) >= 0.72;
}

function resolveQueryToken(token: string): string {
  const canon = canonicalToken(token);
  if (canon !== token || token.length < 5) return canon;

  let bestVocab: string | null = null;
  let bestDist = 99;
  for (const vocabWord of KNOWN_VOCAB) {
    if (vocabWord.length < 5) continue;
    const maxEdits = Math.min(token.length, vocabWord.length) <= 7 ? 1 : 2;
    if (Math.abs(token.length - vocabWord.length) > maxEdits) continue;
    const dist = damerauLevenshtein(token, vocabWord);
    if (dist <= maxEdits && dist < bestDist && similarityRatio(token, vocabWord) >= 0.72) {
      bestDist = dist;
      bestVocab = vocabWord;
    }
  }
  return bestVocab ? canonicalToken(bestVocab) : canon;
}

function tokenMatchScore(titleToken: string, queryToken: string): number {
  const titleCanon = canonicalToken(titleToken);
  const queryCanon = resolveQueryToken(queryToken);

  if (titleToken === queryToken) return 70;
  if (titleCanon === queryCanon) return 65;
  if (
    queryToken.length >= 2 &&
    (titleToken.startsWith(queryToken) || titleCanon.startsWith(queryCanon))
  ) {
    return 60;
  }
  if (
    queryToken.length >= 3 &&
    (titleToken.includes(queryToken) || titleCanon.includes(queryCanon))
  ) {
    return 52;
  }
  if (
    isFuzzyTokenMatch(queryToken, titleToken) ||
    isFuzzyTokenMatch(queryCanon, titleCanon)
  ) {
    return 45;
  }
  return 0;
}

export function scoreTitleMatch(title: string, rawQuery: string): number {
  const normQuery = normalizeRoleText(rawQuery);
  if (!normQuery) return 0;

  const normTitle = normalizeRoleText(title);
  if (!normTitle) return 0;

  const rawLowerTitle = title.trim().toLowerCase();
  const rawLowerQuery = rawQuery.trim().toLowerCase();

  if (rawLowerTitle === rawLowerQuery || normTitle === normQuery) return 100;
  if (normTitle.startsWith(normQuery)) return 90;
  if (normTitle.includes(normQuery) || rawLowerTitle.includes(rawLowerQuery)) {
    return 80;
  }

  const compactTitle = normTitle.replace(/\s+/g, "");
  const compactQuery = normQuery.replace(/\s+/g, "");
  if (compactQuery.length >= 3 && compactTitle.includes(compactQuery)) {
    return 75;
  }

  const titleTokens = normTitle.split(" ");
  const queryTokens = normQuery.split(" ");
  let totalScore = 0;

  for (const qt of queryTokens) {
    let best = 0;
    for (let idx = 0; idx < titleTokens.length; idx += 1) {
      const tt = titleTokens[idx];
      const base = tokenMatchScore(tt, qt);
      if (base > 0) {
        best = Math.max(best, base + (idx === 0 ? 3 : 0));
      }
    }
    if (best === 0) return 0;
    totalScore += best;
  }

  return Math.floor(totalScore / queryTokens.length);
}

export function getRoleSuggestions(
  query: string,
  titles: string[],
  limit = 6
): string[] {
  if (!query.trim() || titles.length === 0) return [];
  const safeLimit = Math.max(1, Math.min(limit, 7));

  const seen = new Map<string, { score: number; title: string }>();
  for (const rawTitle of titles) {
    const cleanTitle = rawTitle.trim().replace(/\s+/g, " ");
    if (!cleanTitle) continue;
    const score = scoreTitleMatch(cleanTitle, query);
    if (score <= 0) continue;

    const key = cleanTitle.toLowerCase();
    const existing = seen.get(key);
    if (!existing || score > existing.score) {
      seen.set(key, { score, title: cleanTitle });
    }
  }

  return Array.from(seen.values())
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, safeLimit)
    .map((entry) => entry.title);
}

export interface HighlightSegment {
  text: string;
  match: boolean;
}

export function getHighlightSegments(
  title: string,
  rawQuery: string
): HighlightSegment[] {
  const cleanQuery = rawQuery.trim();
  if (!cleanQuery) return [{ text: title, match: false }];

  // 1. Direct case-insensitive substring match highlights exact characters.
  const lowerTitle = title.toLowerCase();
  const lowerQuery = cleanQuery.toLowerCase();
  const directIdx = lowerTitle.indexOf(lowerQuery);
  if (directIdx !== -1) {
    const out: HighlightSegment[] = [];
    if (directIdx > 0) {
      out.push({ text: title.slice(0, directIdx), match: false });
    }
    out.push({
      text: title.slice(directIdx, directIdx + cleanQuery.length),
      match: true,
    });
    if (directIdx + cleanQuery.length < title.length) {
      out.push({
        text: title.slice(directIdx + cleanQuery.length),
        match: false,
      });
    }
    return out;
  }

  // 2. Otherwise highlight words in the suggestion that match via prefix, synonym, or fuzzy match.
  const normQuery = normalizeRoleText(cleanQuery);
  const queryTokens = normQuery ? normQuery.split(" ") : [];
  if (queryTokens.length === 0) return [{ text: title, match: false }];

  const parts = title.split(/(\s+)/);
  return parts
    .filter((part) => part.length > 0)
    .map((part) => {
      if (/^\s+$/.test(part)) {
        return { text: part, match: false };
      }
      const normPart = normalizeRoleText(part);
      const matched = queryTokens.some(
        (qt) => normPart.length > 0 && tokenMatchScore(normPart, qt) > 0
      );
      return { text: part, match: matched };
    });
}
