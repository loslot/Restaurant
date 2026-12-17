"use client";

import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { api, errorMessage, upload } from "@/lib/admin-api";
import type { Dish, Ingredient } from "@/lib/types";
import { small } from "./format";
import { Button, Card, Input, precheck, Progress } from "./ui";

type Uploaded = { url: string };

export async function uploadAsset(file: File, onProgress?: (p: number) => void) {
  const bad = precheck(file);
  if (bad) throw new Error(bad);
  const form = new FormData();
  form.append("file", file);
  return upload<Uploaded & { has_alpha: boolean }>("/api/admin/uploads", form, onProgress);
}

function Row({ item, dishId }: { item: Ingredient; dishId: number }) {
  const qc = useQueryClient();
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: item.id });
  const [name, setName] = useState(item.name);
  const [pct, setPct] = useState<number | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["dish", dishId] });

  const patch = async (json: Partial<Ingredient>, msg: string) => {
    try {
      await api(`/api/admin/ingredients/${item.id}`, { method: "PATCH", json });
      toast.success(msg);
      refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  const icon = async (f: File) => {
    setPct(0);
    try {
      const up = await uploadAsset(f, setPct);
      await patch({ icon_url: up.url }, "Icon updated");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setPct(null);
    }
  };

  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className="flex flex-wrap items-center gap-3 border-t border-ink/10 bg-white py-3">
      <button type="button" {...attributes} {...listeners} aria-label={`Reorder ${item.name}`} className="cursor-grab px-1 text-ink/40 hover:text-ink">
        ⠿
      </button>
      <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full border border-ink/10 bg-paper">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {item.icon_url ? <img src={small(item.icon_url)} alt="" className="h-9 w-9 object-contain" /> : <span className="text-xs text-ink/40">—</span>}
      </span>
      <Input aria-label="Ingredient name" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== item.name && patch({ name: name.trim() }, "Ingredient renamed")} className="min-w-40 flex-1" />
      <Button size="sm" onClick={() => file.current?.click()}>
        {item.icon_url ? "Replace icon" : "Upload icon"}
      </Button>
      <Button
        size="sm"
        variant="ghost"
        className="text-[#B3261E]"
        onClick={async () => {
          try {
            await api(`/api/admin/ingredients/${item.id}`, { method: "DELETE" });
            toast.success(`${item.name} removed`);
            refresh();
          } catch (e) {
            toast.error(errorMessage(e));
          }
        }}
      >
        Delete
      </Button>
      {pct !== null && (
        <div className="w-full">
          <Progress value={pct} label="Icon" />
        </div>
      )}
      <input ref={file} type="file" accept="image/png,image/webp,image/jpeg" className="sr-only" tabIndex={-1} onChange={(e) => e.target.files?.[0] && icon(e.target.files[0])} />
    </li>
  );
}

export default function IngredientsTab({ dish }: { dish: Dish }) {
  const qc = useQueryClient();
  const items = [...dish.ingredients].sort((a, b) => a.sort_order - b.sort_order);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState<number | null>(null);
  const iconFile = useRef<HTMLInputElement>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const add = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim()) return toast.error("Give the ingredient a name.");
    setBusy(true);
    try {
      const f = iconFile.current?.files?.[0];
      let icon_url: string | undefined;
      if (f) {
        setPct(0);
        icon_url = (await uploadAsset(f, setPct)).url;
      }
      await api("/api/admin/ingredients", { method: "POST", json: { dish_id: dish.id, name: name.trim(), icon_url, sort_order: items.length } });
      toast.success(`${name.trim()} added`);
      setName("");
      if (iconFile.current) iconFile.current.value = "";
      qc.invalidateQueries({ queryKey: ["dish", dish.id] });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
      setPct(null);
    }
  };

  const onDragEnd = async ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const next = arrayMove(items, items.findIndex((i) => i.id === active.id), items.findIndex((i) => i.id === over.id));
    qc.setQueryData<Dish>(["dish", dish.id], (d) => d && { ...d, ingredients: next.map((x, i) => ({ ...x, sort_order: i })) });
    try {
      await api("/api/admin/ingredients/reorder", { method: "PATCH", json: { ids: next.map((i) => i.id) } });
      toast.success("Order saved");
    } catch (e) {
      toast.error(errorMessage(e));
      qc.invalidateQueries({ queryKey: ["dish", dish.id] });
    }
  };

  return (
    <Card>
      <h2 className="font-serif text-2xl">Ingredienti</h2>
      <p className="mt-1 text-sm text-ink/55">Shown as the ingredient list on the hero. The first one also sits in a small bowl on the board.</p>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
          <ul className="mt-4">
            {items.map((i) => (
              <Row key={`${i.id}-${i.icon_url}`} item={i} dishId={dish.id} />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      <form onSubmit={add} className="mt-4 flex flex-wrap items-end gap-3 border-t border-ink/10 pt-4">
        <label className="flex-1">
          <span className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.12em] text-ink/60">New ingredient</span>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Genovese basil" />
        </label>
        <label>
          <span className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.12em] text-ink/60">Icon (optional)</span>
          <input ref={iconFile} type="file" accept="image/png,image/webp,image/jpeg" className="block text-sm file:mr-2 file:rounded-full file:border-0 file:bg-ink/10 file:px-3 file:py-2" />
        </label>
        <Button type="submit" variant="primary" disabled={busy}>
          Add
        </Button>
        {pct !== null && (
          <div className="w-full">
            <Progress value={pct} label="Icon" />
          </div>
        )}
      </form>
    </Card>
  );
}
