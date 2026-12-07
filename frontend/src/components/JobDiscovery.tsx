import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionStyle,
  type MotionValue,
} from "framer-motion";
import {
  AlertCircle,
  ChevronDown,
  FilterX,
  MapPin,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { useIsMobile } from "../hooks/useIsMobile";
import { fetchJobs } from "../lib/api";
import type { Job } from "../types/job";
import { JellyJobCard } from "./JellyJobCard";
import { Pagination } from "./Pagination";
import { SearchAutocomplete } from "./SearchAutocomplete";

interface JobDiscoveryProps {
  cities: string[];
  titles: string[];
  searchInput: string;
  selectedCity: string;
  fresherOnly: boolean;
  searchFlushTrigger?: number;
  onSearchInputChange: (value: string) => void;
  onSelectSuggestion: (suggestion: string) => void;
  onSelectedCityChange: (value: string) => void;
  onFresherOnlyChange: (value: boolean) => void;
  onClearFilters: () => void;
  onRetryMetadata?: () => void;
}

export const PAGE_SIZE = 6;
const SEARCH_DEBOUNCE_MS = 350;
const MAX_SCROLL_VELOCITY = 1400;

interface JellyBucketResult {
  style: MotionStyle;
  reset: () => void;
}

function useJellyBucket(
  velocityMV: MotionValue<number>,
  bucket: 0 | 1 | 2,
  isMobile: boolean
): JellyBucketResult {
  const smoothVelocity = useSpring(velocityMV, {
    stiffness: 230 - bucket * 26,
    damping: 17 + bucket * 2,
    mass: 0.65 + bucket * 0.1,
  });

  const stretchMax = isMobile ? 1.028 : 1.055;
  const squeezeMin = isMobile ? 0.986 : 0.974;
  const skewMax = isMobile ? 0.9 : 1.8;
  const rotateMax = isMobile ? 0.3 : 0.55;
  const lagMax = isMobile ? 3.5 : 7;

  const scaleY = useTransform(
    smoothVelocity,
    [-MAX_SCROLL_VELOCITY, 0, MAX_SCROLL_VELOCITY],
    [stretchMax, 1, stretchMax]
  );
  const scaleX = useTransform(
    smoothVelocity,
    [-MAX_SCROLL_VELOCITY, 0, MAX_SCROLL_VELOCITY],
    [squeezeMin, 1, squeezeMin]
  );
  const skewY = useTransform(
    smoothVelocity,
    [-MAX_SCROLL_VELOCITY, 0, MAX_SCROLL_VELOCITY],
    [-skewMax, 0, skewMax]
  );
  const rotate = useTransform(
    smoothVelocity,
    [-MAX_SCROLL_VELOCITY, 0, MAX_SCROLL_VELOCITY],
    [-rotateMax, 0, rotateMax]
  );
  const y = useTransform(
    smoothVelocity,
    [-MAX_SCROLL_VELOCITY, 0, MAX_SCROLL_VELOCITY],
    [-lagMax, 0, lagMax]
  );

  const style = useMemo<MotionStyle>(
    () => ({
      scaleY,
      scaleX,
      skewY,
      rotate,
      y,
      transformPerspective: 900,
    }),
    [scaleY, scaleX, skewY, rotate, y]
  );

  const reset = useCallback(() => {
    smoothVelocity.jump(0);
  }, [smoothVelocity]);

  return useMemo(() => ({ style, reset }), [style, reset]);
}

export function JobDiscovery({
  cities,
  titles,
  searchInput,
  selectedCity,
  fresherOnly,
  searchFlushTrigger = 0,
  onSearchInputChange,
  onSelectSuggestion,
  onSelectedCityChange,
  onFresherOnlyChange,
  onClearFilters,
  onRetryMetadata,
}: JobDiscoveryProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const latestRequestIdRef = useRef(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [slowLoading, setSlowLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  const debouncedQuery = useDebouncedValue(
    searchInput,
    SEARCH_DEBOUNCE_MS,
    searchFlushTrigger
  );
  const isMobile = useIsMobile();
  const prefersReducedMotion = useReducedMotion();

  const velocityMV = useMotionValue(0);

  const bucket0 = useJellyBucket(velocityMV, 0, isMobile);
  const bucket1 = useJellyBucket(velocityMV, 1, isMobile);
  const bucket2 = useJellyBucket(velocityMV, 2, isMobile);

  const jellyStyles = useMemo(
    () => [bucket0.style, bucket1.style, bucket2.style],
    [bucket0.style, bucket1.style, bucket2.style]
  );

  const resetJellyTransforms = useCallback(() => {
    velocityMV.jump(0);
    bucket0.reset();
    bucket1.reset();
    bucket2.reset();
  }, [velocityMV, bucket0, bucket1, bucket2]);

  // Single passive scroll listener + rAF idle decay driving all job cards.
  useEffect(() => {
    if (prefersReducedMotion) {
      resetJellyTransforms();
      return;
    }

    let lastY = window.scrollY;
    let lastTime = performance.now();
    let rafId: number | null = null;
    let idleTimeoutId: number | null = null;

    const scheduleIdleReset = () => {
      if (idleTimeoutId !== null) {
        window.clearTimeout(idleTimeoutId);
      }
      idleTimeoutId = window.setTimeout(() => {
        velocityMV.set(0);
        idleTimeoutId = null;
      }, 90);
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        const now = performance.now();
        const currentY = window.scrollY;
        const dt = Math.max(8, now - lastTime);
        const rawVelocity = ((currentY - lastY) / dt) * 1000;
        const clamped = Math.max(
          -MAX_SCROLL_VELOCITY,
          Math.min(MAX_SCROLL_VELOCITY, rawVelocity)
        );
        lastY = currentY;
        lastTime = now;
        velocityMV.set(clamped);
        scheduleIdleReset();
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      if (idleTimeoutId !== null) {
        window.clearTimeout(idleTimeoutId);
      }
      resetJellyTransforms();
    };
  }, [prefersReducedMotion, velocityMV, resetJellyTransforms]);

  useEffect(() => {
    const requestId = ++latestRequestIdRef.current;
    const controller = new AbortController();
    setLoading(true);
    setSlowLoading(false);
    setError(null);
    setCurrentPage(1);
    resetJellyTransforms();

    const slowTimer = window.setTimeout(() => {
      if (requestId === latestRequestIdRef.current) {
        setSlowLoading(true);
      }
    }, 3000);

    fetchJobs(
      {
        city: selectedCity,
        q: debouncedQuery,
        fresherOnly,
      },
      controller.signal
    )
      .then((data) => {
        if (requestId !== latestRequestIdRef.current) {
          return;
        }
        setJobs(data.jobs);
        setCount(data.count);
        setLoading(false);
        setSlowLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (requestId !== latestRequestIdRef.current) {
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : "Unable to load opportunities from the backend API.";
        setError(message);
        setLoading(false);
        setSlowLoading(false);
      });

    return () => {
      window.clearTimeout(slowTimer);
      controller.abort();
    };
  }, [selectedCity, debouncedQuery, fresherOnly, retryToken, resetJellyTransforms]);

  const activeFilterCount =
    (searchInput.trim() !== "" ? 1 : 0) +
    (selectedCity !== "" ? 1 : 0) +
    (!fresherOnly ? 1 : 0);
  const hasActiveFilters = activeFilterCount > 0;

  const totalPages = Math.max(1, Math.ceil(jobs.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;

  const paginatedJobs = useMemo(
    () => jobs.slice(startIndex, startIndex + PAGE_SIZE),
    [jobs, startIndex]
  );

  const rangeStart = jobs.length === 0 ? 0 : startIndex + 1;
  const rangeEnd = Math.min(startIndex + PAGE_SIZE, jobs.length);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      const clampedPage = Math.min(Math.max(1, nextPage), totalPages);
      if (clampedPage === safePage) return;

      resetJellyTransforms();
      setCurrentPage(clampedPage);

      const target = sectionRef.current;
      if (target && typeof target.scrollIntoView === "function") {
        target.scrollIntoView({
          behavior: prefersReducedMotion ? "auto" : "smooth",
          block: "start",
        });
      }
    },
    [totalPages, safePage, resetJellyTransforms, prefersReducedMotion]
  );

  const handleRetry = useCallback(() => {
    onRetryMetadata?.();
    setRetryToken((prev) => prev + 1);
  }, [onRetryMetadata]);

  return (
    <section
      ref={sectionRef}
      id="jobs"
      className="scroll-mt-20 border-b border-[#E4E7EC] py-14 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#101828] sm:text-3xl">
              Explore opportunities
            </h2>
            <p className="mt-1.5 text-sm text-[#475467] sm:text-base">
              Filter live roles from the backend feed by title, city, and
              experience level.
            </p>
          </div>

          <div
            aria-live="polite"
            className="inline-flex items-center gap-2 self-start rounded-xl border border-[#E4E7EC] bg-white px-3.5 py-2 text-xs font-medium text-[#344054] shadow-[0_1px_2px_rgba(16,24,40,0.03)] sm:self-auto"
          >
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#3867F5]"
              aria-hidden="true"
            />
            <span>
              {loading
                ? "Loading opportunities..."
                : count === 0
                  ? "0 opportunities"
                  : `Showing ${rangeStart}–${rangeEnd} of ${count} ${
                      count === 1 ? "opportunity" : "opportunities"
                    }`}
            </span>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <aside className="lg:sticky lg:top-22 lg:col-span-4 xl:col-span-3">
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:p-5">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen((prev) => !prev)}
                  aria-expanded={mobileFiltersOpen}
                  aria-controls="filter-panel-body"
                  className="flex w-full items-center justify-between text-left lg:pointer-events-none"
                >
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#101828]">
                    <SlidersHorizontal
                      className="h-4 w-4 text-[#3867F5]"
                      aria-hidden="true"
                    />
                    <span>Filters</span>
                    {hasActiveFilters && (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#EEF2FF] px-1.5 text-[11px] font-semibold text-[#3867F5]">
                        {activeFilterCount}
                      </span>
                    )}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-[#667085] transition-transform lg:hidden ${
                      mobileFiltersOpen ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              <div
                id="filter-panel-body"
                className={`mt-4 flex-col gap-4 border-t border-[#EAECF0] pt-4 lg:flex ${
                  mobileFiltersOpen ? "flex" : "hidden"
                }`}
              >
                <div className="hidden lg:block">
                  <span className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Search by role
                  </span>
                  <SearchAutocomplete
                    id="job-search"
                    value={searchInput}
                    titles={titles}
                    placeholder="e.g. analyst, developer"
                    ariaLabel="Search by role"
                    clearAriaLabel="Clear search query"
                    inputClassName="h-11 w-full rounded-xl border border-[#D0D5DD] bg-white pr-9 pl-9 text-sm text-[#101828] placeholder:text-[#667085] transition-colors focus:border-[#3867F5] focus:outline-none [&::-webkit-search-cancel-button]:appearance-none"
                    onChange={onSearchInputChange}
                    onSelectSuggestion={onSelectSuggestion}
                  />
                </div>

                <div>
                  <label
                    htmlFor="city-filter"
                    className="mb-1.5 block text-xs font-medium text-[#344054]"
                  >
                    City
                  </label>
                  <div className="relative">
                    <MapPin
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#667085]"
                      aria-hidden="true"
                    />
                    <select
                      id="city-filter"
                      value={selectedCity}
                      onChange={(e) => onSelectedCityChange(e.target.value)}
                      className="h-11 w-full appearance-none rounded-xl border border-[#D0D5DD] bg-white pr-9 pl-9 text-sm text-[#101828] transition-colors focus:border-[#3867F5] focus:outline-none"
                    >
                      <option value="">All cities</option>
                      {cities.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#667085]"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-[#EAECF0] bg-[#F7F8FA] px-3.5 py-2.5">
                  <div>
                    <span
                      id="fresher-toggle-label"
                      className="block text-sm font-medium text-[#101828]"
                    >
                      Fresher only
                    </span>
                    <span className="block text-xs text-[#667085]">
                      0–1 year or internship
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-labelledby="fresher-toggle-label"
                    aria-checked={fresherOnly}
                    onClick={() => onFresherOnlyChange(!fresherOnly)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                      fresherOnly ? "bg-[#3867F5]" : "bg-[#D0D5DD]"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                        fresherOnly ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onClearFilters}
                  disabled={!hasActiveFilters}
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3.5 text-sm font-medium text-[#344054] transition-colors hover:bg-[#F7F8FA] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <FilterX className="h-4 w-4" aria-hidden="true" />
                  <span>Clear filters</span>
                </button>
              </div>
            </div>
          </aside>

          <div className="lg:col-span-8 xl:col-span-9">
            {loading ? (
              <div className="space-y-4">
                {slowLoading && (
                  <p className="rounded-xl border border-[#E4E7EC] bg-white px-4 py-2.5 text-xs text-[#475467]">
                    Waking up backend server on Render — initial request may take a few seconds…
                  </p>
                )}
                <div
                  aria-label="Loading opportunities"
                  className="grid grid-cols-1 gap-4 md:grid-cols-2"
                >
                {Array.from({ length: PAGE_SIZE }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-52 animate-pulse rounded-2xl border border-[#E4E7EC] bg-white p-5"
                  >
                    <div className="flex justify-between">
                      <div className="h-4 w-24 rounded bg-[#EAECF0]" />
                      <div className="h-4 w-20 rounded bg-[#EAECF0]" />
                    </div>
                    <div className="mt-4 h-6 w-3/4 rounded bg-[#EAECF0]" />
                    <div className="mt-6 flex gap-2">
                      <div className="h-7 w-20 rounded-lg bg-[#EAECF0]" />
                      <div className="h-7 w-24 rounded-lg bg-[#EAECF0]" />
                    </div>
                  </div>
                ))}
                </div>
              </div>
            ) : error ? (
              <div
                role="alert"
                className="flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-white px-6 py-14 text-center"
              >
                <AlertCircle
                  className="h-8 w-8 text-red-600"
                  aria-hidden="true"
                />
                <h3 className="mt-3 text-base font-semibold text-[#101828]">
                  Could not reach the job feed API
                </h3>
                <p className="mt-1 max-w-md text-sm text-[#475467]">{error}</p>
                <button
                  type="button"
                  onClick={handleRetry}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#3867F5] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#2952CC]"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              </div>
            ) : jobs.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E4E7EC] bg-white px-6 py-16 text-center">
                <Search className="h-7 w-7 text-[#667085]" aria-hidden="true" />
                <h3 className="mt-3 text-base font-semibold text-[#101828]">
                  No matching opportunities found
                </h3>
                <p className="mt-1 max-w-md text-sm text-[#475467]">
                  Try broadening your role keyword, selecting another city, or
                  turning off the fresher-only filter.
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={onClearFilters}
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#3867F5] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#2952CC]"
                  >
                    <FilterX className="h-4 w-4" aria-hidden="true" />
                    <span>Clear filters</span>
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {paginatedJobs.map((job, index) => (
                    <JellyJobCard
                      key={`${safePage}-${job.id}`}
                      job={job}
                      motionStyle={
                        prefersReducedMotion
                          ? undefined
                          : jellyStyles[index % 3]
                      }
                    />
                  ))}
                </div>

                <Pagination
                  currentPage={safePage}
                  totalPages={totalPages}
                  isMobile={isMobile}
                  onPageChange={handlePageChange}
                />
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
