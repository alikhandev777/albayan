import { Armchair, FlaskConical } from "lucide-react";
import type { Messages } from "@albayan/i18n";

/**
 * Hero visual with real photography: a large lab photo, a smaller furniture photo overlapping its lower corner,
 * and a solid teal block behind for depth. Plain photos, solid colours, no frames or gradients.
 */
export function HeroPhotos({ m, lab, room }: { m: Messages; lab: string; room: string }) {
  const chip = "absolute inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-navy shadow-card";
  return (
    <div aria-hidden className="relative mx-auto aspect-[6/5] w-full max-w-2xl lg:max-w-[min(40rem,calc((100dvh-11rem)*1.2))]">
      <div className="absolute bottom-0 end-0 h-[28%] w-[26%] rounded-2xl bg-teal" />
      <figure className="rise absolute end-5 top-0 h-[80%] w-[82%] overflow-hidden rounded-2xl shadow-pop" style={{ ["--d" as string]: "0.1s" }}>
        <img src={lab} alt="" className="size-full object-cover object-[60%_40%] brightness-[1.04] contrast-[1.12] saturate-[1.15]" />
        <figcaption className={`${chip} end-4 top-4`}><FlaskConical className="size-4 text-teal" />{m.nav.labProducts}</figcaption>
      </figure>
      <figure className="rise absolute bottom-3 start-0 h-[46%] w-[46%] overflow-hidden rounded-2xl border-[6px] border-white shadow-pop" style={{ ["--d" as string]: "0.25s" }}>
        <img src={room} alt="" className="size-full object-cover" />
        <figcaption className={`${chip} bottom-3 start-3`}><Armchair className="size-4 text-teal" />{m.nav.furniture}</figcaption>
      </figure>
    </div>
  );
}
