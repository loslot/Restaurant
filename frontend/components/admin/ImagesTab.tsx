"use client";

import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { api, errorMessage, upload } from "@/lib/admin-api";
import type { Dish, DishImage, ImageKind } from "@/lib/types";
import { small } from "./format";
import { Badge, Button, Card, DropZone, Input, precheck, Progress } from "./ui";

const KINDS: { kind: ImageKind; label: string; help: string }[] = [
  { kind: "hero_plate", label: "Hero plate", help: "Top view of the plate in the middle of the hero board." },
  { kind: "top_view", label: "Top view", help: "Used for the small plates around the board, the marquee and La Tavola." },
  { kind: "panel_plate", label: "Panel plate", help: "Large plate on this dish's scrolling panel." },
  { kind: "floating", label: "Floating", help: "Extra cut-outs (ingredients) you can reuse for floating items." },
];

function Thumb({ image, dishId }: { image: DishImage; dishId: number }) {
  const qc = useQueryClient();
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: image.id });
  const [alt, setAlt] = useState(image.alt);
  const [pct, setPct] = useState<number | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["dish", dishId] });

  const saveAlt = async () => {
    if (alt.trim() === image.alt) return;
    try {
      await api(`/api/admin/images/${image.id}`, { method: "PATCH", json: { alt: alt.trim() } });
      toast.success("Alt text saved");
      refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  const replace = async (f: File) => {
    const bad = precheck(f);
    if (bad) return toast.error(bad);
    const form = new FormData();
    form.append("file", f);
    setPct(0);
    try {
      await upload(`/api/admin/images/${image.id}/replace`, form, setPct);
      toast.success("Image replaced");
      refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setPct(null);
    }
  };
  const remove = async () => {
    if (!window.confirm("Delete this image? The files are removed from the server.")) return;
    try {
      await api(`/api/admin/images/${image.id}`, { method: "DELETE" });
      toast.success("Image deleted");
      refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className="flex flex-col gap-2 rounded-xl border border-ink/10 bg-paper/50 p-3">
      <div className="relative aspect-square overflow-hidden rounded-lg bg-[conic-gradient(#eee_25%,#fff_0_50%,#eee_0_75%,#fff_0)] bg-[length:16px_16px]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={small(image.url)} alt={image.alt} className="h-full w-full object-contain" />
        <button type="button" {...attributes} {...listeners} aria-label="Drag to reorder" className="absolute left-1.5 top-1.5 cursor-grab rounded-md bg-white/90 px-1.5 py-0.5 text-xs shadow">
          ⠿
        </button>
      </div>
      <p className="text-xs text-ink/50">
        {image.width}×{image.height}
      </p>
      {!image.has_alpha && (
        <Badge tone="red">No transparency</Badge>
      )}
      {!image.has_alpha && <p className="text-xs text-[#8f1f18]">Plates and ingredients should be cut-outs (transparent PNG/WebP), or they&apos;ll show as a rectangle.</p>}
      <Input aria-label="Alt text" value={alt} onChange={(e) => setAlt(e.target.value)} onBlur={saveAlt} placeholder="Describe the image" className="!py-1.5 text-sm" />
      {pct !== null && <Progress value={pct} label="Replacing" />}
      <div className="flex gap-1">
        <Button size="sm" onClick={() => file.current?.click()}>
          Replace
        </Button>
        <Button size="sm" variant="ghost" className="text-[#B3261E]" onClick={remove}>
          Delete
        </Button>
      </div>
      <input ref={file} type="file" accept="image/png,image/webp,image/jpeg" className="sr-only" tabIndex={-1} onChange={(e) => e.target.files?.[0] && replace(e.target.files[0])} />
    </li>
  );
}

function KindSection({ dish, kind, label, help }: { dish: Dish; kind: ImageKind; label: string; help: string }) {
  const qc = useQueryClient();
  const images = dish.images.filter((i) => i.kind === kind).sort((a, b) => a.sort_order - b.sort_order);
  const [uploads, setUploads] = useState<{ name: string; pct: number }[]>([]);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const onFiles = async (files: File[]) => {
    for (const f of files) {
      const bad = precheck(f);
      if (bad) {
        toast.error(bad);
        continue;
      }
      setUploads((u) => [...u, { name: f.name, pct: 0 }]);
      const form = new FormData();
      form.append("file", f);
      form.append("kind", kind);
      form.append("alt", `${dish.subtitle || dish.name}`);
      try {
        const img = await upload<DishImage>(`/api/admin/dishes/${dish.id}/images`, form, (pct) => setUploads((u) => u.map((x) => (x.name === f.name ? { ...x, pct } : x))));
        toast.success(`${f.name} uploaded`);
        if (!img.has_alpha) toast.warning(`${f.name} has no transparent background`);
      } catch (e) {
        toast.error(errorMessage(e));
      } finally {
        setUploads((u) => u.filter((x) => x.name !== f.name));
      }
    }
    qc.invalidateQueries({ queryKey: ["dish", dish.id] });
  };

  const onDragEnd = async ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const next = arrayMove(images, images.findIndex((i) => i.id === active.id), images.findIndex((i) => i.id === over.id));
    qc.setQueryData<Dish>(["dish", dish.id], (d) => d && { ...d, images: [...d.images.filter((i) => i.kind !== kind), ...next.map((img, idx) => ({ ...img, sort_order: idx }))] });
    try {
      await api("/api/admin/images/reorder", { method: "PATCH", json: { ids: next.map((i) => i.id) } });
      toast.success("Order saved");
    } catch (e) {
      toast.error(errorMessage(e));
      qc.invalidateQueries({ queryKey: ["dish", dish.id] });
    }
  };

  return (
    <Card>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif text-2xl">{label}</h2>
        <p className="text-sm text-ink/55">{help}</p>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-[260px_1fr]">
        <div className="space-y-3">
          <DropZone onFiles={onFiles} label={`Drop ${label.toLowerCase()} images here`} />
          {uploads.map((u) => (
            <Progress key={u.name} value={u.pct} label={u.name} />
          ))}
        </div>
        {images.length ? (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={images.map((i) => i.id)} strategy={rectSortingStrategy}>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {images.map((img) => (
                  <Thumb key={`${img.id}-${img.url}`} image={img} dishId={dish.id} />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        ) : (
          <p className="self-center text-sm text-ink/50">No {label.toLowerCase()} image yet — the site shows a placeholder of the same size.</p>
        )}
      </div>
    </Card>
  );
}

export default function ImagesTab({ dish }: { dish: Dish }) {
  return (
    <div className="space-y-5">
      {KINDS.map((k) => (
        <KindSection key={k.kind} dish={dish} {...k} />
      ))}
    </div>
  );
}
