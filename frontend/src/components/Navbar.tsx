import { useEffect, useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";

const NAV_LINKS = [
  { label: "Find Jobs", href: "#jobs", external: false },
  { label: "About", href: "#how-it-works", external: false },
  { label: "GitHub", href: "https://github.com/ishu-anand-1/nexora-job-feed", external: true },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <header className="sticky top-0 z-50 border-b border-[#E4E7EC] bg-white/95">
      <nav
        aria-label="Primary navigation"
        className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8"
      >
        <a
          href="#"
          className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-[#101828]"
        >
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#101828]"
          >
            <span className="h-2.5 w-2.5 rounded-sm bg-[#3867F5]" />
          </span>
          <span>NEXORA</span>
        </a>

        <div className="hidden items-center gap-8 md:flex">
          <ul className="flex items-center gap-7">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                <a
                  href={link.href}
                  target={link.external ? "_blank" : undefined}
                  rel={link.external ? "noopener noreferrer" : undefined}
                  className="inline-flex items-center gap-1 text-sm font-medium text-[#475467] transition-colors hover:text-[#101828]"
                >
                  <span>{link.label}</span>
                  {link.external && (
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#667085]" aria-hidden="true" />
                  )}
                </a>
              </li>
            ))}
          </ul>

          <a
            href="#jobs"
            className="inline-flex h-9 items-center justify-center rounded-xl bg-[#3867F5] px-4 text-sm font-medium text-white shadow-[0_1px_2px_rgba(16,24,40,0.08)] transition-colors hover:bg-[#2952CC]"
          >
            Explore Jobs
          </a>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-menu"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#E4E7EC] bg-white text-[#101828] transition-colors hover:bg-[#F7F8FA] md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </nav>

      {mobileOpen && (
        <div
          id="mobile-menu"
          className="border-t border-[#E4E7EC] bg-white px-4 py-4 md:hidden"
        >
          <ul className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                <a
                  href={link.href}
                  target={link.external ? "_blank" : undefined}
                  rel={link.external ? "noopener noreferrer" : undefined}
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-[#101828] transition-colors hover:bg-[#F7F8FA]"
                >
                  <span>{link.label}</span>
                  {link.external && (
                    <ArrowUpRight className="h-4 w-4 text-[#667085]" aria-hidden="true" />
                  )}
                </a>
              </li>
            ))}
          </ul>
          <a
            href="#jobs"
            onClick={() => setMobileOpen(false)}
            className="mt-3 flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#3867F5] px-4 text-sm font-medium text-white transition-colors hover:bg-[#2952CC]"
          >
            Explore Jobs
          </a>
        </div>
      )}
    </header>
  );
}
