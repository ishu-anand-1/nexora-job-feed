import type { DatasetStats, JobFilters, JobsResponse } from "../types/job";

const envBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();

export const API_BASE_URL = envBaseUrl
  ? envBaseUrl.replace(/\/+$/, "")
  : import.meta.env.DEV
    ? "http://127.0.0.1:8000"
    : "";

const REQUEST_TIMEOUT_MS = 35000;

let cachedStats: DatasetStats | null = null;
let inFlightStatsPromise: Promise<DatasetStats> | null = null;

export function clearStatsCache(): void {
  cachedStats = null;
  inFlightStatsPromise = null;
}

function buildUrl(path: string, params?: URLSearchParams): string {
  if (!API_BASE_URL) {
    throw new Error(
      "API base URL is not configured. Set VITE_API_BASE_URL in your environment."
    );
  }
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const query = params && params.toString() ? `?${params.toString()}` : "";
  return `${API_BASE_URL}${normalizedPath}${query}`;
}

export function buildJobsQueryParams(filters: JobFilters): URLSearchParams {
  const params = new URLSearchParams();
  const city = String(filters.city ?? "").trim();
  const q = String(filters.q ?? "").trim();

  if (city) {
    params.set("city", city);
  }
  if (q) {
    params.set("q", q);
  }
  params.set("fresher_only", String(Boolean(filters.fresherOnly)));
  return params;
}

async function parseJsonResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const errorBody = (await response.json()) as { detail?: string };
      if (errorBody?.detail) {
        message = errorBody.detail;
      }
    } catch {
      // Keep default status message when body is not JSON
    }
    throw new Error(message);
  }
  return (await response.json()) as T;
}

async function fetchWithTimeout(
  url: string,
  externalSignal?: AbortSignal
): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  const timeoutId = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  try {
    return await fetch(url, { signal: controller.signal });
  } catch (err: unknown) {
    if (timedOut) {
      throw new Error(
        "The backend server took too long to respond (it may be waking up from sleep). Please click Retry."
      );
    }
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    throw new Error(
      "Unable to reach the backend API. If the server is waking up or CORS is updating, wait a moment and click Retry."
    );
  } finally {
    window.clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

export async function fetchJobs(
  filters: JobFilters,
  signal?: AbortSignal
): Promise<JobsResponse> {
  const params = buildJobsQueryParams(filters);
  const response = await fetchWithTimeout(buildUrl("/jobs", params), signal);
  return parseJsonResponse<JobsResponse>(response);
}

export async function fetchDatasetStats(): Promise<DatasetStats> {
  if (cachedStats !== null) {
    return cachedStats;
  }
  if (inFlightStatsPromise !== null) {
    return inFlightStatsPromise;
  }

  inFlightStatsPromise = fetchWithTimeout(buildUrl("/stats"))
    .then((response) => parseJsonResponse<DatasetStats>(response))
    .then((data) => {
      cachedStats = data;
      return data;
    })
    .finally(() => {
      inFlightStatsPromise = null;
    });

  return inFlightStatsPromise;
}
