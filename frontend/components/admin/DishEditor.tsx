"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type KeyboardEvent } from "react";
import { Controller, useForm, useWatch, type Control } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { contrast, inkFor } from "@/lib/color";
import { api, ApiErr, errorMessage } from "@/lib/admin-api";
import type { Dish } from "@/lib/types";
import { slugify, small, thumbOf } from "./format";
import FloatingTab from "./FloatingTab";
import ImagesTab from "./ImagesTab";
import IngredientsTab from "./IngredientsTab";
import { Button, Card, ConfirmDialog, Dialog, Field, Input, PageHeader, Spinner, Tabs, Textarea, Toggle } from "./ui";

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Use a 6-digit hex colour like #D9431E.");
const schema = z.object({
  name: z.string().trim().min(1, "Give the dish a name.").max(40),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and dashes only.").max(80),
  number: z.string().regex(/^(0[1-9]|[1-9]\d)$/, "Two digits, 01–99."),
  subtitle: z.string().max(120),
  origin_label: z.string().max(80),
  world_label: z.string().max(80),
  headline: z.string().max(160),
  short_description: z.string().max(600),
  long_description: z.string().max(3000),
  tags: z.array(z.string().min(1).max(40)).max(12, "Up to 12 tags."),
  price: z.coerce.number<string | number>().min(0, "Price can't be negative.").max(9999.99),
  bg_color: hex,
  deep_color: hex,
  accent_color: hex,
  title_color: hex,
  is_active: z.boolean(),
});
type In = z.input<typeof schema>;
type Out = z.output<typeof schema>;

const EMPTY: In = {
  name: "",
  slug: "",
  number: "01",
  subtitle: "",
  origin_label: "",
  world_label: "",
  headline: "",
  short_description: "",
  long_description: "",
  tags: [],
  price: "0",
  bg_color: "#D9431E",
  deep_color: "#9E2A10",
  accent_color: "#F2A65A",
  title_color: "#FFF4E2",
  is_active: true,
};

const fromDish = (d: Dish): In => ({
  name: d.name,
  slug: d.slug,
  number: d.number,
  subtitle: d.subtitle,
  origin_label: d.origin_label,
  world_label: d.world_label,
  headline: d.headline,
  short_description: d.short_description,
  long_description: d.long_description,
  tags: d.tags,
  price: String(d.price),
  bg_color: d.bg_color,
  deep_color: d.deep_color,
  accent_color: d.accent_color,
  title_color: d.title_color,
  is_active: d.is_active,
});

function TagInput({ value, onChange, id }: { value: string[]; onChange: (v: string[]) => void; id: string }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const t = draft.trim().toUpperCase();
    if (t && !value.includes(t)) onChange([...value, t]);
    setDraft("");
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      add();
    } else if (e.key === "Backspace" && !draft && value.length) {
      onChange(value.slice(0, -1));
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-ink/15 bg-white p-2 focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/30">
      {value.map((t) => (
        <span key={t} className="inline-flex items-center gap-1 rounded-full bg-gold/25 py-1 pl-3 pr-1 font-mono text-[11px] tracking-[0.08em]">
          {t}
          <button type="button" onClick={() => onChange(value.filter((x) => x !== t))} aria-label={`Remove tag ${t}`} className="grid h-5 w-5 place-items-center rounded-full hover:bg-ink/10">
            ×
          </button>
        </span>
      ))}
      <input id={id} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKey} onBlur={add} placeholder={value.length ? "" : "Type a tag, press Enter"} className="min-w-32 flex-1 bg-transparent px-1 py-1 text-[15px] outline-none" />
    </div>
  );
}

function ColorField({ control, name, label }: { control: Control<In, unknown, Out>; name: "bg_color" | "deep_color" | "accent_color" | "title_color"; label: string }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field label={label} htmlFor={name} error={fieldState.error?.message}>
          <div className="flex items-center gap-2">
            <input type="color" aria-label={`${label} picker`} value={/^#[0-9a-f]{6}$/i.test(field.value) ? field.value : "#000000"} onChange={(e) => field.onChange(e.target.value.toUpperCase())} className="h-10 w-12 cursor-pointer rounded-lg border border-ink/15 bg-white p-1" />
            <Input id={name} value={field.value} onChange={(e) => field.onChange(e.target.value)} onBlur={field.onBlur} className="font-mono uppercase" maxLength={7} aria-invalid={!!fieldState.error} />
          </div>
        </Field>
      )}
    />
  );
}

function Preview({ control, dish }: { control: Control<In, unknown, Out>; dish?: Dish }) {
  const v = useWatch({ control });
  const ok = (c?: string) => (c && /^#[0-9a-f]{6}$/i.test(c) ? c : "#888888");
  const bg = ok(v.bg_color);
  const ink = inkFor(bg);
  const ratio = contrast(ink, bg);
  const img = dish ? thumbOf(dish) : undefined;
  const title = (v.name || "DISH").toUpperCase();
  const shadow = Array.from({ length: 6 }, (_, i) => `${(i + 1) * 0.008}em ${(i + 1) * 0.008}em 0 ${ok(v.deep_color)}`).join(",");
  return (
    <div className="space-y-4">
      <div className="relative aspect-video overflow-hidden rounded-2xl" style={{ background: `radial-gradient(120% 95% at 50% 35%, ${bg} 40%, ${ok(v.deep_color)} 100%)`, color: ink }}>
        <p className="absolute inset-x-0 top-[6%] text-center font-display text-[clamp(2rem,9vw,5.5rem)] leading-none" style={{ color: ok(v.title_color), textShadow: shadow }}>
          {title}
        </p>
        {img && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={small(img.url)} alt="" className="absolute bottom-[6%] left-1/2 w-[30%] -translate-x-1/2" style={{ transform: "translateX(-50%) perspective(400px) rotateX(55deg)" }} />
        )}
        <div className="absolute bottom-[8%] left-[4%] max-w-[34%]">
          <p className="font-mono text-[8px] uppercase tracking-[0.12em]">
            {v.number} —— {v.world_label || v.origin_label}
          </p>
          <p className="mt-1 font-serif text-sm leading-tight md:text-lg">{v.headline || "Headline"}</p>
          <span className="mt-2 inline-block rounded-full px-2 py-1 font-mono text-[7px] uppercase tracking-[0.12em]" style={{ background: ink, color: bg }}>
            Book a table
          </span>
        </div>
        <p className="absolute right-[4%] top-[42%] font-display text-2xl md:text-4xl">{v.price ? `€${v.price}` : ""}</p>
        <span className="absolute right-[4%] bottom-[8%] h-3 w-3 rounded-full" style={{ background: ok(v.accent_color) }} title="Accent colour" />
      </div>
      <div className="grid grid-cols-[1fr_1.2fr] items-center gap-4 overflow-hidden rounded-2xl p-4" style={{ background: bg, color: ink }}>
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={small(img.url)} alt="" className="w-full -translate-x-1/4" />
        ) : (
          <div className="aspect-square rounded-full border border-dashed border-current/40" />
        )}
        <div>
          <p className="font-display text-3xl leading-none" style={{ color: ok(v.title_color), textShadow: shadow }}>
            {title}
          </p>
          <p className="mt-1 font-serif text-sm italic">{v.subtitle || "Subtitle"}</p>
        </div>
      </div>
      <p className={`text-sm ${ratio >= 4.5 ? "text-[#2a6639]" : "text-[#8f1f18]"}`}>
        Body text will be {ink === "#FFF4E2" ? "cream" : "ink"} — contrast {ratio.toFixed(2)}:1{" "}
        {ratio >= 4.5 ? "(passes AA)" : "(below AA 4.5:1 for small text — try a darker or lighter background)"}
      </p>
    </div>
  );
}

type Tab = "details" | "colors" | "images" | "ingredients" | "floating";

export default function DishEditor({ dish }: { dish?: Dish }) {
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>((params.get("tab") as Tab) || "details");
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [slugTouched, setSlugTouched] = useState(!!dish);
  const form = useForm<In, unknown, Out>({ resolver: zodResolver(schema), defaultValues: dish ? fromDish(dish) : EMPTY });
  const { register, control, handleSubmit, formState, setValue, reset, setError } = form;
  const dirty = formState.isDirty;

  // Warn before leaving the page with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const save = useMutation({
    mutationFn: (v: Out) => (dish ? api<Dish>(`/api/admin/dishes/${dish.id}`, { method: "PUT", json: v }) : api<Dish>("/api/admin/dishes", { method: "POST", json: v })),
    onSuccess: (d) => {
      qc.setQueryData(["dish", d.id], d);
      qc.invalidateQueries({ queryKey: ["dishes"] });
      reset(fromDish(d));
      if (dish) toast.success("Dish saved — the site updates in a few seconds");
      else {
        toast.success("Dish created — now add its images");
        router.replace(`/admin/dishes/${d.id}?tab=images`);
      }
    },
    onError: (e) => {
      if (e instanceof ApiErr) e.details.forEach((x) => setError(x.field as keyof In, { message: x.message }));
      toast.error(errorMessage(e));
    },
  });

  const remove = useMutation({
    mutationFn: () => api(`/api/admin/dishes/${dish!.id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Dish deleted, images removed");
      qc.invalidateQueries({ queryKey: ["dishes"] });
      router.replace("/admin/dishes");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const name = register("name", {
    onChange: (e) => {
      if (!slugTouched) setValue("slug", slugify(e.target.value), { shouldDirty: true });
    },
  });
  const err = formState.errors;

  return (
    <>
      <PageHeader title={dish ? `${dish.number} ${dish.name}` : "New dish"}>
        {dish && (
          <Button variant="ghost" className="text-[#B3261E]" onClick={() => setConfirmDelete(true)}>
            Delete
          </Button>
        )}
        <Button onClick={() => (dirty ? setConfirmLeave(true) : router.push("/admin/dishes"))}>Cancel</Button>
        <Button variant="primary" disabled={save.isPending || (!!dish && !dirty)} onClick={handleSubmit((v) => save.mutate(v), () => setTab((t) => (t === "colors" && (err.bg_color || err.deep_color) ? "colors" : "details")))}>
          {save.isPending && <Spinner />} {dish ? "Save" : "Create dish"}
        </Button>
      </PageHeader>
      {dirty && <p className="-mt-3 mb-4 text-sm text-[#6b5210]">You have unsaved changes.</p>}

      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "details", label: "Details" },
          { id: "colors", label: "Colors" },
          { id: "images", label: "Images", disabled: !dish },
          { id: "ingredients", label: "Ingredients", disabled: !dish },
          { id: "floating", label: "Floating items", disabled: !dish },
        ]}
      />
      {!dish && <p className="-mt-3 mb-5 text-sm text-ink/55">Create the dish first — images, ingredients and floating items unlock after that.</p>}

      <form onSubmit={(e) => e.preventDefault()} noValidate className={tab === "details" ? "" : "hidden"}>
        <Card className="grid gap-5 md:grid-cols-2">
          <Field label="Name" htmlFor="name" error={err.name?.message}>
            <Input id="name" {...name} className="uppercase" aria-invalid={!!err.name} />
          </Field>
          <Field label="Slug" htmlFor="slug" error={err.slug?.message} hint="Used in the page URL. Fills itself from the name.">
            <Input id="slug" {...register("slug", { onChange: () => setSlugTouched(true) })} className="font-mono" aria-invalid={!!err.slug} />
          </Field>
          <Field label="Number" htmlFor="number" error={err.number?.message}>
            <Input id="number" {...register("number")} inputMode="numeric" maxLength={2} aria-invalid={!!err.number} />
          </Field>
          <Field label="Price" htmlFor="price" error={err.price?.message}>
            <Input id="price" type="number" step="0.5" min="0" {...register("price")} aria-invalid={!!err.price} />
          </Field>
          <Field label="Subtitle" htmlFor="subtitle" hint="e.g. Spaghetti al Pomodoro">
            <Input id="subtitle" {...register("subtitle")} />
          </Field>
          <Field label="Origin label" htmlFor="origin_label" hint="e.g. San Marzano">
            <Input id="origin_label" {...register("origin_label")} />
          </Field>
          <Field label="World label" htmlFor="world_label" hint="Hero label, e.g. IL MONDO · SIGNATURE WORLD" className="md:col-span-2">
            <Input id="world_label" {...register("world_label")} />
          </Field>
          <Field label="Headline" htmlFor="headline" className="md:col-span-2">
            <Input id="headline" {...register("headline")} />
          </Field>
          <Field label="Short description" htmlFor="short_description" hint="One line for cards and lists." className="md:col-span-2">
            <Textarea id="short_description" rows={2} {...register("short_description")} />
          </Field>
          <Field label="Long description" htmlFor="long_description" hint="25–35 words read best on the hero and panels." className="md:col-span-2">
            <Textarea id="long_description" rows={4} {...register("long_description")} />
          </Field>
          <Field label="Tags" htmlFor="tags" error={err.tags?.message} className="md:col-span-2">
            <Controller control={control} name="tags" render={({ field }) => <TagInput id="tags" value={field.value} onChange={field.onChange} />} />
          </Field>
          <div className="flex items-center gap-3">
            <Controller control={control} name="is_active" render={({ field }) => <Toggle checked={field.value} onChange={field.onChange} label="Visible on the website" />} />
            <span className="text-[15px]">Visible on the website</span>
          </div>
        </Card>
      </form>

      <div className={tab === "colors" ? "grid gap-6 lg:grid-cols-[320px_1fr]" : "hidden"}>
        <Card className="space-y-4">
          <ColorField control={control} name="bg_color" label="Background" />
          <ColorField control={control} name="deep_color" label="Deep (vignette & 3D edge)" />
          <ColorField control={control} name="accent_color" label="Accent" />
          <ColorField control={control} name="title_color" label="Title" />
        </Card>
        <Card>
          <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.12em] text-ink/55">Live preview</p>
          <Preview control={control} dish={dish} />
        </Card>
      </div>

      {dish && tab === "images" && <ImagesTab dish={dish} />}
      {dish && tab === "ingredients" && <IngredientsTab dish={dish} />}
      {dish && tab === "floating" && <FloatingTab dish={dish} />}

      <Dialog open={confirmLeave} onClose={() => setConfirmLeave(false)} title="Discard changes?">
        <p className="text-ink/70">Your edits to this dish haven&apos;t been saved.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button onClick={() => setConfirmLeave(false)}>Keep editing</Button>
          <Button variant="danger" onClick={() => router.push("/admin/dishes")}>
            Discard
          </Button>
        </div>
      </Dialog>
      {dish && (
        <ConfirmDialog
          open={confirmDelete}
          onClose={() => setConfirmDelete(false)}
          onConfirm={() => remove.mutate()}
          busy={remove.isPending}
          title={`Delete ${dish.name}?`}
          body="This removes the dish, its ingredients, floating items and all of its image files."
          requireText={dish.name}
        />
      )}
    </>
  );
}
