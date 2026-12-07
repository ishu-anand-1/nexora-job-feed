import type { FormEvent } from "react";
import { ChevronDown, MapPin } from "lucide-react";
import { SearchAutocomplete } from "./SearchAutocomplete";

interface HeroProps {
  query: string;
  city: string;
  cities: string[];
  titles: string[];
  onQueryChange: (value: string) => void;
  onCityChange: (value: string) => void;
  onSearchSubmit: () => void;
  onSelectSuggestion: (suggestion: string) => void;
}

export function Hero({
  query,
  city,
  cities,
  titles,
  onQueryChange,
  onCityChange,
  onSearchSubmit,
  onSelectSuggestion,
}: HeroProps) {
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSearchSubmit();
  };

  return (
    <section className="border-b border-[#E4E7EC] bg-white py-14 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-[#E4E7EC] bg-[#F7F8FA] px-3.5 py-1 text-xs font-medium text-[#475467]">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#3867F5]"
              aria-hidden="true"
            />
            <span>Explore opportunities for freshers</span>
          </p>

          <h1 className="mt-5 text-4xl leading-[1.1] font-bold tracking-tight text-[#101828] sm:text-5xl lg:text-[3.5rem]">
            Your next opportunity starts here.
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#475467] sm:text-lg">
            Discover opportunities built for fresh graduates and early-career
            developers.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          aria-label="Quick job search"
          className="mx-auto mt-9 max-w-3xl rounded-2xl border border-[#E4E7EC] bg-[#F7F8FA] p-2 shadow-[0_2px_8px_rgba(16,24,40,0.04)]"
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <SearchAutocomplete
                id="hero-role-search"
                value={query}
                titles={titles}
                placeholder="Search role (e.g. software, analyst, intern)"
                ariaLabel="Role or job title"
                clearAriaLabel="Clear hero search query"
                inputClassName="h-12 w-full rounded-xl border border-[#E4E7EC] bg-white pr-10 pl-10 text-sm text-[#101828] placeholder:text-[#667085] transition-colors focus:border-[#3867F5] focus:outline-none [&::-webkit-search-cancel-button]:appearance-none"
                onChange={onQueryChange}
                onSelectSuggestion={onSelectSuggestion}
              />
            </div>

            <div className="relative sm:col-span-4">
              <label htmlFor="hero-city-select" className="sr-only">
                Select city
              </label>
              <MapPin
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#667085]"
                aria-hidden="true"
              />
              <select
                id="hero-city-select"
                value={city}
                onChange={(e) => onCityChange(e.target.value)}
                className="h-12 w-full appearance-none rounded-xl border border-[#E4E7EC] bg-white pr-9 pl-10 text-sm text-[#101828] transition-colors focus:border-[#3867F5] focus:outline-none"
              >
                <option value="">All cities</option>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#667085]"
                aria-hidden="true"
              />
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-[#3867F5] px-5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-colors hover:bg-[#2952CC]"
              >
                Search
              </button>
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}
