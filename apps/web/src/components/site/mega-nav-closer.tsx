"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * The mega panels open on hover/focus (pure CSS). After a link inside the nav is clicked, the pointer is often
 * still over the panel and focus stays on the link, so the panel would stay open on the new page. This marks the
 * nav closed until the pointer leaves it (or the keyboard moves focus), and drops focus after each navigation.
 */
export function MegaNavCloser({ navId }: { navId: string }) {
  const path = usePathname();

  useEffect(() => {
    const nav = document.getElementById(navId);
    if (!nav) return;
    const close = (e: MouseEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest("a")) return;
      nav.dataset.closed = "1";
    };
    const reopen = () => { delete nav.dataset.closed; };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Tab") reopen(); };
    nav.addEventListener("click", close);
    nav.addEventListener("pointerleave", reopen);
    nav.addEventListener("keydown", onKey);
    return () => {
      nav.removeEventListener("click", close);
      nav.removeEventListener("pointerleave", reopen);
      nav.removeEventListener("keydown", onKey);
    };
  }, [navId]);

  useEffect(() => {
    const nav = document.getElementById(navId);
    const active = document.activeElement;
    if (nav && active instanceof HTMLElement && nav.contains(active)) active.blur();
  }, [navId, path]);

  return null;
}
