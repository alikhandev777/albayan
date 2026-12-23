import Image from "next/image";
import { cn } from "@albayan/ui";

type Logo = { url: string; altEn: string | null; altAr: string | null; width: number | null; height: number | null } | null | undefined;

/** Two-letter monogram from a brand name ("Benchmark Scientific" → "BS", "OHAUS" → "OH"). */
export function monogram(name: string): string {
  const words = name.replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0]![0]! + words[1]![0]!).toUpperCase();
  return (words[0] ?? "?").slice(0, 2).toUpperCase();
}

/**
 * Brand identity tile. Uses the approved logo when the media library has one (aspect ratio preserved, never
 * stretched); otherwise a typographic monogram in the house diamond, so unverified artwork is never implied.
 */
export function BrandMark({ name, logo, size = "md", className }: { name: string; logo?: Logo; size?: "sm" | "md" | "lg"; className?: string }) {
  const box = size === "lg" ? "h-20 w-40" : size === "sm" ? "h-10 w-20" : "h-14 w-28";
  if (logo) {
    return (
      <span className={cn("relative block", box, className)}>
        <Image src={logo.url} alt={logo.altEn ?? name} fill sizes="160px" className="object-contain" />
      </span>
    );
  }
  const d = size === "lg" ? "size-14 text-lg" : size === "sm" ? "size-8 text-[0.65rem]" : "size-11 text-sm";
  return (
    <span aria-hidden className={cn("grid shrink-0 rotate-45 place-items-center rounded-md border border-teal/30 bg-mint", d, className)}>
      <span className="-rotate-45 font-mono font-bold tracking-tight text-teal-dark">{monogram(name)}</span>
    </span>
  );
}
