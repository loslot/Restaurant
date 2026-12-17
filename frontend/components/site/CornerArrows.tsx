"use client";

import { useIsMobile } from "@/lib/hooks";
import { useSite } from "./SiteExperience";

const SECTIONS = ["top", "sala", "menu", "tavola", "visit", "reserve"];

export function ArrowIcon({ dir }: { dir: "left" | "right" }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path d={dir === "left" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

/** Fixed ‹ › buttons: previous/next dish on desktop, previous/next section on phones. */
export default function CornerArrows() {
  const { next, prev, scrollTo } = useSite();
  const mobile = useIsMobile();

  const section = (dir: 1 | -1) => {
    const mid = window.innerHeight / 2;
    const els = SECTIONS.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    let current = 0;
    els.forEach((el, i) => {
      if (el.getBoundingClientRect().top <= mid) current = i;
    });
    const target = els[Math.min(els.length - 1, Math.max(0, current + dir))];
    if (target) scrollTo(target);
  };

  const cls =
    "grid h-11 w-11 place-items-center rounded-full border border-current bg-[color-mix(in_srgb,var(--dish-bg)_70%,transparent)] text-[var(--dish-ink)] backdrop-blur-md transition-transform duration-300 hover:scale-105";
  return (
    <div data-intro className="fixed bottom-4 right-4 z-40 flex gap-2 md:bottom-6 md:right-6" role="group" aria-label={mobile ? "Section navigation" : "Dish navigation"}>
      <button type="button" className={cls} onClick={() => (mobile ? section(-1) : prev())} aria-label={mobile ? "Previous section" : "Previous dish"}>
        <ArrowIcon dir="left" />
      </button>
      <button type="button" className={cls} onClick={() => (mobile ? section(1) : next())} aria-label={mobile ? "Next section" : "Next dish"}>
        <ArrowIcon dir="right" />
      </button>
    </div>
  );
}
