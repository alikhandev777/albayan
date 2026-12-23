import { ClipboardList, FileCheck2, ListChecks, Send, type LucideIcon } from "lucide-react";
import type { Messages } from "@albayan/i18n";

/** The real RFQ journey (README: Select → Quantities/specs/files → Submit → Sales review → Quotation), as four steps. */
export function ProcessSteps({ m }: { m: Messages }) {
  const k = m.marketing;
  const steps: Array<{ Icon: LucideIcon; title: string; body: string }> = [
    { Icon: ListChecks, title: k.step1Title, body: k.step1Body },
    { Icon: ClipboardList, title: k.step2Title, body: k.step2Body },
    { Icon: Send, title: k.step3Title, body: k.step3Body },
    { Icon: FileCheck2, title: k.step4Title, body: k.step4Body },
  ];
  return (
    <ol className="relative grid gap-6 md:grid-cols-4 md:gap-0">
      {/* dimension line linking the steps on wide screens */}
      <li aria-hidden className="pointer-events-none absolute inset-x-[12.5%] top-7 hidden h-px border-t border-dashed border-teal/40 md:block" />
      {steps.map(({ Icon, title, body }, i) => (
        <li key={title} className="reveal relative flex gap-4 md:flex-col md:items-start md:gap-5 md:px-5">
          <span className="relative z-10 grid size-14 shrink-0 place-items-center rounded-full border border-teal/30 bg-white text-teal shadow-card">
            <Icon className="size-6" strokeWidth={1.7} aria-hidden />
            <span className="absolute -end-1 -top-1 grid size-6 place-items-center rounded-full bg-navy font-mono text-[0.7rem] font-bold text-white" dir="ltr">{String(i + 1).padStart(2, "0")}</span>
          </span>
          <div className="space-y-1.5">
            <h3 className="text-lg font-semibold text-navy">{title}</h3>
            <p className="text-[0.95rem] leading-relaxed text-muted">{body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
