/** Text wordmark used until the company supplies approved logo artwork. */
export function Wordmark({ inverse = false, compact = false }: { inverse?: boolean; compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span aria-hidden className={`grid size-9 rotate-45 place-items-center rounded-sm ${inverse ? "bg-white" : "bg-navy"}`}>
        <span className="size-3 -rotate-45 rounded-[2px] bg-teal" />
      </span>
      <span className="leading-tight">
        <span className={`block text-lg font-bold tracking-tight ${inverse ? "text-white" : "text-navy"}`}>Albayan</span>
        <span className={`${compact ? "hidden sm:block" : "block"} text-[0.68rem] font-semibold uppercase tracking-[0.14em] ${inverse ? "text-mint" : "text-teal"}`}>Diamond Trading Est.</span>
      </span>
    </span>
  );
}
