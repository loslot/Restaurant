"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { api, logout } from "@/lib/admin-api";
import { Button, Skeleton } from "./ui";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: "M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z" },
  { href: "/admin/dishes", label: "Dishes", icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z" },
  { href: "/admin/reservations", label: "Reservations", icon: "M7 2v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2H7Zm-2 8h14v10H5V10Z" },
  { href: "/admin/settings", label: "Site settings", icon: "M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.4-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3h-4l-.4 3a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.4L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.4 2.5-1a7.4 7.4 0 0 0 1.7 1l.4 3h4l.4-3a7.4 7.4 0 0 0 1.7-1l2.5 1 2-3.4L19.4 13ZM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z" },
];

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const me = useQuery({ queryKey: ["me"], queryFn: () => api<{ email: string }>("/api/auth/me"), staleTime: Infinity });
  const isActive = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));

  return (
    <div className="min-h-svh bg-paper text-ink md:grid md:grid-cols-[240px_1fr]">
      <aside className="border-b border-ink/10 bg-white md:sticky md:top-0 md:h-svh md:border-b-0 md:border-r">
        <div className="flex items-center justify-between px-5 py-4 md:block md:py-6">
          <Link href="/admin" className="block font-serif text-2xl italic">
            Admin
          </Link>
          <a href="/" target="_blank" rel="noreferrer" className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink/50 hover:text-ink md:mt-1 md:block">
            View site ↗
          </a>
        </div>
        <nav aria-label="Admin" className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:pb-0">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={isActive(n.href) ? "page" : undefined}
              className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition-colors ${
                isActive(n.href) ? "bg-gold/20 font-medium text-ink" : "text-ink/65 hover:bg-ink/5 hover:text-ink"
              }`}
            >
              <svg viewBox="0 0 24 24" className="hidden h-4 w-4 md:block" aria-hidden="true">
                <path d={n.icon} fill="currentColor" />
              </svg>
              {n.label}
            </Link>
          ))}
        </nav>
      </aside>

      <div className="min-w-0">
        <header className="flex items-center justify-end gap-3 border-b border-ink/10 bg-paper/80 px-5 py-3 backdrop-blur md:px-8">
          {me.data ? <span className="truncate text-sm text-ink/60">{me.data.email}</span> : <Skeleton className="h-4 w-40" />}
          <Button size="sm" onClick={() => logout()}>
            Log out
          </Button>
        </header>
        <main className="mx-auto max-w-[1200px] px-5 py-8 md:px-8">{me.isSuccess ? children : <Skeleton className="h-64 w-full" />}</main>
      </div>
    </div>
  );
}
