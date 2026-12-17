import type { Dish } from "@/lib/types";

export const statusTone = { pending: "gold", confirmed: "green", cancelled: "red" } as const;

export const slugify = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

export const thumbOf = (d: Dish) =>
  d.images.find((i) => i.kind === "top_view") ?? d.images.find((i) => i.kind === "hero_plate") ?? d.images[0];

/** Point at a smaller stored variant for thumbnails. */
export const small = (url?: string | null) => url?.replace(/-\d+\.webp$/, "-480.webp") ?? "";
