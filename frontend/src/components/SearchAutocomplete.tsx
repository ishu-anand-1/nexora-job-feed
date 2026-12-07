import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Search, X } from "lucide-react";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { getHighlightSegments, getRoleSuggestions } from "../lib/searchMatch";

interface SearchAutocompleteProps {
  id: string;
  value: string;
  titles: string[];
  placeholder: string;
  ariaLabel: string;
  clearAriaLabel: string;
  inputClassName: string;
  maxSuggestions?: number;
  onChange: (value: string) => void;
  onSelectSuggestion: (suggestion: string) => void;
}

const SUGGESTION_DEBOUNCE_MS = 120;

export function SearchAutocomplete({
  id,
  value,
  titles,
  placeholder,
  ariaLabel,
  clearAriaLabel,
  inputClassName,
  maxSuggestions = 6,
  onChange,
  onSelectSuggestion,
}: SearchAutocompleteProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const listboxId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const debouncedQuery = useDebouncedValue(value, SUGGESTION_DEBOUNCE_MS);

  const suggestions = useMemo(
    () => getRoleSuggestions(debouncedQuery, titles, maxSuggestions),
    [debouncedQuery, titles, maxSuggestions]
  );

  const hasQuery = value.trim().length > 0;
  const showEmptyState =
    isOpen && debouncedQuery.trim().length >= 2 && suggestions.length === 0;
  const showDropdown = isOpen && hasQuery && (suggestions.length > 0 || showEmptyState);

  useEffect(() => {
    setActiveIndex(-1);
  }, [suggestions]);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  const selectSuggestion = useCallback(
    (suggestion: string) => {
      setIsOpen(false);
      setActiveIndex(-1);
      onSelectSuggestion(suggestion);
    },
    [onSelectSuggestion]
  );

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!isOpen && hasQuery) {
        setIsOpen(true);
      }
      if (suggestions.length > 0) {
        setActiveIndex((prev) => (prev + 1) % suggestions.length);
      }
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (suggestions.length > 0) {
        setActiveIndex((prev) =>
          prev <= 0 ? suggestions.length - 1 : prev - 1
        );
      }
      return;
    }

    if (e.key === "Enter") {
      if (showDropdown && activeIndex >= 0 && suggestions[activeIndex]) {
        e.preventDefault();
        selectSuggestion(suggestions[activeIndex]);
      } else {
        setIsOpen(false);
      }
      return;
    }

    if (e.key === "Escape") {
      if (showDropdown) {
        e.preventDefault();
      }
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  const activeDescendantId =
    showDropdown && activeIndex >= 0 && suggestions[activeIndex]
      ? `${listboxId}-option-${activeIndex}`
      : undefined;

  return (
    <div ref={containerRef} className="relative w-full">
      <label htmlFor={id} className="sr-only">
        {ariaLabel}
      </label>
      <Search
        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#667085]"
        aria-hidden="true"
      />
      <input
        id={id}
        type="search"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showDropdown}
        aria-controls={listboxId}
        aria-activedescendant={activeDescendantId}
        autoComplete="off"
        value={value}
        onChange={(e) => {
          const next = e.target.value;
          onChange(next);
          setIsOpen(next.trim().length > 0);
        }}
        onFocus={() => {
          if (value.trim().length > 0) {
            setIsOpen(true);
          }
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={inputClassName}
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            onChange("");
            setIsOpen(false);
            setActiveIndex(-1);
          }}
          aria-label={clearAriaLabel}
          className="absolute top-1/2 right-2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#667085] transition-colors hover:bg-[#F7F8FA] hover:text-[#101828]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}

      {showDropdown && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Job title suggestions"
          className="absolute top-full right-0 left-0 z-40 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-[#E4E7EC] bg-white p-1.5 text-left shadow-[0_12px_32px_rgba(16,24,40,0.10)]"
        >
          {suggestions.length > 0 ? (
            suggestions.map((suggestion, index) => {
              const isSelected = index === activeIndex;
              const segments = getHighlightSegments(
                suggestion,
                debouncedQuery
              );
              return (
                <button
                  key={suggestion}
                  id={`${listboxId}-option-${index}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => selectSuggestion(suggestion)}
                  className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors ${isSelected
                      ? "bg-[#EEF2FF] text-[#101828]"
                      : "text-[#344054] hover:bg-[#F7F8FA]"
                    }`}
                >
                  <Search
                    className={`h-3.5 w-3.5 shrink-0 ${isSelected ? "text-[#3867F5]" : "text-[#98A2B3]"
                      }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    {segments.map((seg, segIdx) =>
                      seg.match ? (
                        <mark
                          key={segIdx}
                          className="rounded bg-[#EEF2FF] px-0.5 font-semibold text-[#3867F5]"
                        >
                          {seg.text}
                        </mark>
                      ) : (
                        <span key={segIdx}>{seg.text}</span>
                      )
                    )}
                  </span>
                </button>
              );
            })
          ) : (
            <div className="px-3 py-3 text-sm text-[#475467]">
              <p className="font-medium text-[#101828]">
                No matching roles found for &ldquo;{value.trim()}&rdquo;
              </p>
              <p className="mt-0.5 text-xs text-[#667085]">
                Try keywords like software, developer, analyst, or intern.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

