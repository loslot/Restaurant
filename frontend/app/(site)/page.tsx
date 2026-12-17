import type { Metadata } from "next";
import { connection } from "next/server";
import SiteExperience from "@/components/site/SiteExperience";
import { getDishes, getSite } from "@/lib/api";

export async function generateMetadata(): Promise<Metadata> {
  try {
    const site = await getSite();
    return { title: `${site.restaurant_name} — ${site.tagline}`, description: site.sections?.intro?.body ?? site.tagline };
  } catch {
    return { title: "Restaurant" };
  }
}

export default async function Home() {
  await connection(); // render per request; the API data itself is cached by tag
  const [site, dishes] = await Promise.all([getSite(), getDishes()]);
  if (dishes.length === 0) {
    return (
      <main className="grid min-h-svh place-items-center bg-night p-10 text-center text-cream">
        <div>
          <h1 className="font-display text-6xl uppercase">{site.restaurant_name}</h1>
          <p className="label mt-4">The menu is being written. Come back soon.</p>
        </div>
      </main>
    );
  }
  return <SiteExperience site={site} dishes={dishes} />;
}
