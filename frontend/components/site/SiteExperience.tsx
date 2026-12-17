"use client";

import Lenis from "lenis";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { inkFor } from "@/lib/color";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { prefersReducedMotion, useReducedMotion } from "@/lib/hooks";
import type { Dish, PublicSite } from "@/lib/types";
import CornerArrows from "./CornerArrows";
import CustomCursor from "./CustomCursor";
import DishPanels from "./DishPanels";
import Hero from "./Hero";
import Intro from "./Intro";
import LaTavola from "./LaTavola";
import Nav from "./Nav";
import PageTransition, { type PageTransitionHandle } from "./PageTransition";
import Reservation from "./Reservation";
import Visit from "./Visit";

type Ctx = {
  site: PublicSite;
  dishes: Dish[];
  active: number;
  dish: Dish;
  ink: string;
  setActive: (i: number) => void;
  next: () => void;
  prev: () => void;
  /** Circle-wipe to the reservation form; optionally pre-fill the note with a dish. */
  reserve: (from?: HTMLElement | null, dish?: Dish) => void;
  /** Smooth-scroll to an element/selector (Lenis aware). */
  scrollTo: (target: string | HTMLElement, opts?: { immediate?: boolean }) => void;
  prefill: { dish: Dish; at: number } | null;
  money: (n: number) => string;
  reduced: boolean;
};

const C = createContext<Ctx | null>(null);
export function useSite() {
  const ctx = useContext(C);
  if (!ctx) throw new Error("useSite must be used inside <SiteExperience>");
  return ctx;
}

export default function SiteExperience({ site, dishes }: { site: PublicSite; dishes: Dish[] }) {
  const [active, setActiveRaw] = useState(0);
  const [prefill, setPrefill] = useState<Ctx["prefill"]>(null);
  const reduced = useReducedMotion();
  const lenis = useRef<Lenis | null>(null);
  const wipe = useRef<PageTransitionHandle>(null);
  const busy = useRef(false);
  const n = dishes.length;
  const wrap = useCallback((i: number) => ((i % n) + n) % n, [n]);
  const dish = dishes[active];
  const ink = inkFor(dish.bg_color);

  const setActive = useCallback((i: number) => setActiveRaw(wrap(i)), [wrap]);
  const next = useCallback(() => setActiveRaw((i) => wrap(i + 1)), [wrap]);
  const prev = useCallback(() => setActiveRaw((i) => wrap(i - 1)), [wrap]);

  // Theme variables follow the active dish (crossfaded via @property transitions).
  useEffect(() => {
    const s = document.documentElement.style;
    s.setProperty("--dish-bg", dish.bg_color);
    s.setProperty("--dish-deep", dish.deep_color);
    s.setProperty("--dish-ink", ink);
    s.setProperty("--dish-title", dish.title_color);
  }, [dish, ink]);

  // Lenis smooth scrolling, driven by GSAP's ticker so ScrollTrigger stays in sync.
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const l = new Lenis({ lerp: 0.1 });
    lenis.current = l;
    l.on("scroll", ScrollTrigger.update);
    const tick = (t: number) => l.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      l.destroy();
      lenis.current = null;
    };
  }, []);

  const scrollTo = useCallback<Ctx["scrollTo"]>((target, opts) => {
    const el = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
    if (!el) return;
    if (lenis.current) lenis.current.scrollTo(el, { immediate: opts?.immediate, duration: 1.4 });
    else el.scrollIntoView({ behavior: opts?.immediate || prefersReducedMotion() ? "auto" : "smooth" });
  }, []);

  const reserve = useCallback<Ctx["reserve"]>(
    async (from, withDish) => {
      if (busy.current) return;
      busy.current = true;
      if (withDish) setPrefill({ dish: withDish, at: Date.now() });
      const target = document.getElementById("reserve");
      if (!prefersReducedMotion() && wipe.current && target) {
        const r = from?.getBoundingClientRect();
        await wipe.current.cover(r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 });
        scrollTo(target, { immediate: true });
        await new Promise((res) => requestAnimationFrame(() => res(null)));
        await wipe.current.reveal();
      } else if (target) {
        scrollTo(target, { immediate: true });
      }
      document.getElementById("reserve-name")?.focus({ preventScroll: true });
      busy.current = false;
    },
    [scrollTo],
  );

  // ←/→ switch dishes (not while typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable='true']")) return;
      e.preventDefault();
      const dir = e.key === "ArrowRight" ? 1 : -1;
      setActiveRaw((i) => {
        const nxt = wrap(i + dir);
        if (t?.closest("[role='tablist']")) {
          requestAnimationFrame(() => document.getElementById(`dish-tab-${dishes[nxt].slug}`)?.focus());
        }
        return nxt;
      });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [wrap, dishes]);

  const money = useCallback(
    (v: number) => `${site.currency_symbol}${Number.isInteger(v) ? v : v.toFixed(2)}`,
    [site.currency_symbol],
  );

  const value = useMemo<Ctx>(
    () => ({ site, dishes, active, dish, ink, setActive, next, prev, reserve, scrollTo, prefill, money, reduced }),
    [site, dishes, active, dish, ink, setActive, next, prev, reserve, scrollTo, prefill, money, reduced],
  );

  return (
    <C.Provider value={value}>
      <a href="#main" className="sr-only-focusable fixed left-4 top-4 z-[200] rounded-full bg-cream px-5 py-3 label text-ink">
        Skip to content
      </a>
      <CustomCursor />
      <Nav />
      <main id="main">
        <Hero />
        <Intro />
        <DishPanels />
        <LaTavola />
        <Visit />
        <Reservation />
      </main>
      <CornerArrows />
      <PageTransition ref={wipe} />
    </C.Provider>
  );
}
