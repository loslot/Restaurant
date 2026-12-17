"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/admin-api";
import type { Dish, FloatingItem } from "@/lib/types";
import { small } from "./format";
import { uploadAsset } from "./IngredientsTab";
import { Button, Card, DropZone, Progress } from "./ui";

type Num = "x_pct" | "y_pct" | "depth" | "blur_px" | "size_vw" | "rotation";
const SLIDERS: { key: Num; label: string; min: number; max: number; step: number; unit: string }[] = [
  { key: "x_pct", label: "X", min: -10, max: 110, step: 0.5, unit: "%" },
  { key: "y_pct", label: "Y", min: -10, max: 110, step: 0.5, unit: "%" },
  { key: "depth", label: "Depth (parallax)", min: 0, max: 1, step: 0.05, unit: "" },
  { key: "blur_px", label: "Blur", min: 0, max: 20, step: 0.5, unit: "px" },
  { key: "size_vw", label: "Size", min: 1, max: 20, step: 0.1, unit: "vw" },
  { key: "rotation", label: "Rotation", min: -180, max: 180, step: 1, unit: "°" },
];

export default function FloatingTab({ dish }: { dish: Dish }) {
  const qc = useQueryClient();
  const globals = useQuery({ queryKey: ["floating-global"], queryFn: () => api<FloatingItem[]>("/api/admin/floating-items?global_only=true") });
  const [items, setItems] = useState<FloatingItem[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [pct, setPct] = useState<number | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const [width, setWidth] = useState(800);

  useEffect(() => setItems([...dish.floating_items, ...(globals.data ?? [])]), [dish.floating_items, globals.data]);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.offsetWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["dish", dish.id] });
    qc.invalidateQueries({ queryKey: ["floating-global"] });
  };

  /** Update locally now; save the accumulated changes shortly after the last edit. */
  const pending = useRef(new Map<number, Partial<FloatingItem>>());
  const changeMerged = (id: number, patch: Partial<FloatingItem>, immediate = false) => {
    setItems((all) => all.map((i) => (i.id === id ? { ...i, ...patch } : i)));
    pending.current.set(id, { ...(pending.current.get(id) ?? {}), ...patch });
    clearTimeout(timers.current.get(id));
    const run = async () => {
      const body = pending.current.get(id);
      pending.current.delete(id);
      if (!body) return;
      try {
        await api(`/api/admin/floating-items/${id}`, { method: "PATCH", json: body });
        toast.success("Floating item saved", { id: `float-${id}` });
        if ("dish_id" in body) refresh();
      } catch (e) {
        toast.error(errorMessage(e));
        refresh();
      }
    };
    if (immediate) run();
    else timers.current.set(id, setTimeout(run, 450));
  };

  const startDrag = (e: React.PointerEvent, item: FloatingItem) => {
    e.preventDefault();
    setSelected(item.id);
    const rect = stage.current!.getBoundingClientRect();
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);
    const offX = e.clientX - (rect.left + (item.x_pct / 100) * rect.width);
    const offY = e.clientY - (rect.top + (item.y_pct / 100) * rect.height);
    let last = { x_pct: item.x_pct, y_pct: item.y_pct };
    const move = (ev: PointerEvent) => {
      const x = Math.round(((ev.clientX - offX - rect.left) / rect.width) * 1000) / 10;
      const y = Math.round(((ev.clientY - offY - rect.top) / rect.height) * 1000) / 10;
      last = { x_pct: Math.max(-10, Math.min(110, x)), y_pct: Math.max(-10, Math.min(110, y)) };
      setItems((all) => all.map((i) => (i.id === item.id ? { ...i, ...last } : i)));
    };
    const up = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
      if (last.x_pct !== item.x_pct || last.y_pct !== item.y_pct) changeMerged(item.id, last, true);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
  };

  const onKey = (e: React.KeyboardEvent, item: FloatingItem) => {
    const d = e.shiftKey ? 5 : 1;
    const map: Record<string, Partial<FloatingItem>> = {
      ArrowLeft: { x_pct: item.x_pct - d },
      ArrowRight: { x_pct: item.x_pct + d },
      ArrowUp: { y_pct: item.y_pct - d },
      ArrowDown: { y_pct: item.y_pct + d },
    };
    if (map[e.key]) {
      e.preventDefault();
      e.stopPropagation();
      changeMerged(item.id, map[e.key]);
    }
  };

  const add = async (files: File[]) => {
    for (const f of files) {
      setPct(0);
      try {
        const up = await uploadAsset(f, setPct);
        const created = await api<FloatingItem>("/api/admin/floating-items", { method: "POST", json: { dish_id: dish.id, image_url: up.url, x_pct: 50, y_pct: 40, size_vw: 6, depth: 0.5 } });
        toast.success("Floating item added — drag it into place");
        setSelected(created.id);
      } catch (e) {
        toast.error(errorMessage(e));
      }
    }
    setPct(null);
    refresh();
  };

  const remove = async (id: number) => {
    try {
      await api(`/api/admin/floating-items/${id}`, { method: "DELETE" });
      toast.success("Floating item deleted");
      setSelected(null);
      refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const sel = items.find((i) => i.id === selected);
  const scale = width / 1440; // preview is a scaled 1440px-wide hero

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
      <Card className="!p-3">
        <div
          ref={stage}
          className="relative aspect-[16/10] touch-none overflow-hidden rounded-xl select-none"
          style={{ background: `radial-gradient(120% 95% at 50% 35%, ${dish.bg_color} 40%, ${dish.deep_color} 100%)` }}
          onPointerDown={(e) => e.target === stage.current && setSelected(null)}
        >
          <p aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[8%] text-center font-display leading-none opacity-30" style={{ fontSize: `${Math.min(22, 90 / (dish.name.length * 0.56)) * 0.01 * width}px`, color: dish.title_color }}>
            {dish.name}
          </p>
          <div aria-hidden="true" className="pointer-events-none absolute bottom-[8%] left-1/2 h-[30%] w-[42%] -translate-x-1/2 rounded-[50%] bg-[#a87a45]/60" />
          {items.map((it) => (
            <button
              key={it.id}
              type="button"
              aria-label={`Floating item${it.dish_id === null ? " (all dishes)" : ""} at ${it.x_pct}%, ${it.y_pct}%. Arrow keys move it.`}
              onPointerDown={(e) => startDrag(e, it)}
              onKeyDown={(e) => onKey(e, it)}
              onFocus={() => setSelected(it.id)}
              className={`absolute cursor-grab rounded-md active:cursor-grabbing ${selected === it.id ? "outline-2 outline-offset-2 outline-gold" : it.dish_id === null ? "outline-1 outline-dashed outline-white/60" : ""}`}
              style={{ left: `${it.x_pct}%`, top: `${it.y_pct}%`, width: `${Math.max(it.size_vw, it.size_vw * 9 / 14.4)}%`, transform: `rotate(${it.rotation}deg)`, filter: it.blur_px ? `blur(${it.blur_px * scale}px)` : undefined }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {it.image_url ? <img src={small(it.image_url)} alt="" draggable={false} className="pointer-events-none w-full" /> : <span className="block aspect-square rounded-full border border-dashed border-white" />}
            </button>
          ))}
        </div>
        <p className="mt-2 px-1 text-sm text-ink/55">Drag items to place them (or select one and use the arrow keys). Dashed outline = shown on every dish.</p>
      </Card>

      <div className="space-y-4">
        <Card>
          {sel ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {sel.image_url && <img src={small(sel.image_url)} alt="" className="h-12 w-12 object-contain" />}
                <h2 className="font-serif text-xl">Selected item</h2>
              </div>
              {SLIDERS.map((s) => (
                <label key={s.key} className="block">
                  <span className="flex justify-between font-mono text-[11px] uppercase tracking-[0.12em] text-ink/60">
                    {s.label}
                    <span>
                      {sel[s.key]}
                      {s.unit}
                    </span>
                  </span>
                  <input type="range" min={s.min} max={s.max} step={s.step} value={sel[s.key]} onChange={(e) => changeMerged(sel.id, { [s.key]: Number(e.target.value) })} className="mt-1 w-full accent-[#E9B949]" />
                </label>
              ))}
              <label className="flex items-center gap-2 text-[15px]">
                <input type="checkbox" checked={sel.dish_id === null} onChange={(e) => changeMerged(sel.id, { dish_id: e.target.checked ? null : dish.id }, true)} className="h-4 w-4 accent-[#E9B949]" />
                Show on every dish
              </label>
              <Button variant="ghost" className="text-[#B3261E]" onClick={() => remove(sel.id)}>
                Delete item
              </Button>
            </div>
          ) : (
            <p className="text-ink/60">Select an item on the preview to edit its depth, blur, size and rotation.</p>
          )}
        </Card>
        <Card>
          <h2 className="mb-3 font-serif text-xl">Add a floating item</h2>
          <DropZone onFiles={add} label="Drop a transparent cut-out" compact />
          {pct !== null && (
            <div className="mt-3">
              <Progress value={pct} label="Uploading" />
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
