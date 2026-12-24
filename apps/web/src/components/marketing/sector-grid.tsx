import { Building2, CupSoda, FlaskRound, GraduationCap, HeartPulse, Leaf, Milk, type LucideIcon } from "lucide-react";
import type { Messages } from "@albayan/i18n";

/** Customer sectors exactly as named in the approved company profile ("about.company"). */
export function sectorList(m: Messages): Array<{ Icon: LucideIcon; label: string }> {
  const k = m.marketing;
  return [
    { Icon: FlaskRound, label: k.sectorPharma },
    { Icon: CupSoda, label: k.sectorFood },
    { Icon: Milk, label: k.sectorDairy },
    { Icon: GraduationCap, label: k.sectorUniversity },
    { Icon: Building2, label: k.sectorResearch },
    { Icon: HeartPulse, label: k.sectorHospital },
    { Icon: Leaf, label: k.sectorEnvironment },
  ];
}

export function SectorGrid({ m }: { m: Messages }) {
  return (
    <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-3 lg:grid-cols-4">
      {sectorList(m).map(({ Icon, label }, i, all) => (
        <li key={label} className={`group flex ${i === all.length - 1 && all.length % 2 === 1 ? "max-lg:col-span-full" : ""} min-h-32 flex-col justify-between gap-6 bg-white p-5 transition-colors hover:text-teal`}>
          <Icon className="size-7 text-teal transition-transform group-hover:-translate-y-0.5" strokeWidth={1.5} aria-hidden />
          <span className="font-semibold leading-snug text-navy">{label}</span>
        </li>
      ))}
      {/* filler keeps the 4-column grid visually closed with 7 sectors */}
      <li aria-hidden className="blueprint hidden bg-white lg:block" />
    </ul>
  );
}
