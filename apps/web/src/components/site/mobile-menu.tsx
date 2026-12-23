"use client";
import Link from "next/link";
import { useState } from "react";
import { Menu } from "lucide-react";
import { Button, Dialog, DialogContent, DialogTrigger } from "@albayan/ui";

export function MobileMenu({ nav, label, closeLabel, navLabel }: { nav: Array<{ href: string; label: string }>; label: string; closeLabel: string; navLabel: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="xl:hidden" aria-label={label}>
          <Menu className="size-6" aria-hidden />
        </Button>
      </DialogTrigger>
      <DialogContent title={label} side="start" closeLabel={closeLabel}>
        <nav aria-label={navLabel}>
          <ul className="space-y-1">
            {nav.map((i) => (
              <li key={i.href}>
                <Link href={i.href} onClick={() => setOpen(false)} className="block rounded-md px-3 py-3 text-lg font-semibold text-navy hover:bg-mint">
                  {i.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </DialogContent>
    </Dialog>
  );
}
