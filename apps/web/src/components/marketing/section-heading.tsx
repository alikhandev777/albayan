import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@albayan/ui";

/**
 * Section opener used across marketing pages: a numbered drawing-reference eyebrow, a strong title, an optional
 * intro, and an optional "view all" link aligned to the reading end.
 */
export function SectionHeading({
  index, eyebrow, title, body, action, id, tone = "light", align = "start", className,
}: {
  index?: string;
  eyebrow?: string;
  title: ReactNode;
  body?: ReactNode;
  action?: { href: string; label: string };
  id?: string;
  tone?: "light" | "dark";
  align?: "start" | "center";
  className?: string;
}) {
  const dark = tone === "dark";
  return (
    <div className={cn("mb-8 flex flex-col gap-5 md:mb-10 md:flex-row md:items-end md:justify-between", align === "center" && "items-center text-center md:flex-col md:items-center", className)}>
      <div className={cn("max-w-2xl space-y-3", align === "center" && "mx-auto")}>
        {eyebrow ? (
          <p className={cn("eyebrow", dark && "eyebrow-dark")}>
            {index ? <span className="font-mono tracking-normal" dir="ltr">{index}</span> : null}
            <span>{eyebrow}</span>
          </p>
        ) : null}
        <h2 id={id} className={cn("text-3xl font-bold leading-tight tracking-tight sm:text-[2.5rem]", dark ? "text-white" : "text-navy")}>{title}</h2>
        {body ? <div className={cn("text-lg", dark ? "text-white/80" : "text-muted")}>{body}</div> : null}
      </div>
      {action ? (
        <Link href={action.href} className={cn("group inline-flex shrink-0 items-center gap-2 text-sm font-bold", dark ? "text-mint" : "text-teal")}>
          <span className="grow-line">{action.label}</span>
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}
