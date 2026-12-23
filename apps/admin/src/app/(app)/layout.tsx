"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { BarChart3, Building2, FileText, FolderTree, Home, Image as ImageIcon, LogOut, Package, ScrollText, Settings, Shield, Sofa, Tags, Users, Briefcase } from "lucide-react";
import { Button, Skeleton, cn } from "@albayan/ui";
import { logout, useSession } from "@/lib/session";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: BarChart3, perm: null },
  { href: "/rfqs", label: "Quotation requests", icon: FileText, perm: "rfqs.read" },
  { href: "/products", label: "Products", icon: Package, perm: "products.read" },
  { href: "/brands", label: "Brands", icon: Tags, perm: "brands.manage" },
  { href: "/categories", label: "Categories", icon: FolderTree, perm: "categories.manage" },
  { href: "/furniture", label: "Furniture pages", icon: Sofa, perm: "categories.manage" },
  { href: "/projects", label: "Projects", icon: Briefcase, perm: "projects.manage" },
  { href: "/media", label: "Media library", icon: ImageIcon, perm: "media.manage" },
  { href: "/content", label: "Website content", icon: Home, perm: "content.manage" },
  { href: "/settings", label: "Settings", icon: Settings, perm: "settings.manage" },
  { href: "/users", label: "Users & roles", icon: Users, perm: "users.manage" },
  { href: "/audit", label: "Audit log", icon: ScrollText, perm: "audit.read" },
] as const;

export default function AppLayout({ children }: { children: ReactNode }) {
  const { status, user } = useSession();
  const router = useRouter();
  const path = usePathname();

  // UX-only guard. Every API call is independently authorised by the backend.
  useEffect(() => { if (status === "anon") router.replace("/login"); }, [status, router]);

  if (status !== "authed" || !user) {
    return <div className="p-8" role="status" aria-label="Loading"><Skeleton className="mb-4 h-8 w-64" /><Skeleton className="h-64 w-full" /></div>;
  }
  const items = NAV.filter((i) => !i.perm || user.permissions.includes(i.perm));
  return (
    <div className="grid min-h-dvh md:grid-cols-[16rem_1fr]">
      <aside className="border-e border-line bg-navy text-white md:sticky md:top-0 md:h-dvh md:overflow-y-auto">
        <div className="flex items-center gap-2 px-5 py-5"><Building2 className="size-6 text-mint" aria-hidden /><span className="text-lg font-bold">Albayan Admin</span></div>
        <nav aria-label="Admin sections" className="px-2 pb-4">
          <ul className="space-y-0.5">
            {items.map(({ href, label, icon: Icon }) => {
              const on = path === href || path.startsWith(`${href}/`);
              return (
                <li key={href}>
                  <Link href={href} aria-current={on ? "page" : undefined} className={cn("flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-semibold hover:bg-white/10", on && "bg-white/15")}>
                    <Icon className="size-5 shrink-0 text-mint" aria-hidden />{label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>
      <div className="min-w-0">
        <header className="flex items-center justify-between gap-4 border-b border-line bg-white px-6 py-3">
          <p className="flex items-center gap-2 text-sm text-muted"><Shield className="size-4 text-teal" aria-hidden />{user.name} · {user.roles.join(", ")}</p>
          <Button variant="outline" size="sm" onClick={() => void logout().then(() => router.replace("/login"))}><LogOut className="size-4" aria-hidden />Sign out</Button>
        </header>
        <main className="p-6">{children}</main>
      </div>
    </div>
  );
}
