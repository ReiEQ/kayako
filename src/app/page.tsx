export default function Home() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <div className="bg-[#0F766E] px-4 py-2 text-center text-xs font-medium text-white">
        Fictional Demo Data Only • Clinician-Assist Tool (Does not alter medical advice)
      </div>

      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-5 py-12">
        <header className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-[#0F766E]">
            Phase 1A Complete • Shared Contracts Locked
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-[#0F766E] sm:text-4xl">
            KayaKo
          </h1>
          <p className="text-base text-slate-600">
            Turning &ldquo;I understand the plan&rdquo; into &ldquo;I can actually follow it.&rdquo;
          </p>
        </header>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Foundation Ready for Phase 1B
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-700">
            Next.js (App Router), TypeScript, and Tailwind CSS are configured alongside the
            locked shared contracts for E-Konsulta Medical Clinic&apos;s Christmas Hackathon &apos;26
            prototype:
          </p>
          <ul className="mt-4 space-y-2 text-sm text-slate-700">
            <li className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#15803D]" aria-hidden="true" />
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium">
                src/types/kayako.ts
              </code>
              <span>Canonical data contracts</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#15803D]" aria-hidden="true" />
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium">
                src/lib/storage.ts
              </code>
              <span>SSR-safe localStorage helpers</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#15803D]" aria-hidden="true" />
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium">
                src/i18n/index.ts
              </code>
              <span>Bilingual dictionary interface</span>
            </li>
          </ul>
        </section>

        <footer className="text-xs text-slate-500">
          Built by Raye &amp; Marco (UPLB BSCS) • 100% fictional demo data • Strictly clinician-assist
        </footer>
      </main>
    </div>
  );
}
