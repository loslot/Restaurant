"use client";

import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { small, thumbOf } from "@/components/admin/format";
import { Badge, Button, ConfirmDialog, Input, PageHeader, Skeleton, Toggle } from "@/components/admin/ui";
import { api, errorMessage } from "@/lib/admin-api";
import type { Dish } from "@/lib/types";

function Row({ dish, onToggle, onDelete, canDrag }: { dish: Dish; onToggle: (v: boolean) => void; onDelete: () => void; canDrag: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: dish.id, disabled: !canDrag });
  const t = thumbOf(dish);
  return (
    <tr ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={`border-t border-ink/10 bg-white ${isDragging ? "relative z-10 shadow-lg" : ""}`}>
      <td className="w-10 py-3 pl-3">
        <button
          type="button"
          {...attributes}
          {...listeners}
          disabled={!canDrag}
          aria-label={`Reorder ${dish.name}`}
          className="cursor-grab rounded p-1 text-ink/40 hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
        >
          <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
            <path fill="currentColor" d="M7 4h2v2H7zm4 0h2v2h-2zM7 9h2v2H7zm4 0h2v2h-2zm-4 5h2v2H7zm4 0h2v2h-2z" />
          </svg>
        </button>
      </td>
      <td className="py-3">
        <span className="block h-12 w-12 overflow-hidden rounded-full" style={{ backgroundColor: dish.bg_color }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {t ? <img src={small(t.url)} alt="" className="h-full w-full object-cover" /> : null}
        </span>
      </td>
      <td className="py-3 font-mono text-sm text-ink/60">{dish.number}</td>
      <td className="py-3">
        <Link href={`/admin/dishes/${dish.id}`} className="font-medium hover:underline">
          {dish.name}
        </Link>
        <p className="text-sm text-ink/55">{dish.subtitle}</p>
      </td>
      <td className="py-3 font-mono text-sm">{dish.price.toFixed(2)}</td>
      <td className="py-3">
        <Toggle checked={dish.is_active} onChange={onToggle} label={`${dish.name} visible on site`} />
      </td>
      <td className="py-3 pr-3 text-right">
        <div className="flex justify-end gap-1">
          <Link href={`/admin/dishes/${dish.id}`} className="inline-flex h-8 items-center rounded-full px-3 font-mono text-[11px] uppercase tracking-[0.12em] text-ink/70 hover:bg-ink/5">
            Edit
          </Link>
          <Button size="sm" variant="ghost" className="text-[#B3261E]" onClick={onDelete}>
            Delete
          </Button>
        </div>
      </td>
    </tr>
  );
}

export default function DishesPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["dishes"], queryFn: () => api<Dish[]>("/api/admin/dishes") });
  const [search, setSearch] = useState("");
  const [toDelete, setToDelete] = useState<Dish | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const dishes = q.data ?? [];
  const filtered = useMemo(() => dishes.filter((d) => `${d.name} ${d.subtitle}`.toLowerCase().includes(search.toLowerCase())), [dishes, search]);

  const reorder = useMutation({
    mutationFn: (ids: number[]) => api("/api/admin/dishes/reorder", { method: "PATCH", json: { ids } }),
    onSuccess: () => toast.success("Order saved"),
    onError: (e) => {
      toast.error(errorMessage(e));
      qc.invalidateQueries({ queryKey: ["dishes"] });
    },
  });
  const toggle = useMutation({
    mutationFn: ({ id, is_active }: { id: number; is_active: boolean }) => api<Dish>(`/api/admin/dishes/${id}`, { method: "PATCH", json: { is_active } }),
    onSuccess: (d) => {
      qc.setQueryData<Dish[]>(["dishes"], (old) => old?.map((x) => (x.id === d.id ? d : x)));
      toast.success(`${d.name} is now ${d.is_active ? "visible" : "hidden"}`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api(`/api/admin/dishes/${id}`, { method: "DELETE" }),
    onSuccess: (_, id) => {
      qc.setQueryData<Dish[]>(["dishes"], (old) => old?.filter((x) => x.id !== id));
      toast.success("Dish deleted, images removed");
      setToDelete(null);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = dishes.findIndex((d) => d.id === active.id);
    const to = dishes.findIndex((d) => d.id === over.id);
    const next = arrayMove(dishes, from, to);
    qc.setQueryData(["dishes"], next);
    reorder.mutate(next.map((d) => d.id));
  };

  return (
    <>
      <PageHeader title="Dishes">
        <div className="w-56">
          <Input type="search" placeholder="Search by name…" aria-label="Search dishes" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Link href="/admin/dishes/new" className="inline-flex h-10 items-center rounded-full bg-ink px-5 font-mono text-[11px] uppercase tracking-[0.12em] text-paper hover:bg-ink/85">
          + New dish
        </Link>
      </PageHeader>

      {q.isLoading ? (
        <Skeleton className="h-80" />
      ) : (
        <>
          {/* Tablet and up: sortable table */}
          <div className="hidden overflow-hidden rounded-2xl border border-ink/10 bg-white md:block">
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
              <table className="w-full text-left">
                <caption className="sr-only">Dishes, in menu order. Drag the handle to reorder.</caption>
                <thead className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink/50">
                  <tr>
                    <th className="py-3 pl-3" scope="col">
                      <span className="sr-only">Reorder</span>
                    </th>
                    <th scope="col">
                      <span className="sr-only">Image</span>
                    </th>
                    <th scope="col">No.</th>
                    <th scope="col">Name</th>
                    <th scope="col">Price</th>
                    <th scope="col">Active</th>
                    <th scope="col" className="pr-3 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <SortableContext items={filtered.map((d) => d.id)} strategy={verticalListSortingStrategy}>
                  <tbody>
                    {filtered.map((d) => (
                      <Row key={d.id} dish={d} canDrag={!search} onToggle={(v) => toggle.mutate({ id: d.id, is_active: v })} onDelete={() => setToDelete(d)} />
                    ))}
                  </tbody>
                </SortableContext>
              </table>
            </DndContext>
            {search && <p className="border-t border-ink/10 px-4 py-2 text-sm text-ink/50">Clear the search to reorder.</p>}
          </div>

          {/* Phones: simple list */}
          <ul className="space-y-2 md:hidden">
            {filtered.map((d) => (
              <li key={d.id}>
                <Link href={`/admin/dishes/${d.id}`} className="flex items-center gap-3 rounded-2xl border border-ink/10 bg-white p-3">
                  <span className="h-10 w-10 shrink-0 rounded-full" style={{ backgroundColor: d.bg_color }} />
                  <span className="flex-1">
                    <span className="block font-medium">
                      {d.number} {d.name}
                    </span>
                    <span className="text-sm text-ink/55">{d.price.toFixed(2)}</span>
                  </span>
                  <Badge tone={d.is_active ? "green" : "neutral"}>{d.is_active ? "Active" : "Hidden"}</Badge>
                </Link>
              </li>
            ))}
          </ul>
          {filtered.length === 0 && <p className="mt-6 text-ink/60">No dishes match “{search}”.</p>}
        </>
      )}

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
        busy={remove.isPending}
        title={`Delete ${toDelete?.name ?? ""}?`}
        body="This removes the dish, its ingredients, floating items and all of its image files. It cannot be undone."
        requireText={toDelete?.name}
      />
    </>
  );
}
