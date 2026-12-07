import { ChevronLeft, ChevronRight } from "lucide-react";

export type PageItem = number | "ellipsis-left" | "ellipsis-right";

export function getPaginationItems(
  currentPage: number,
  totalPages: number,
  compact: boolean
): PageItem[] {
  if (totalPages <= 1) return [];

  if (compact) {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    if (currentPage <= 3) {
      return [1, 2, 3, "ellipsis-right", totalPages];
    }
    if (currentPage >= totalPages - 2) {
      return [1, "ellipsis-left", totalPages - 2, totalPages - 1, totalPages];
    }
    return [1, "ellipsis-left", currentPage, "ellipsis-right", totalPages];
  }

  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, "ellipsis-right", totalPages];
  }
  if (currentPage >= totalPages - 3) {
    return [
      1,
      "ellipsis-left",
      totalPages - 4,
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ];
  }
  return [
    1,
    "ellipsis-left",
    currentPage - 1,
    currentPage,
    currentPage + 1,
    "ellipsis-right",
    totalPages,
  ];
}

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  isMobile: boolean;
  onPageChange: (page: number) => void;
}

export function Pagination({
  currentPage,
  totalPages,
  isMobile,
  onPageChange,
}: PaginationProps) {
  if (totalPages <= 1) {
    return null;
  }

  const items = getPaginationItems(currentPage, totalPages, isMobile);
  const isFirst = currentPage <= 1;
  const isLast = currentPage >= totalPages;

  return (
    <nav
      aria-label="Job results pagination"
      className="mt-8 flex items-center justify-center"
    >
      <ul className="flex items-center justify-center gap-1 sm:gap-1.5">
        <li>
          <button
            type="button"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={isFirst}
            aria-label="Previous page"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-2.5 text-sm font-medium text-[#344054] transition-colors hover:bg-[#F7F8FA] disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-[42px] sm:px-3.5"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Previous</span>
          </button>
        </li>

        {items.map((item) =>
          typeof item === "number" ? (
            <li key={item}>
              <button
                type="button"
                onClick={() => onPageChange(item)}
                aria-label={`Page ${item}`}
                aria-current={item === currentPage ? "page" : undefined}
                className={`inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border px-2.5 text-sm font-medium transition-colors sm:min-h-[42px] sm:min-w-[42px] sm:px-3 ${
                  item === currentPage
                    ? "border-[#3867F5] bg-[#3867F5] text-white shadow-[0_1px_2px_rgba(16,24,40,0.08)]"
                    : "border-[#E4E7EC] bg-white text-[#344054] hover:border-[#D0D5DD] hover:bg-[#F7F8FA]"
                }`}
              >
                {item}
              </button>
            </li>
          ) : (
            <li
              key={item}
              aria-hidden="true"
              className="inline-flex min-h-[40px] min-w-[20px] items-center justify-center text-sm font-medium text-[#667085] select-none sm:min-h-[42px] sm:min-w-[28px]"
            >
              …
            </li>
          )
        )}

        <li>
          <button
            type="button"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={isLast}
            aria-label="Next page"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-2.5 text-sm font-medium text-[#344054] transition-colors hover:bg-[#F7F8FA] disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-[42px] sm:px-3.5"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </li>
      </ul>
    </nav>
  );
}

