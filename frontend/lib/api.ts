import "server-only";
import type { Dish, PublicSite } from "./types";

const API = process.env.API_INTERNAL_URL ?? "http://localhost:8000";

// Production caches API responses until the API's revalidation webhook invalidates the tag.
// `next dev` usually isn't the webhook's target, so it always fetches fresh data instead.
const DEV = process.env.NODE_ENV === "development";

async function get<T>(path: string, tags: string[]): Promise<T> {
  const res = await fetch(`${API}${path}`, DEV ? { cache: "no-store" } : { cache: "force-cache", next: { tags, revalidate: 3600 } });
  if (!res.ok) throw new Error(`API ${path} responded ${res.status}`);
  return res.json() as Promise<T>;
}

export const getSite = () => get<PublicSite>("/api/site", ["site"]);
export const getDishes = () => get<Dish[]>("/api/dishes", ["dishes"]);
