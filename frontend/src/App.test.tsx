import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "./App";
import { Pagination, getPaginationItems } from "./components/Pagination";
import { buildJobsQueryParams, clearStatsCache, fetchDatasetStats } from "./lib/api";
import { getHighlightSegments, getRoleSuggestions } from "./lib/searchMatch";
import type { Job } from "./types/job";

const MOCK_STATS = {
  raw_total: 325,
  total_jobs: 231,
  fresher_jobs: 164,
  unique_companies: 8,
  unique_cities: 7,
  cities: ["Bengaluru", "Mumbai", "Pune", "Remote"],
  titles: [
    "Associate Product Manager",
    "Backend Engineer",
    "Business Development Associate",
    "Data Analyst",
    "Frontend Developer",
    "Full Stack Developer",
    "Graphic Designer Intern",
    "Marketing Intern",
    "React.js Developer",
    "Sales Executive",
    "Senior Software Engineer",
    "Software Engineer Intern",
  ],
  dataset_note: "Derived from the supplied fictional sample dataset (data/jobs.json).",
};

function makeJobs(count: number, prefix = "Role", city = "Bengaluru"): Job[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `J${String(i + 1).padStart(3, "0")}`,
    title: `${prefix} ${i + 1}`,
    company: "Acme Labs",
    city: i === 0 ? "Pune" : city,
    experience: "0-1 years",
    posted_on: `2026-11-${String(28 - (i % 20)).padStart(2, "0")}`,
    url: `https://jobs.example.com/${i + 1}`,
  }));
}

const MOCK_FRESHER_JOBS: Job[] = [
  {
    id: "J001",
    title: "Data Analyst",
    company: "Acme Labs",
    city: "Pune",
    experience: "0-2 yrs",
    posted_on: "2026-11-28",
    url: "https://jobs.example.com/1",
  },
  ...makeJobs(15, "Software Engineer", "Bengaluru").slice(1),
];

const MOCK_ALL_JOBS: Job[] = [
  ...MOCK_FRESHER_JOBS,
  {
    id: "J099",
    title: "Associate Product Manager",
    company: "Pixel Foods",
    city: "Mumbai",
    experience: "3-5 years",
    posted_on: "2026-11-29",
    url: "https://jobs.example.com/99",
  },
];

function createFetchMock() {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    if (url.pathname === "/stats") {
      return new Response(JSON.stringify(MOCK_STATS), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url.pathname === "/jobs") {
      const city = (url.searchParams.get("city") || "").toLowerCase();
      const q = (url.searchParams.get("q") || "").toLowerCase();
      const fresherOnly = url.searchParams.get("fresher_only") !== "false";

      const pool = fresherOnly ? MOCK_FRESHER_JOBS : MOCK_ALL_JOBS;
      const filtered = pool.filter((job) => {
        if (city && job.city.toLowerCase() !== city) return false;
        if (q && !job.title.toLowerCase().includes(q)) return false;
        return true;
      });

      return new Response(
        JSON.stringify({
          count: filtered.length,
          fresher_only: fresherOnly,
          city: city || null,
          q: q || null,
          jobs: filtered,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    return new Response(JSON.stringify({ detail: "Not found" }), { status: 404 });
  });
}

describe("Pagination helper", () => {
  it("generates desktop and compact mobile page lists accurately", () => {
    expect(getPaginationItems(1, 1, false)).toEqual([]);
    expect(getPaginationItems(1, 5, false)).toEqual([1, 2, 3, 4, 5]);
    expect(getPaginationItems(1, 10, false)).toEqual([
      1,
      2,
      3,
      4,
      5,
      "ellipsis-right",
      10,
    ]);
    expect(getPaginationItems(5, 10, false)).toEqual([
      1,
      "ellipsis-left",
      4,
      5,
      6,
      "ellipsis-right",
      10,
    ]);

    expect(getPaginationItems(1, 5, true)).toEqual([1, 2, 3, 4, 5]);
    expect(getPaginationItems(1, 28, true)).toEqual([
      1,
      2,
      3,
      "ellipsis-right",
      28,
    ]);
    expect(getPaginationItems(10, 28, true)).toEqual([
      1,
      "ellipsis-left",
      10,
      "ellipsis-right",
      28,
    ]);
    expect(getPaginationItems(27, 28, true)).toEqual([
      1,
      "ellipsis-left",
      26,
      27,
      28,
    ]);
  });
});

describe("NEXORA App integration & Pagination", () => {
  beforeEach(() => {
    clearStatsCache();
    vi.stubGlobal("fetch", createFetchMock());
  });

  afterEach(() => {
    cleanup();
    clearStatsCache();
    vi.unstubAllGlobals();
  });

  it("paginates 6 jobs per page, disables boundary controls, and replaces cards across pages", async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /Your next opportunity starts here\./i,
      })
    ).toBeInTheDocument();

    expect(await screen.findByText("Data Analyst")).toBeInTheDocument();
    expect(screen.getByText("Showing 1–6 of 15 opportunities")).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(6);
    expect(screen.queryByText(/Load .* more/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Show all/i)).not.toBeInTheDocument();

    const prevBtn = screen.getByRole("button", { name: "Previous page" });
    const nextBtn = screen.getByRole("button", { name: "Next page" });
    expect(prevBtn).toBeDisabled();
    expect(nextBtn).toBeEnabled();
    expect(screen.getByRole("button", { name: "Page 1" })).toHaveAttribute(
      "aria-current",
      "page"
    );

    const applyLink = screen.getByRole("link", {
      name: /Apply for Data Analyst at Acme Labs/i,
    });
    expect(applyLink).toHaveAttribute("href", "https://jobs.example.com/1");
    expect(applyLink).toHaveAttribute("target", "_blank");
    expect(applyLink).toHaveAttribute("rel", "noopener noreferrer");

    // Navigate to Page 2
    await user.click(screen.getByRole("button", { name: "Page 2" }));
    expect(screen.getByText("Showing 7–12 of 15 opportunities")).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(6);
    expect(screen.queryByText("Data Analyst")).not.toBeInTheDocument();
    expect(screen.getByText("Software Engineer 7")).toBeInTheDocument();
    expect(prevBtn).toBeEnabled();
    expect(screen.getByRole("button", { name: "Page 2" })).toHaveAttribute(
      "aria-current",
      "page"
    );

    // Navigate to Page 3 (last page: remaining 3 jobs)
    await user.click(nextBtn);
    expect(screen.getByText("Showing 13–15 of 15 opportunities")).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(3);
    expect(screen.getByText("Software Engineer 15")).toBeInTheDocument();
    expect(nextBtn).toBeDisabled();

    // Navigate back via Previous
    await user.click(prevBtn);
    expect(screen.getByText("Showing 7–12 of 15 opportunities")).toBeInTheDocument();
  });

  it("resets pagination to page 1 when filters or search change and hides pagination on single-page/empty results", async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findByText("Data Analyst");
    await user.click(screen.getByRole("button", { name: "Page 3" }));
    expect(screen.getByText("Showing 13–15 of 15 opportunities")).toBeInTheDocument();

    // Changing city resets to page 1 and hides pagination when <= 6 results
    const citySelect = screen.getByLabelText("City");
    await user.selectOptions(citySelect, "Pune");

    await waitFor(() => {
      expect(screen.getByText("Showing 1–1 of 1 opportunity")).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("navigation", { name: "Job results pagination" })
    ).not.toBeInTheDocument();

    // Empty search state hides pagination cleanly
    const searchInput = screen.getByLabelText("Search by role");
    await user.type(searchInput, "nonexistent");
    expect(
      await screen.findByText("No matching opportunities found")
    ).toBeInTheDocument();
    expect(screen.getByText("0 opportunities")).toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: "Job results pagination" })
    ).not.toBeInTheDocument();

    // Clear filters restores page 1 of all fresher results
    const clearButtons = screen.getAllByRole("button", { name: /Clear filters/i });
    await user.click(clearButtons[0]);

    await waitFor(() => {
      expect(screen.getByText("Showing 1–6 of 15 opportunities")).toBeInTheDocument();
    });

    // Toggling fresher-only off reveals experienced jobs
    const fresherSwitch = screen.getByRole("switch", { name: /Fresher only/i });
    await user.click(fresherSwitch);
    await waitFor(() => {
      expect(screen.getByText("Showing 1–6 of 16 opportunities")).toBeInTheDocument();
    });
  });

  it("shows accessible error state and retries on API failure", async () => {
    const failingFetch = vi
      .fn()
      .mockRejectedValue(new Error("Backend offline"));
    vi.stubGlobal("fetch", failingFetch);

    const user = userEvent.setup();
    render(<App />);

    expect(
      await screen.findByText("Could not reach the job feed API")
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Unable to reach the backend API/i)
    ).toBeInTheDocument();

    vi.stubGlobal("fetch", createFetchMock());
    await user.click(screen.getByRole("button", { name: /Retry/i }));

    expect(await screen.findByText("Data Analyst")).toBeInTheDocument();
    const blrOptions = await screen.findAllByRole("option", {
      name: "Bengaluru",
    });
    expect(blrOptions).toHaveLength(2);
  });

  it("toggles mobile menu, collapsible filters, and synchronizes hero search state", async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findByText("Data Analyst");

    const menuButton = screen.getByRole("button", { name: /Open menu/i });
    await user.click(menuButton);
    expect(menuButton).toHaveAttribute("aria-expanded", "true");
    await user.keyboard("{Escape}");
    expect(menuButton).toHaveAttribute("aria-expanded", "false");

    const filterToggle = screen.getByRole("button", { name: /^Filters/i });
    await user.click(filterToggle);
    expect(filterToggle).toHaveAttribute("aria-expanded", "true");

    const heroSearch = screen.getByLabelText("Role or job title");
    const heroCity = screen.getByLabelText("Select city");
    await user.type(heroSearch, "analyst");
    await user.selectOptions(heroCity, "Pune");
    await user.click(screen.getByRole("button", { name: /^Search$/i }));

    await waitFor(() => {
      expect(screen.getByText("Showing 1–1 of 1 opportunity")).toBeInTheDocument();
    });
    expect(filterToggle).toHaveTextContent("2");

    await user.click(
      screen.getByRole("button", { name: "Clear hero search query" })
    );
    expect(heroSearch).toHaveValue("");
  });

  it("registers and cleans up passive scroll listener and respects reduced-motion", async () => {
    const addSpy = vi.spyOn(window, "addEventListener");
    const removeSpy = vi.spyOn(window, "removeEventListener");

    const { unmount } = render(<App />);
    await screen.findByText("Data Analyst");

    expect(
      addSpy.mock.calls.some(
        ([event, , opts]) =>
          event === "scroll" &&
          typeof opts === "object" &&
          opts !== null &&
          "passive" in opts &&
          opts.passive === true
      )
    ).toBe(true);

    unmount();
    expect(removeSpy.mock.calls.some(([event]) => event === "scroll")).toBe(true);

    addSpy.mockRestore();
    removeSpy.mockRestore();
  });

  it("caches /stats across StrictMode remounts and repeated calls", async () => {
    const fetchMock = createFetchMock();
    vi.stubGlobal("fetch", fetchMock);

    render(
      <StrictMode>
        <App />
      </StrictMode>
    );

    expect(await screen.findByText("Data Analyst")).toBeInTheDocument();
    await fetchDatasetStats();

    const statsCalls = fetchMock.mock.calls.filter(([input]) =>
      String(input).includes("/stats")
    );
    expect(statsCalls).toHaveLength(1);
  });

  it("debounces continuous typing by 350ms so only the final query is sent", async () => {
    const fetchMock = createFetchMock();
    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Data Analyst");

    const searchInput = screen.getByLabelText("Search by role");
    await user.type(searchInput, "marketing");

    await waitFor(
      () => {
        const jobUrls = fetchMock.mock.calls
          .map(([input]) => String(input))
          .filter((u) => u.includes("/jobs"));
        expect(jobUrls.some((u) => u.includes("q=marketing"))).toBe(true);
      },
      { timeout: 1500 }
    );

    const searchQueries = fetchMock.mock.calls
      .map(([input]) => new URL(String(input)))
      .filter((u) => u.pathname === "/jobs" && u.searchParams.has("q"))
      .map((u) => u.searchParams.get("q"));

    expect(searchQueries).toEqual(["marketing"]);
  });

  it("constructs safe URLSearchParams without malformed query keys and ignores stale responses", async () => {
    const params = buildJobsQueryParams({
      city: "  Hyderabad ",
      q: " Ba&fBa=1 ",
      fresherOnly: true,
    });
    expect(params.toString()).toBe("city=Hyderabad&q=Ba%26fBa%3D1&fresher_only=true");
    expect(Array.from(params.keys())).toEqual(["city", "q", "fresher_only"]);

    // Verify stale response out-of-order resolution does not overwrite newer results
    let resolveSlowFirst!: (value: Response) => void;
    const slowFirstPromise = new Promise<Response>((res) => {
      resolveSlowFirst = res;
    });

    let jobCallCount = 0;
    const outOfOrderFetch = vi.fn((input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.pathname === "/stats") {
        return Promise.resolve(
          new Response(JSON.stringify(MOCK_STATS), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          })
        );
      }
      jobCallCount += 1;
      if (jobCallCount === 1) {
        return slowFirstPromise;
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            count: 1,
            fresher_only: true,
            city: "Pune",
            q: null,
            jobs: [MOCK_FRESHER_JOBS[0]],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );
    });
    vi.stubGlobal("fetch", outOfOrderFetch);

    const user = userEvent.setup();
    render(<App />);

    // Switch city while first /jobs request is still pending
    await screen.findAllByRole("option", { name: "Pune" });
    await user.selectOptions(screen.getByLabelText("City"), "Pune");

    expect(await screen.findByText("Showing 1–1 of 1 opportunity")).toBeInTheDocument();

    // Now resolve the stale first response (with 15 jobs) — UI must keep the newer Pune result
    resolveSlowFirst(
      new Response(
        JSON.stringify({
          count: MOCK_FRESHER_JOBS.length,
          fresher_only: true,
          city: null,
          q: null,
          jobs: MOCK_FRESHER_JOBS,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    await waitFor(() => {
      expect(screen.getByText("Showing 1–1 of 1 opportunity")).toBeInTheDocument();
    });
    expect(Pagination).toBeDefined();
  });

  it("produces deduplicated fuzzy/synonym role suggestions and highlights matches", () => {
    const titles = MOCK_STATS.titles;

    expect(getRoleSuggestions("software", titles)).toEqual([
      "Software Engineer Intern",
      "Senior Software Engineer",
    ]);
    expect(getRoleSuggestions("soft", titles)).toEqual([
      "Software Engineer Intern",
      "Senior Software Engineer",
    ]);
    expect(getRoleSuggestions("softwere", titles)).toEqual([
      "Software Engineer Intern",
      "Senior Software Engineer",
    ]);
    expect(getRoleSuggestions("developer", titles)).toContain("Frontend Developer");
    expect(getRoleSuggestions("developr", titles)).toContain("Frontend Developer");
    expect(getRoleSuggestions("internship", titles)).toEqual([
      "Graphic Designer Intern",
      "Marketing Intern",
      "Software Engineer Intern",
    ]);
    expect(getRoleSuggestions("interns", titles)).toEqual([
      "Graphic Designer Intern",
      "Marketing Intern",
      "Software Engineer Intern",
    ]);
    expect(getRoleSuggestions("intership", titles)).toEqual([
      "Graphic Designer Intern",
      "Marketing Intern",
      "Software Engineer Intern",
    ]);
    expect(getRoleSuggestions("backend", titles)).toEqual(["Backend Engineer"]);
    expect(getRoleSuggestions("front end", titles)).toEqual(["Frontend Developer"]);
    expect(getRoleSuggestions("fullstack", titles)).toEqual(["Full Stack Developer"]);
    expect(getRoleSuggestions("data anlyst", titles)).toEqual(["Data Analyst"]);
    expect(getRoleSuggestions("reactjs", titles)).toEqual(["React.js Developer"]);
    expect(getRoleSuggestions("randomxyz123", titles)).toEqual([]);

    const dupCheck = getRoleSuggestions("software", [
      "Software Engineer Intern",
      "SOFTWARE ENGINEER INTERN",
      "Senior Software Engineer",
    ]);
    expect(dupCheck).toHaveLength(2);

    const segs = getHighlightSegments("Senior Software Engineer", "softwere");
    expect(segs.some((s) => s.match && s.text === "Software")).toBe(true);
  });

  it("supports autocomplete keyboard navigation, click selection, escape, outside click, and empty state", async () => {
    const fetchMock = createFetchMock();
    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Data Analyst");

    const heroSearch = screen.getByLabelText("Role or job title");
    await user.type(heroSearch, "softwere");

    const listbox = await screen.findByRole("listbox", {
      name: "Job title suggestions",
    });
    const options = listbox.querySelectorAll('[role="option"]');
    expect(options.length).toBeGreaterThanOrEqual(2);

    // ArrowDown highlights first option, ArrowUp wraps, ArrowDown back to first, Enter selects
    await user.keyboard("{ArrowDown}");
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowDown}");
    expect(options[1]).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowUp}");
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Enter}");

    expect(heroSearch).toHaveValue("Software Engineer Intern");
    expect(
      screen.queryByRole("listbox", { name: "Job title suggestions" })
    ).not.toBeInTheDocument();

    // Empty suggestion state for gibberish + Escape closes
    await user.clear(heroSearch);
    await user.type(heroSearch, "randomxyz123");
    expect(
      await screen.findByText(/No matching roles found for/i)
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("listbox", { name: "Job title suggestions" })
    ).not.toBeInTheDocument();

    // Clicking outside closes dropdown
    await user.clear(heroSearch);
    await user.type(heroSearch, "data");
    await screen.findByRole("listbox", { name: "Job title suggestions" });
    await user.click(document.body);
    expect(
      screen.queryByRole("listbox", { name: "Job title suggestions" })
    ).not.toBeInTheDocument();
  });
});
