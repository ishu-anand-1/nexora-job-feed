import { useCallback, useEffect, useState } from "react";
import { Footer } from "./components/Footer";
import { Hero } from "./components/Hero";
import { HowItWorks } from "./components/HowItWorks";
import { JobDiscovery } from "./components/JobDiscovery";
import { Navbar } from "./components/Navbar";
import { fetchDatasetStats } from "./lib/api";

export function App() {
  const [cities, setCities] = useState<string[]>([]);
  const [titles, setTitles] = useState<string[]>([]);
  const [statsRetryToken, setStatsRetryToken] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [selectedCity, setSelectedCity] = useState("");
  const [fresherOnly, setFresherOnly] = useState(true);
  const [searchFlushTrigger, setSearchFlushTrigger] = useState(0);

  useEffect(() => {
    let active = true;
    fetchDatasetStats()
      .then((data) => {
        if (active) {
          setCities(data.cities);
          setTitles(data.titles ?? []);
        }
      })
      .catch(() => {
        // JobDiscovery renders an explicit error banner when the API is unreachable
      });
    return () => {
      active = false;
    };
  }, [statsRetryToken]);

  const handleRetryStats = useCallback(() => {
    if (cities.length === 0 || titles.length === 0) {
      setStatsRetryToken((prev) => prev + 1);
    }
  }, [cities.length, titles.length]);

  const handleClearFilters = useCallback(() => {
    setSearchInput("");
    setSelectedCity("");
    setFresherOnly(true);
  }, []);

  const scrollToJobsSection = useCallback(() => {
    const el = document.getElementById("jobs");
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth" });
    }
  }, []);

  const handleHeroSearchSubmit = useCallback(() => {
    setSearchFlushTrigger((prev) => prev + 1);
    scrollToJobsSection();
  }, [scrollToJobsSection]);

  const handleHeroSuggestionSelect = useCallback(
    (suggestion: string) => {
      setSearchInput(suggestion);
      setSearchFlushTrigger((prev) => prev + 1);
      scrollToJobsSection();
    },
    [scrollToJobsSection]
  );

  const handleSidebarSuggestionSelect = useCallback((suggestion: string) => {
    setSearchInput(suggestion);
    setSearchFlushTrigger((prev) => prev + 1);
  }, []);

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#101828]">
      <Navbar />
      <main>
        <Hero
          query={searchInput}
          city={selectedCity}
          cities={cities}
          titles={titles}
          onQueryChange={setSearchInput}
          onCityChange={setSelectedCity}
          onSearchSubmit={handleHeroSearchSubmit}
          onSelectSuggestion={handleHeroSuggestionSelect}
        />
        <JobDiscovery
          cities={cities}
          titles={titles}
          searchInput={searchInput}
          selectedCity={selectedCity}
          fresherOnly={fresherOnly}
          searchFlushTrigger={searchFlushTrigger}
          onSearchInputChange={setSearchInput}
          onSelectSuggestion={handleSidebarSuggestionSelect}
          onSelectedCityChange={setSelectedCity}
          onFresherOnlyChange={setFresherOnly}
          onClearFilters={handleClearFilters}
          onRetryMetadata={handleRetryStats}
        />
        <HowItWorks />
      </main>
      <Footer />
    </div>
  );
}

export default App;
