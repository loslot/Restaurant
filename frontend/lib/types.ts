export type ImageKind = "hero_plate" | "top_view" | "panel_plate" | "floating";
export type ReservationStatus = "pending" | "confirmed" | "cancelled";

export type DishImage = {
  id: number;
  kind: ImageKind;
  url: string;
  width: number;
  height: number;
  alt: string;
  sort_order: number;
  has_alpha: boolean;
  blur_data_url: string | null;
};

export type Ingredient = { id: number; dish_id: number; name: string; icon_url: string | null; sort_order: number };

export type FloatingItem = {
  id: number;
  dish_id: number | null;
  image_url: string | null;
  x_pct: number;
  y_pct: number;
  depth: number;
  blur_px: number;
  size_vw: number;
  rotation: number;
};

export type Dish = {
  id: number;
  slug: string;
  number: string;
  name: string;
  subtitle: string;
  origin_label: string;
  world_label: string;
  headline: string;
  short_description: string;
  long_description: string;
  tags: string[];
  price: number;
  bg_color: string;
  deep_color: string;
  accent_color: string;
  title_color: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  images: DishImage[];
  ingredients: Ingredient[];
  floating_items: FloatingItem[];
};

export type HoursRow = { days: string; hours: string };
export type StatRow = { value: string; label: string };
export type SocialLink = { label: string; url: string };

export type SiteSettings = {
  restaurant_name: string;
  tagline: string;
  logo_url: string | null;
  address: string;
  phone: string;
  email: string;
  opening_hours: HoursRow[];
  stats: StatRow[];
  sections: Record<string, Record<string, string>>;
  social_links: SocialLink[];
  currency_symbol: string;
  updated_at: string;
};

export type PublicSite = SiteSettings & { global_floating_items: FloatingItem[] };

export type Reservation = {
  id: number;
  name: string;
  phone: string;
  email: string;
  date: string;
  time: string;
  guests: number;
  note: string;
  status: ReservationStatus;
  created_at: string;
};

export type ApiError = { error: { code: string; message: string; details?: { field: string; message: string }[] } };

/** First image of a kind, falling back to other plate shots so a dish never renders empty. */
export function imageOf(dish: Dish, kind: ImageKind): DishImage | undefined {
  const order: ImageKind[] = [kind, "hero_plate", "top_view", "panel_plate"];
  for (const k of order) {
    const found = dish.images.find((i) => i.kind === k);
    if (found) return found;
  }
  return undefined;
}

/** Section text with a fallback so an empty settings row never breaks the layout. */
export function text(site: SiteSettings, section: string, key: string, fallback = ""): string {
  return site.sections?.[section]?.[key] || fallback;
}
