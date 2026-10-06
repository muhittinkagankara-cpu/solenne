/**
 * Instant feedback while a cockpit page loads its Vapi data: the top nav stays
 * put and this skeleton fills the content area. It also lets <Link> prefetch
 * the route shell, so menu clicks switch immediately.
 */
export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-[1500px] animate-pulse space-y-3 p-3 sm:p-4" aria-busy="true" aria-live="polite">
      <div className="h-6 w-56 rounded-md bg-muted" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[68px] rounded-lg border border-border bg-card/30" />
        ))}
      </div>
      <div className="space-y-px overflow-hidden rounded-lg border border-border bg-card/30">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-center gap-3 px-3 py-3">
            <div className="h-8 w-8 shrink-0 rounded-full bg-muted" />
            <div className="h-3 flex-1 rounded bg-muted" />
            <div className="h-3 w-16 rounded bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
