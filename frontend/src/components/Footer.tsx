export function Footer() {
  return (
    <footer className="bg-[#F7F8FA] py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 border-b border-[#E4E7EC] pb-8 sm:flex-row sm:items-center">
          <div>
            <a
              href="#"
              className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-[#101828]"
            >
              <span
                aria-hidden="true"
                className="flex h-6 w-6 items-center justify-center rounded-md bg-[#101828]"
              >
                <span className="h-2 w-2 rounded-xs bg-[#3867F5]" />
              </span>
              <span>NEXORA</span>
            </a>
            <p className="mt-2 text-xs text-[#667085]">
              This project uses fictional sample job data for demonstration
              purposes.
            </p>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap gap-6 text-sm">
            <a
              href="#jobs"
              className="font-medium text-[#475467] transition-colors hover:text-[#101828]"
            >
              Find Jobs
            </a>
            <a
              href="#how-it-works"
              className="font-medium text-[#475467] transition-colors hover:text-[#101828]"
            >
              About
            </a>
            <a
              href="https://github.com/ishu-anand-1/nexora-job-feed"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#475467] transition-colors hover:text-[#101828]"
            >
              GitHub
            </a>
          </nav>
        </div>

        <div className="mt-6 flex flex-col justify-between gap-2 text-xs text-[#667085] sm:flex-row">
          <p>© {new Date().getFullYear()} NEXORA — Beep Engineering Assessment.</p>
          <p>Built with FastAPI, React, TypeScript &amp; Framer Motion.</p>
        </div>
      </div>
    </footer>
  );
}
