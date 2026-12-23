"use client";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

/** The home hero carries its own large search, so the header search row is not repeated there. */
export function SearchRow({ homePath, children }: { homePath: string; children: ReactNode }) {
  const path = usePathname();
  if (path === homePath || path === `${homePath}/`) return null;
  return <>{children}</>;
}
