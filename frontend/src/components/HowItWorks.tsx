const STEPS = [
  {
    number: "01",
    title: "Discover opportunities",
    description:
      "Browse normalized early-career roles loaded directly from the FastAPI job feed.",
  },
  {
    number: "02",
    title: "Filter your preferences",
    description:
      "Narrow down listings by role title, normalized city name, and fresher eligibility.",
  },
  {
    number: "03",
    title: "Apply to relevant jobs",
    description:
      "Open each posting's original URL directly to review details and apply externally.",
  },
];

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-20 border-b border-[#E4E7EC] bg-white py-14 sm:py-18"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-wider text-[#3867F5] uppercase">
            How it works
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#101828] sm:text-3xl">
            Discover → Filter → Apply.
          </h2>
          <p className="mt-2 text-sm text-[#475467]">
            This project uses fictional sample job data for demonstration
            purposes.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          {STEPS.map((step) => (
            <div
              key={step.number}
              className="rounded-2xl border border-[#E4E7EC] bg-[#F7F8FA] p-6"
            >
              <span className="inline-flex h-7 items-center rounded-lg border border-[#E4E7EC] bg-white px-2.5 font-mono text-xs font-semibold text-[#3867F5]">
                {step.number}
              </span>
              <h3 className="mt-4 text-base font-semibold text-[#101828]">
                {step.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475467]">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
