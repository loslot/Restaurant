"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { small } from "@/components/admin/format";
import { uploadAsset } from "@/components/admin/IngredientsTab";
import { Button, Card, Field, Input, PageHeader, Progress, Skeleton, Spinner, Textarea } from "@/components/admin/ui";
import { api, ApiErr, errorMessage } from "@/lib/admin-api";
import type { SiteSettings } from "@/lib/types";

type Form = Omit<SiteSettings, "updated_at">;

const SECTION_LABELS: Record<string, string> = {
  hero: "Hero",
  intro: "Intro — Six plates",
  panels: "Dish panels",
  tavola: "La tavola",
  visit: "Visit",
  reservation: "Reservation",
};

function ImageField({ label, value, onChange }: { label: string; value: string | null; onChange: (url: string | null) => void }) {
  const [pct, setPct] = useState<number | null>(null);
  const id = label.replace(/\W+/g, "-").toLowerCase();
  return (
    <div>
      <p className="mb-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink/60">{label}</p>
      <div className="flex items-center gap-3">
        <span className="grid h-14 w-14 place-items-center overflow-hidden rounded-xl border border-ink/10 bg-paper">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {value ? <img src={small(value)} alt="" className="h-full w-full object-contain" /> : <span className="text-xs text-ink/40">none</span>}
        </span>
        <label htmlFor={id} className="inline-flex h-8 cursor-pointer items-center rounded-full border border-ink/15 bg-white px-3 font-mono text-[11px] uppercase tracking-[0.12em] hover:border-ink/40">
          Upload
        </label>
        <input
          id={id}
          type="file"
          accept="image/png,image/webp,image/jpeg"
          className="sr-only"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            setPct(0);
            try {
              onChange((await uploadAsset(f, setPct)).url);
              toast.success("Image uploaded — save to publish");
            } catch (err) {
              toast.error(errorMessage(err));
            } finally {
              setPct(null);
            }
          }}
        />
        {value && (
          <Button size="sm" variant="ghost" onClick={() => onChange(null)}>
            Remove
          </Button>
        )}
      </div>
      {pct !== null && <Progress value={pct} label={label} />}
    </div>
  );
}

export default function SettingsPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["settings"], queryFn: () => api<SiteSettings>("/api/admin/settings") });
  const [form, setForm] = useState<Form | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (q.data && !dirty) {
      const { updated_at: _, ...rest } = q.data;
      setForm(rest);
    }
  }, [q.data, dirty]);

  const save = useMutation({
    mutationFn: (body: Form) => api<SiteSettings>("/api/admin/settings", { method: "PUT", json: body }),
    onSuccess: (s) => {
      qc.setQueryData(["settings"], s);
      setDirty(false);
      toast.success("Settings saved — the site updates in a few seconds");
    },
    onError: (e) => {
      const detail = e instanceof ApiErr && e.details[0] ? ` (${e.details[0].field}: ${e.details[0].message})` : "";
      toast.error(errorMessage(e) + detail);
    },
  });

  if (!form) return <Skeleton className="h-96" />;
  const update = (patch: Partial<Form>) => {
    setForm((f) => (f ? { ...f, ...patch } : f));
    setDirty(true);
  };
  const setSection = (sec: string, key: string, value: string) => update({ sections: { ...form.sections, [sec]: { ...form.sections[sec], [key]: value } } });
  const stats = [0, 1, 2, 3].map((i) => form.stats[i] ?? { value: "", label: "" });

  return (
    <>
      <PageHeader title="Site settings">
        {dirty && <span className="text-sm text-[#6b5210]">Unsaved changes</span>}
        <Button variant="primary" disabled={!dirty || save.isPending} onClick={() => save.mutate({ ...form, stats: stats.filter((s) => s.value || s.label) })}>
          {save.isPending && <Spinner />} Save
        </Button>
      </PageHeader>

      <div className="space-y-5">
        <Card className="grid gap-5 md:grid-cols-2">
          <h2 className="font-serif text-2xl md:col-span-2">Restaurant</h2>
          <Field label="Restaurant name" htmlFor="s-name">
            <Input id="s-name" value={form.restaurant_name} onChange={(e) => update({ restaurant_name: e.target.value })} />
          </Field>
          <Field label="Currency symbol" htmlFor="s-cur">
            <Input id="s-cur" value={form.currency_symbol} maxLength={8} onChange={(e) => update({ currency_symbol: e.target.value })} />
          </Field>
          <Field label="Tagline" htmlFor="s-tag" className="md:col-span-2">
            <Input id="s-tag" value={form.tagline} onChange={(e) => update({ tagline: e.target.value })} />
          </Field>
          <ImageField label="Logo" value={form.logo_url} onChange={(logo_url) => update({ logo_url })} />
          <div />
          <Field label="Address" htmlFor="s-addr" className="md:col-span-2">
            <Input id="s-addr" value={form.address} onChange={(e) => update({ address: e.target.value })} />
          </Field>
          <Field label="Phone" htmlFor="s-phone">
            <Input id="s-phone" value={form.phone} onChange={(e) => update({ phone: e.target.value })} />
          </Field>
          <Field label="Email" htmlFor="s-email">
            <Input id="s-email" type="email" value={form.email} onChange={(e) => update({ email: e.target.value })} />
          </Field>
        </Card>

        <Card>
          <h2 className="font-serif text-2xl">Opening hours</h2>
          <div className="mt-4 space-y-2">
            {form.opening_hours.map((h, i) => (
              <div key={i} className="flex flex-wrap gap-2">
                <Input aria-label="Days" placeholder="Tue – Fri" value={h.days} className="w-40" onChange={(e) => update({ opening_hours: form.opening_hours.map((x, j) => (j === i ? { ...x, days: e.target.value } : x)) })} />
                <Input aria-label="Hours" placeholder="12:00 – 22:00" value={h.hours} className="min-w-48 flex-1" onChange={(e) => update({ opening_hours: form.opening_hours.map((x, j) => (j === i ? { ...x, hours: e.target.value } : x)) })} />
                <Button variant="ghost" aria-label={`Remove ${h.days || "row"}`} onClick={() => update({ opening_hours: form.opening_hours.filter((_, j) => j !== i) })}>
                  ✕
                </Button>
              </div>
            ))}
          </div>
          <Button size="sm" className="mt-3" onClick={() => update({ opening_hours: [...form.opening_hours, { days: "", hours: "" }] })}>
            + Add row
          </Button>
        </Card>

        <Card>
          <h2 className="font-serif text-2xl">Stats</h2>
          <p className="mt-1 text-sm text-ink/55">Shown in La tavola. Numbers count up on scroll (e.g. 7am, 42kg).</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {stats.map((s, i) => (
              <div key={i} className="flex gap-2">
                <Input aria-label={`Stat ${i + 1} value`} placeholder="42kg" value={s.value} className="w-28" onChange={(e) => update({ stats: stats.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })} />
                <Input aria-label={`Stat ${i + 1} label`} placeholder="Of pasta made by hand each day" value={s.label} onChange={(e) => update({ stats: stats.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
              </div>
            ))}
          </div>
        </Card>

        {Object.entries(SECTION_LABELS).map(([sec, title]) => (
          <Card key={sec}>
            <h2 className="font-serif text-2xl">{title}</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {Object.entries(form.sections[sec] ?? {}).map(([key, value]) =>
                key.includes("image") ? (
                  <ImageField key={key} label={key.replace(/_/g, " ")} value={value || null} onChange={(url) => setSection(sec, key, url ?? "")} />
                ) : (
                  <Field key={key} label={key.replace(/_/g, " ")} htmlFor={`${sec}-${key}`} className={value.length > 60 ? "md:col-span-2" : ""}>
                    {value.length > 60 ? (
                      <Textarea id={`${sec}-${key}`} rows={3} value={value} onChange={(e) => setSection(sec, key, e.target.value)} />
                    ) : (
                      <Input id={`${sec}-${key}`} value={value} onChange={(e) => setSection(sec, key, e.target.value)} />
                    )}
                  </Field>
                ),
              )}
            </div>
          </Card>
        ))}

        <Card>
          <h2 className="font-serif text-2xl">Social links</h2>
          <div className="mt-4 space-y-2">
            {form.social_links.map((s, i) => (
              <div key={i} className="flex flex-wrap gap-2">
                <Input aria-label="Network" placeholder="Instagram" value={s.label} className="w-40" onChange={(e) => update({ social_links: form.social_links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
                <Input aria-label="URL" placeholder="https://…" value={s.url} className="min-w-48 flex-1" onChange={(e) => update({ social_links: form.social_links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })} />
                <Button variant="ghost" aria-label={`Remove ${s.label || "link"}`} onClick={() => update({ social_links: form.social_links.filter((_, j) => j !== i) })}>
                  ✕
                </Button>
              </div>
            ))}
          </div>
          <Button size="sm" className="mt-3" onClick={() => update({ social_links: [...form.social_links, { label: "", url: "" }] })}>
            + Add link
          </Button>
        </Card>
      </div>
    </>
  );
}
