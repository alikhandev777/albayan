import { Armchair, FlaskConical, ListChecks } from "lucide-react";
import type { Messages } from "@albayan/i18n";
import { HeroArt } from "@/components/site/graphics";

const P = { pathLength: 1 } as const;

/** Top-down classroom plan: rows of paired desks, teacher station, door swing and room dimensions. */
function ClassroomPlan({ className }: { className?: string }) {
  const navy = "var(--color-navy)";
  const teal = "var(--color-teal)";
  const desks: Array<[number, number]> = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) desks.push([70 + c * 104, 150 + r * 58]);
  return (
    <svg viewBox="0 0 420 420" role="img" aria-label="Classroom layout plan with student desks and dimensions" className={className} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <g className="fade-in" style={{ ["--d" as string]: "0.3s" }}>
        <rect x="40" y="60" width="340" height="330" fill="var(--color-mint)" opacity="0.6" />
        <rect x="150" y="80" width="120" height="34" rx="3" fill="var(--color-mint-deep)" />
      </g>
      <g className="draw" stroke={navy} strokeWidth="2" style={{ ["--d" as string]: "0.25s" }}>
        {/* walls with door opening */}
        <path {...P} d="M40 60 H380 V390 H120" />
        <path {...P} d="M70 390 H40 V60" />
        {/* teacher station + board */}
        <rect {...P} x="150" y="80" width="120" height="34" rx="3" />
        <path {...P} d="M110 64 H310" strokeWidth="4" />
      </g>
      <g className="draw" stroke={navy} strokeWidth="1.6" style={{ ["--d" as string]: "0.7s" }}>
        {desks.map(([x, y]) => (
          <g key={`${x}-${y}`}>
            <rect {...P} x={x} y={y} width="76" height="26" rx="2" />
            <circle {...P} cx={x + 19} cy={y + 38} r="7" />
            <circle {...P} cx={x + 57} cy={y + 38} r="7" />
          </g>
        ))}
      </g>
      <g className="draw" stroke={teal} strokeWidth="1.6" style={{ ["--d" as string]: "1.15s" }}>
        {/* door swing */}
        <path {...P} d="M120 390 A50 50 0 0 0 70 340" strokeDasharray="3 4" />
        <path {...P} d="M70 390 V340" />
        {/* dimensions */}
        <path {...P} d="M40 408 H380 M40 402 V414 M380 402 V414" />
        <path {...P} d="M398 60 V390 M392 60 H404 M392 390 H404" />
      </g>
      <g className="fade-in" style={{ ["--d" as string]: "1.6s" }} fill="var(--color-muted)" fontFamily="var(--font-mono)" fontSize="11">
        <text x="210" y="420" textAnchor="middle">8400</text>
        <text x="412" y="228" transform="rotate(90 412 228)" textAnchor="middle">7200</text>
        <text x="48" y="52">C-12</text>
      </g>
    </svg>
  );
}

/**
 * Hero visual: one plotted drawing sheet carrying both business lines side by side (lab bench elevation and
 * classroom plan), a drawing title block, and an *illustrative* quote-list card labelled "Example".
 */
export function HeroSheet({ m }: { m: Messages }) {
  const k = m.marketing;
  return (
    <div className="relative mx-auto w-full max-w-2xl sm:pb-20">
      <div className="sheet rise rounded-sm p-3 sm:p-4" style={{ ["--d" as string]: "0.12s" }}>
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {[
            { Icon: FlaskConical, label: k.heroSheetLab, art: <HeroArt className="w-full" /> },
            { Icon: Armchair, label: k.heroSheetRoom, art: <ClassroomPlan className="w-full" /> },
          ].map(({ Icon, label, art }) => (
            <figure key={label} className="blueprint flex flex-col rounded-sm border border-line bg-mint-soft">
              <div className="flex-1 p-2 sm:p-3">{art}</div>
              <figcaption className="flex items-center gap-2 border-t border-line bg-white px-3 py-2 text-xs font-semibold text-navy sm:text-sm">
                <Icon className="size-4 text-teal" aria-hidden /> {label}
              </figcaption>
            </figure>
          ))}
        </div>
        {/* drawing title block */}
        <div aria-hidden className="mt-3 grid grid-cols-[1fr_auto_auto] divide-x divide-line border border-line font-mono text-[0.68rem] uppercase tracking-wider text-muted rtl:divide-x-reverse sm:mt-4">
          <span className="px-3 py-2 text-navy">{k.heroSheetTitle}</span>
          <span className="px-3 py-2">1:50</span>
          <span className="px-3 py-2 text-teal-dark" dir="ltr">RFQ</span>
        </div>
      </div>

      {/* illustrative quote list, explicitly marked as an example */}
      <div aria-hidden className="absolute -bottom-24 end-4 hidden w-60 rounded-lg border border-line bg-white p-4 shadow-pop sm:-end-6 sm:block sm:w-64">
        <div className="mb-3 flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-sm font-bold text-navy"><ListChecks className="size-4 text-teal" />{k.heroQuoteItems}</span>
          <span className="rounded-sm bg-mint px-1.5 py-0.5 text-[0.62rem] font-bold uppercase tracking-wider text-teal-dark">{k.heroQuoteExample}</span>
        </div>
        <ul className="space-y-2 text-sm">
          {[[k.heroQuoteLab, "10"], [k.heroQuoteGlass, "24"], [k.heroQuoteDesk, "32"]].map(([label, qty]) => (
            <li key={label} className="flex items-center justify-between gap-3 border-b border-dashed border-line pb-2 last:border-0 last:pb-0">
              <span className="truncate text-navy">{label}</span>
              <span className="font-mono font-semibold text-teal-dark" dir="ltr">×{qty}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
