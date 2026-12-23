"use client";
import Link from "next/link";
import { useState } from "react";
import { Menu } from "lucide-react";
import { Button, Dialog, DialogContent, DialogTrigger, buttonVariants, cn } from "@albayan/ui";

type NavLink = { href: string; label: string };

export function MobileMenu({ nav, groups = [], label, closeLabel, navLabel, cta }: { nav: NavLink[]; groups?: Array<{ title: string; links: NavLink[] }>; label: string; closeLabel: string; navLabel: string; cta?: NavLink }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="xl:hidden" aria-label={label}>
          <Menu className="size-6" aria-hidden />
        </Button>
      </DialogTrigger>
      <DialogContent title={label} side="start" closeLabel={closeLabel}>
        <nav aria-label={navLabel} className="space-y-6">
          {cta ? <Link href={cta.href} onClick={close} className={cn(buttonVariants({ variant: "primary", size: "lg" }), "w-full")}>{cta.label}</Link> : null}
          <ul className="space-y-1">
            {nav.map((i) => (
              <li key={i.href}>
                <Link href={i.href} onClick={close} className="block rounded-md px-3 py-3 text-lg font-semibold text-navy hover:bg-mint">
                  {i.label}
                </Link>
              </li>
            ))}
          </ul>
          {groups.map((g) => (
            <section key={g.title} className="border-t border-line pt-4">
              <h2 className="eyebrow mb-2 px-3">{g.title}</h2>
              <ul className="grid gap-0.5">
                {g.links.map((l) => (
                  <li key={l.href}><Link href={l.href} onClick={close} className="block rounded-md px-3 py-2 text-[0.95rem] text-navy hover:bg-mint">{l.label}</Link></li>
                ))}
              </ul>
            </section>
          ))}
        </nav>
      </DialogContent>
    </Dialog>
  );
}
