import { Container } from "@albayan/ui";

/**
 * Figures band. Every figure must come from live data or approved copy (year established, counts from the API).
 * Zero values are dropped rather than shown.
 */
export function StatBand({ stats }: { stats: Array<{ value: string | number; label: string }> }) {
  const shown = stats.filter((s) => s.value !== 0 && s.value !== "0" && s.value !== "");
  if (shown.length === 0) return null;
  return (
    <section className="blueprint-dark relative overflow-hidden bg-navy-deep text-white">
      <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-teal-line to-transparent" />
      <Container>
        <dl className="grid grid-cols-2 divide-white/10 md:grid-cols-[repeat(var(--n),minmax(0,1fr))] md:divide-x rtl:md:divide-x-reverse" style={{ ["--n" as string]: shown.length }}>
          {shown.map((s, i) => (
            <div key={s.label} className={`flex flex-col gap-1 px-2 py-8 md:px-6 md:py-10 ${i % 2 === 1 ? "border-s border-white/10 md:border-s-0" : ""}`}>
              <dt className="order-2 text-sm font-medium text-white/70">{s.label}</dt>
              <dd className="order-1 text-4xl font-bold tabular-nums tracking-tight text-white sm:text-5xl" dir="ltr">
                {s.value}
                <span aria-hidden className="ms-1 inline-block size-2 -translate-y-4 rotate-45 bg-teal-line align-middle" />
              </dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}
