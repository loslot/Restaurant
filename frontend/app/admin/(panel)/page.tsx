"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { statusTone } from "@/components/admin/format";
import { Badge, Card, PageHeader, Skeleton } from "@/components/admin/ui";
import { api } from "@/lib/admin-api";
import type { Reservation } from "@/lib/types";

type Dash = { active_dishes: number; total_dishes: number; today_reservations: number; pending_reservations: number; latest: Reservation[] };

export default function Dashboard() {
  const q = useQuery({ queryKey: ["dashboard"], queryFn: () => api<Dash>("/api/admin/dashboard") });
  const d = q.data;
  const stats = [
    { label: "Active dishes", value: d ? `${d.active_dishes}/${d.total_dishes}` : null, href: "/admin/dishes" },
    { label: "Reservations today", value: d?.today_reservations, href: "/admin/reservations" },
    { label: "Pending reservations", value: d?.pending_reservations, href: "/admin/reservations?status=pending" },
  ];
  return (
    <>
      <PageHeader title="Dashboard" />
      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="rounded-2xl focus-visible:outline-2 focus-visible:outline-gold">
            <Card className="transition-shadow hover:shadow-md">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink/55">{s.label}</p>
              {s.value === null || s.value === undefined ? <Skeleton className="mt-3 h-10 w-16" /> : <p className="mt-2 font-display text-5xl">{s.value}</p>}
            </Card>
          </Link>
        ))}
      </div>
      <Card className="mt-6">
        <h2 className="font-serif text-2xl">Latest reservations</h2>
        {q.isLoading ? (
          <Skeleton className="mt-4 h-40" />
        ) : d?.latest.length ? (
          <ul className="mt-4 divide-y divide-ink/10">
            {d.latest.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium">{r.name}</p>
                  <p className="text-sm text-ink/60">
                    {r.date} · {r.time.slice(0, 5)} · {r.guests} guests
                  </p>
                </div>
                <Badge tone={statusTone[r.status]}>{r.status}</Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-ink/60">No reservations yet.</p>
        )}
      </Card>
    </>
  );
}
