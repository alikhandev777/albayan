import { Armchair, Atom, Beaker, DoorOpen, Droplets, Filter, Flame, FlaskConical, Gauge, Microscope, Pipette, Refrigerator, Ruler, Scale, ShieldCheck, TestTubes, Thermometer, type LucideIcon } from "lucide-react";

const P = { pathLength: 1 } as const;

/**
 * Technical-drawing illustration of a laboratory bench with glassware and dimension lines. It is drawn as a plan
 * would be (outlines, hatching, measurements) which matches the "send us your drawing and dimensions" service.
 */
export function HeroArt({ className }: { className?: string }) {
  const navy = "var(--color-navy)";
  const teal = "var(--color-teal)";
  return (
    <svg viewBox="0 0 520 420" role="img" aria-label="Laboratory bench drawing with glassware and measurements" className={className} fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* paper tint behind the wall units and bench */}
      <g className="fade-in" style={{ ["--d" as string]: "0.2s" }}>
        <rect x="318" y="52" width="176" height="104" rx="4" fill="var(--color-mint)" />
        <rect x="40" y="304" width="452" height="68" fill="var(--color-mint)" opacity="0.7" />
        <path d="M120 262 H100 L88 282 H132 Z" fill="var(--color-mint-deep)" stroke="none" />
        <path d="M70 268 H146 L152 284 H64 Z" fill={teal} opacity="0.2" stroke="none" />
      </g>

      <g className="draw" stroke={navy} strokeWidth="2" style={{ ["--d" as string]: "0.15s" }}>
        {/* floor */}
        <path {...P} d="M20 372 H500" />
        {/* wall units */}
        <rect {...P} x="318" y="52" width="176" height="104" rx="4" />
        <path {...P} d="M406 52 V156" />
        <path {...P} d="M318 156 H494" />
        {/* worktop and base units */}
        <rect {...P} x="36" y="292" width="460" height="12" rx="2" />
        <rect {...P} x="44" y="304" width="124" height="68" />
        <rect {...P} x="168" y="304" width="124" height="68" />
        <rect {...P} x="292" y="304" width="196" height="68" />
        <path {...P} d="M168 328 H292 M168 350 H292" />
        <path {...P} d="M390 304 V372" />
      </g>

      <g className="draw" stroke={navy} strokeWidth="2" style={{ ["--d" as string]: "0.7s" }}>
        {/* conical flask */}
        <path {...P} d="M98 156 H122 V212 L156 280 Q161 292 148 292 H72 Q59 292 64 280 L98 212 Z" />
        <path {...P} d="M94 156 H126" />
        {/* beaker */}
        <path {...P} d="M186 220 V284 Q186 292 194 292 H238 Q246 292 246 284 V220" />
        <path {...P} d="M182 220 H250" />
        <path {...P} d="M186 238 H198 M186 254 H198 M186 270 H198" />
        {/* test tubes in a rack */}
        <path {...P} d="M284 224 V278 Q284 286 290 286 Q296 286 296 278 V224" />
        <path {...P} d="M302 224 V278 Q302 286 308 286 Q314 286 314 278 V224" />
        <path {...P} d="M320 224 V278 Q320 286 326 286 Q332 286 332 278 V224" />
        <path {...P} d="M278 224 H338 M278 246 H338" />
      </g>

      <g className="draw" stroke={teal} strokeWidth="2" style={{ ["--d" as string]: "1.1s" }}>
        {/* handles, liquid level, dimension lines */}
        <path {...P} d="M72 262 H148" />
        <path {...P} d="M186 262 H246" />
        <path {...P} d="M372 80 V128 M440 80 V128" />
        <path {...P} d="M40 396 H492" />
        <path {...P} d="M40 388 V404 M492 388 V404" />
        <path {...P} d="M510 52 V372" strokeDasharray="3 5" />
        <path {...P} d="M506 52 H514 M506 372 H514" />
      </g>

      <g className="fade-in" style={{ ["--d" as string]: "1.6s" }} fill="var(--color-muted)" fontFamily="var(--font-mono)" fontSize="11">
        <text x="266" y="414" textAnchor="middle">2400</text>
        <text x="500" y="216" transform="rotate(90 500 216)" textAnchor="middle">900</text>
        <text x="460" y="42">W-01</text>
      </g>
    </svg>
  );
}

/** Subtle section divider: a drawn measurement line with end ticks. */
export function Ruled({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 240 12" className={className} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <path d="M2 6 H238 M2 1 V11 M238 1 V11" />
      <path d="M62 6 V10 M122 6 V10 M182 6 V10" opacity="0.6" />
    </svg>
  );
}

const GLYPHS: Array<[RegExp, LucideIcon]> = [
  [/glassware|bottle|beaker/, Beaker],
  [/liquid|pipette|sample/, Pipette],
  [/chromatograph|filtration|filter/, Filter],
  [/water|food|testing/, Droplets],
  [/analytic|weigh|balance/, Scale],
  [/heating|cooling|cleaning|furnace|oven/, Flame],
  [/micro|life-sci|centrifuge|tube/, Microscope],
  [/industrial|measurement|gauge/, Ruler],
  [/safety|furniture/, ShieldCheck],
  [/cryo|storage/, Refrigerator],
  [/cell|pcr|bio/, TestTubes],
  [/thermo|temperature/, Thermometer],
];

export function glyphFor(slug: string | undefined | null): LucideIcon {
  const s = (slug ?? "").toLowerCase();
  return GLYPHS.find(([re]) => re.test(s))?.[1] ?? FlaskConical;
}

export const FURNITURE_GLYPH: Record<string, LucideIcon> = {
  LABORATORY: Atom,
  EDUCATION: Gauge,
  OFFICE: Armchair,
  KITCHEN: Armchair,
  HOME: Armchair,
  INTERIOR_DOORS: DoorOpen,
  PARTITIONS: DoorOpen,
};

/** Neutral branded stand-in for a missing approved image: category glyph on drafting paper. */
export function GlyphTile({ slug, kind, className }: { slug?: string | null; kind?: string; className?: string }) {
  const Icon = kind ? (FURNITURE_GLYPH[kind] ?? Armchair) : glyphFor(slug);
  return (
    <div aria-hidden className={`blueprint grid aspect-[4/3] place-items-center bg-mint text-teal ${className ?? ""}`}>
      <span className="grid size-16 place-items-center rounded-full border-2 border-teal/40 bg-white/80">
        <Icon className="size-8" strokeWidth={1.6} />
      </span>
    </div>
  );
}
