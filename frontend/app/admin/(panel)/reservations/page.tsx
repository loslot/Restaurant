"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { toast } from "sonner";
import { statusTone } from "@/components/admin/format";
import { Badge, Button, ConfirmDialog, Drawer, Field, Input, PageHeader, Select, Skeleton } from "@/components/admin/ui";
import { api, errorMessage } from "@/lib/admin-api";
import type { Reservation, ReservationStatus } from "@/lib/types";

type Page = { items: Reservation[]; total: number; page: number; page_size: number };

function Reservations() {
  const params = useSearchParams();
  const qc = useQueryClient();
  const [filters, setFilters] = useState({ date_from: "", date_to: "", status: params.get("status") ?? "", q: "" });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Reservation | null>(null);
  const [toDelete, setToDelete] = useState<Reservation | null>(null);

  const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]);
  const list = useQuery({
    queryKey: ["reservations", filters, page],
    queryFn: () => api<Page>(`/api/admin/reservations?${query}&page=${page}&page_size=20`),
    placeholderData: keepPreviousData,
  });

  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: number; status: ReservationStatus }) => api<Reservation>(`/api/admin/reservations/${id}`, { method: "PATCH", json: { status } }),
    onSuccess: (r) => {
      toast.success(`Reservation ${r.status}`);
      setOpen((o) => (o?.id === r.id ? r : o));
      qc.invalidateQueries({ queryKey: ["reservations"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api(`/api/admin/reservations/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Reservation deleted");
      setToDelete(null);
      setOpen(null);
      qc.invalidateQueries({ queryKey: ["reservations"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const exportCsv = async () => {
    try {
      const res = await api<Response>(`/api/admin/reservations/export.csv?${query}`, { raw: true });
      const url = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement("a"), { href: url, download: `reservations-${new Date().toISOString().slice(0, 10)}.csv` });
      a.click();
      URL.revokeObjectURL(url);
      toast.success("CSV exported");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const set = (k: keyof typeof filters) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFilters((f) => ({ ...f, [k]: e.target.value }));
    setPage(1);
  };
  const data = list.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;

  const Actions = ({ r }: { r: Reservation }) => (
    <div className="flex flex-wrap justify-end gap-1">
      {r.status !== "confirmed" && (
        <Button size="sm" onClick={() => setStatus.mutate({ id: r.id, status: "confirmed" })}>
          Confirm
        </Button>
      )}
      {r.status !== "cancelled" && (
        <Button size="sm" variant="ghost" onClick={() => setStatus.mutate({ id: r.id, status: "cancelled" })}>
          Cancel
        </Button>
      )}
      <Button size="sm" variant="ghost" className="text-[#B3261E]" onClick={() => setToDelete(r)}>
        Delete
      </Button>
    </div>
  );

  return (
    <>
      <PageHeader title="Reservations">
        <Button onClick={exportCsv}>Export CSV</Button>
      </PageHeader>

      <div className="mb-5 grid gap-3 rounded-2xl border border-ink/10 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="From" htmlFor="f-from">
          <Input id="f-from" type="date" value={filters.date_from} onChange={set("date_from")} />
        </Field>
        <Field label="To" htmlFor="f-to">
          <Input id="f-to" type="date" value={filters.date_to} onChange={set("date_to")} />
        </Field>
        <Field label="Status" htmlFor="f-status">
          <Select id="f-status" value={filters.status} onChange={set("status")}>
            <option value="">All</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="cancelled">Cancelled</option>
          </Select>
        </Field>
        <Field label="Search" htmlFor="f-q">
          <Input id="f-q" type="search" placeholder="Name, phone or email" value={filters.q} onChange={set("q")} />
        </Field>
      </div>

      {list.isLoading ? (
        <Skeleton className="h-80" />
      ) : data && data.items.length ? (
        <>
          <div className="hidden overflow-x-auto rounded-2xl border border-ink/10 bg-white md:block">
            <table className="w-full text-left text-[15px]">
              <thead className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink/50">
                <tr>
                  {["Date", "Time", "Guests", "Name", "Phone", "Status", ""].map((h) => (
                    <th key={h} scope="col" className="px-4 py-3">
                      {h || <span className="sr-only">Actions</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.items.map((r) => (
                  <tr key={r.id} className="border-t border-ink/10">
                    <td className="px-4 py-3 font-mono text-sm">{r.date}</td>
                    <td className="px-4 py-3 font-mono text-sm">{r.time.slice(0, 5)}</td>
                    <td className="px-4 py-3">{r.guests}</td>
                    <td className="px-4 py-3">
                      <button type="button" className="font-medium hover:underline" onClick={() => setOpen(r)}>
                        {r.name}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-ink/70">{r.phone}</td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTone[r.status]}>{r.status}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Actions r={r} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="space-y-2 md:hidden">
            {data.items.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => setOpen(r)} className="flex w-full items-center justify-between rounded-2xl border border-ink/10 bg-white p-4 text-left">
                  <span>
                    <span className="block font-medium">{r.name}</span>
                    <span className="text-sm text-ink/60">
                      {r.date} · {r.time.slice(0, 5)} · {r.guests}
                    </span>
                  </span>
                  <Badge tone={statusTone[r.status]}>{r.status}</Badge>
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-center justify-between text-sm text-ink/60">
            <span>
              {data.total} reservation{data.total === 1 ? "" : "s"}
            </span>
            <div className="flex items-center gap-2">
              <Button size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <span>
                Page {page} of {pages}
              </span>
              <Button size="sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        </>
      ) : (
        <p className="rounded-2xl border border-dashed border-ink/20 p-10 text-center text-ink/60">No reservations match these filters.</p>
      )}

      <Drawer open={!!open} onClose={() => setOpen(null)} title="Reservation">
        {open && (
          <div className="space-y-5">
            <Badge tone={statusTone[open.status]}>{open.status}</Badge>
            <dl className="grid grid-cols-[110px_1fr] gap-y-3 text-[15px]">
              {[
                ["Name", open.name],
                ["Date", open.date],
                ["Time", open.time.slice(0, 5)],
                ["Guests", String(open.guests)],
                ["Phone", open.phone],
                ["Email", open.email],
                ["Note", open.note || "—"],
                ["Received", new Date(open.created_at).toLocaleString()],
              ].map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink/50">{k}</dt>
                  <dd className="whitespace-pre-wrap break-words">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="flex gap-2">
              <a className="inline-flex h-8 items-center rounded-full border border-ink/15 px-3 font-mono text-[11px] uppercase tracking-[0.12em]" href={`tel:${open.phone.replace(/[^\d+]/g, "")}`}>
                Call
              </a>
              <a className="inline-flex h-8 items-center rounded-full border border-ink/15 px-3 font-mono text-[11px] uppercase tracking-[0.12em]" href={`mailto:${open.email}`}>
                Email
              </a>
            </div>
            <Actions r={open} />
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
        busy={remove.isPending}
        title="Delete reservation?"
        body={toDelete ? `${toDelete.name}, ${toDelete.date} at ${toDelete.time.slice(0, 5)}. This cannot be undone.` : ""}
      />
    </>
  );
}

export default function ReservationsPage() {
  return (
    <Suspense>
      <Reservations />
    </Suspense>
  );
}
