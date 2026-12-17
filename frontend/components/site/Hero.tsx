"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { inkFor } from "@/lib/color";
import { gsap, useGSAP } from "@/lib/gsap";
import { prefersReducedMotion, useFinePointer } from "@/lib/hooks";
import { text, type Dish, type FloatingItem } from "@/lib/types";
import DishBoard from "./DishBoard";
import MagneticButton from "./MagneticButton";
import SmartImage from "./SmartImage";
import { useSite } from "./SiteExperience";

const useIso = typeof window !== "undefined" ? useLayoutEffect : useEffect;
const titleSize = (name: string) =>
  `min(22vw, ${(90 / (Math.max(name.length, 3) * 0.56)).toFixed(2)}vw)`;
const SWAP = "[data-letter], [data-swap], [data-pop], [data-hero-plate]";

function Floating({ items }: { items: FloatingItem[] }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 z-40 h-[118vw] md:h-[100vw] xl:inset-0 xl:h-auto"
    >
      {items.map((f, i) => (
        <div
          key={f.id}
          data-depth={f.depth}
          className={`absolute ${f.depth >= 0.9 || f.size_vw < 3.5 ? "hidden xl:block" : ""}`}
          style={{
            left: `${f.x_pct}%`,
            top: `${f.y_pct}%`,
            width: `max(${f.size_vw}vw, ${f.size_vw * 9}px)`,
          }}
        >
          <div data-pop data-intro>
            <div
              className="bob"
              style={
                {
                  "--dur": `${3 + (i % 3)}s`,
                  "--delay": `${-i * 0.7}s`,
                  "--tilt": `${f.rotation}deg`,
                  filter: f.blur_px ? `blur(${f.blur_px}px)` : undefined,
                } as React.CSSProperties
              }
            >
              <SmartImage
                src={f.image_url}
                width={240}
                height={240}
                alt=""
                sizes="14vw"
                className="h-auto w-full object-contain drop-shadow-[0_18px_18px_rgba(0,0,0,0.28)]"
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function Tabs({
  dishes,
  active,
  onSelect,
}: {
  dishes: Dish[];
  active: number;
  onSelect: (i: number) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Signature dishes"
      className="no-scrollbar flex snap-x snap-mandatory gap-1 overflow-x-auto px-5 md:px-10 xl:justify-center xl:overflow-visible xl:px-0"
    >
      {dishes.map((d, i) => {
        const sel = i === active;
        return (
          <button
            key={d.id}
            id={`dish-tab-${d.slug}`}
            role="tab"
            type="button"
            aria-selected={sel}
            aria-controls="dish-panel"
            tabIndex={sel ? 0 : -1}
            onClick={() => onSelect(i)}
            className={`label group relative shrink-0 snap-start px-3 pb-2 pt-4 transition-opacity duration-300 ${sel ? "opacity-100" : "opacity-70 hover:opacity-100"}`}
          >
            <span
              aria-hidden="true"
              className={`absolute inset-x-3 top-0 h-[2px] origin-left bg-current transition-transform duration-500 ease-out-expo ${sel ? "scale-x-100" : "scale-x-0 group-hover:scale-x-30"}`}
            />
            <span className="mr-2 opacity-70">{d.number}</span>
            {d.name}
          </button>
        );
      })}
    </div>
  );
}

export default function Hero() {
  const {
    site,
    dishes,
    active,
    dish,
    setActive,
    reserve,
    scrollTo,
    money,
    reduced,
  } = useSite();
  const fine = useFinePointer();
  const root = useRef<HTMLElement>(null);
  const plateLayer = useRef<HTMLDivElement>(null);
  const boardLayer = useRef<HTMLDivElement>(null);
  const boardStage = useRef<HTMLDivElement>(null);
  const titleWrap = useRef<HTMLDivElement>(null);
  const priceRef = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState({ index: active, swap: 0 });
  const swapTl = useRef<gsap.core.Timeline | null>(null);
  const s = dishes[shown.index];
  const ink = inkFor(s.bg_color);
  const floats = [...s.floating_items, ...site.global_floating_items];

  /* ------------------------------------------------------------- load intro */
  useGSAP(
    () => {
      const html = document.documentElement;
      const done = () => html.classList.remove("intro");
      if (prefersReducedMotion()) return done();
      gsap
        .timeline({ delay: 0.2, onComplete: done })
        .fromTo(
          "[data-letter]",
          { yPercent: 115, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 1.1,
            ease: "expo.out",
            stagger: 0.05,
          },
          0.5,
        )
        .fromTo(
          "[data-pop]",
          { scale: 0, opacity: 0 },
          {
            scale: 1,
            opacity: 1,
            duration: 0.9,
            ease: "back.out(2)",
            stagger: 0.06,
          },
          1,
        )
        .fromTo(
          "[data-intro]:not([data-letter]):not([data-pop])",
          { y: 14, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.8,
            ease: "power3.out",
            stagger: 0.03,
          },
          1.4,
        )
        .fromTo(
          document.querySelectorAll(
            "header [data-intro], body > [data-intro], main ~ [data-intro]",
          ),
          { opacity: 0 },
          { opacity: 1, duration: 0.8 },
          1.6,
        );
    },
    { scope: root, dependencies: [] },
  );

  /* ------------------------------------------------------ dish change: out */
  useEffect(() => {
    if (active === shown.index && !swapTl.current) return;
    const q = gsap.utils.selector(root);
    swapTl.current?.kill();
    const finish = () => {
      swapTl.current = null;
      setShown((v) => ({ index: active, swap: v.swap + 1 }));
    };
    if (reduced) {
      swapTl.current = gsap
        .timeline({ onComplete: finish })
        .to(q(SWAP), { opacity: 0, duration: 0.2 });
      return;
    }
    swapTl.current = gsap
      .timeline({ onComplete: finish })
      .to(
        q("[data-letter]"),
        {
          yPercent: -115,
          opacity: 0,
          duration: 0.32,
          ease: "power2.in",
          stagger: 0.025,
        },
        0,
      )
      .to(
        q("[data-swap]"),
        {
          clipPath: "inset(0% 0% 100% 0%)",
          y: -10,
          duration: 0.3,
          ease: "power2.in",
          stagger: 0.015,
        },
        0,
      )
      .to(
        q("[data-pop]"),
        {
          scale: 0,
          opacity: 0,
          duration: 0.3,
          ease: "back.in(2)",
          stagger: 0.02,
        },
        0,
      )
      .to(
        q("[data-hero-plate]"),
        {
          scale: 0.82,
          rotation: -50,
          opacity: 0,
          duration: 0.34,
          ease: "power2.in",
        },
        0,
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  /* ------------------------------------------------------- dish change: in */
  const lastPrice = useRef(dishes[0].price);
  useIso(() => {
    const q = gsap.utils.selector(root);
    const from = lastPrice.current;
    lastPrice.current = s.price;
    if (shown.swap === 0) return;
    if (reduced) {
      gsap.to(q(SWAP), { opacity: 1, duration: 0.3 });
      return;
    }
    const counter = { v: from };
    const tl = gsap
      .timeline()
      .fromTo(
        q("[data-letter]"),
        { yPercent: 115, opacity: 0 },
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.7,
          ease: "expo.out",
          stagger: 0.04,
        },
        0,
      )
      .fromTo(
        q("[data-hero-plate]"),
        { scale: 0.82, rotation: 50, opacity: 0 },
        {
          scale: 1,
          rotation: 0,
          opacity: 1,
          duration: 0.8,
          ease: "back.out(1.6)",
        },
        0,
      )
      .fromTo(
        q("[data-swap]"),
        { clipPath: "inset(0% 0% 100% 0%)", y: 18 },
        {
          clipPath: "inset(0% 0% 0% 0%)",
          y: 0,
          duration: 0.7,
          ease: "expo.out",
          stagger: 0.05,
        },
        0.08,
      )
      .fromTo(
        q("[data-pop]"),
        { scale: 0, opacity: 0 },
        {
          scale: 1,
          opacity: 1,
          duration: 0.7,
          ease: "back.out(2.4)",
          stagger: 0.04,
        },
        0.1,
      )
      .to(
        counter,
        {
          v: s.price,
          duration: 0.8,
          ease: "power2.out",
          onUpdate: () => {
            if (priceRef.current)
              priceRef.current.textContent = money(Math.round(counter.v));
          },
          onComplete: () => {
            if (priceRef.current) priceRef.current.textContent = money(s.price);
          },
        },
        0.1,
      );
    return () => {
      tl.kill();
    };
  }, [shown]);

  /* --------------------------------------------------------- mouse parallax */
  useGSAP(
    () => {
      if (!fine || reduced) return;
      const movers = gsap.utils
        .toArray<HTMLElement>("[data-depth]", root.current)
        .map((el) => ({
          d: Number(el.dataset.depth),
          x: gsap.quickTo(el, "x", { duration: 1.1, ease: "power3.out" }),
          y: gsap.quickTo(el, "y", { duration: 1.1, ease: "power3.out" }),
        }));
      const onMove = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        const nx = (e.clientX / innerWidth) * 2 - 1;
        const ny = (e.clientY / innerHeight) * 2 - 1;
        for (const m of movers) {
          m.x(-nx * 24 * m.d);
          m.y(-ny * 24 * m.d);
        }
      };
      window.addEventListener("pointermove", onMove);
      return () => window.removeEventListener("pointermove", onMove);
    },
    {
      scope: root,
      dependencies: [fine, reduced, shown.index],
      revertOnUpdate: true,
    },
  );

  /* --------------------------------------------------------- scroll out */
  // Plate and board are separate sibling layers (so the title can sit between them);
  // they get the identical scale/lift, pivoting on the board's centre, so they stay aligned.
  // Parallax owns x/y on these layers; the scroll-out only uses scale/yPercent.
  useGSAP(
    () => {
      if (reduced) return;
      const st = {
        trigger: root.current,
        start: "top top",
        end: "bottom top",
        scrub: 0.6,
        invalidateOnRefresh: true,
      };
      const geo = () => {
        const L = boardLayer.current!.getBoundingClientRect();
        const b = boardStage.current!.getBoundingClientRect();
        return { L, b };
      };
      gsap.to([plateLayer.current, boardLayer.current], {
        scale: 0.7,
        transformOrigin: () => {
          const { L, b } = geo();
          return `${b.left + b.width / 2 - L.left}px ${b.top + b.height / 2 - L.top}px`;
        },
        yPercent: () => {
          const { L, b } = geo();
          return (-0.22 * b.height * 100) / L.height;
        },
        ease: "none",
        scrollTrigger: st,
      });
      gsap.to(titleWrap.current, {
        opacity: 0,
        yPercent: -30,
        ease: "none",
        scrollTrigger: { ...st, end: "45% top" },
      });
    },
    { scope: root, dependencies: [reduced], revertOnUpdate: true },
  );

  // Layer order (back → front), all direct children of the isolated <section>:
  //   z-0 background · z-10 decorative plate · z-20 title · z-30 board · z-40 floating · z-50 UI
  // No wrapper groups two layers, so a transform/opacity on one layer can't trap another.
  // The custom cursor is a global fixed element above the whole page (z-[300]).
  // Geometry hangs off one line, the "base": where the title's letters end
  // (84px + 17vw on phones, 96px + 17vw on tablets, 12vh + 17vw on desktop).
  // The title is placed by its bottom edge (so every dish name ends on that line), the board's
  // back rim tucks 2.6vw over it (0.112 × board width ≈ the rim's offset inside .board-box) and
  // the decorative plate starts inside the letters. Below xl the UI text flows after the board.
  const stageBox =
    "relative pt-[calc(84px+14.4vw-min(92vw,560px)*0.112)] md:pt-[calc(96px+14.4vw-min(70vw,620px)*0.112)] xl:absolute xl:inset-x-0 xl:top-[calc(12vh+14.4vw-min(42vw,84vh)*0.112)] xl:pt-0";
  return (
    <section
      id="top"
      ref={root}
      aria-label="Turn the board — signature dishes"
      className="grain relative isolate overflow-hidden pb-24 xl:h-[100svh] xl:min-h-[760px] xl:pb-0"
      style={{ color: ink, "--focus": ink, "--ts": titleSize(s.name) } as React.CSSProperties}
    >
      {/* 1 · Backgrounds: one per dish, crossfaded with opacity */}
      <div aria-hidden="true" className="absolute inset-0 z-0">
        {dishes.map((d, i) => (
          <div
            key={d.id}
            className="vignette absolute inset-0 transition-opacity duration-[600ms] ease-out"
            style={
              {
                backgroundColor: d.bg_color,
                "--vig": d.deep_color,
                opacity: i === active ? 1 : 0,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {`Now showing ${dish.number}, ${dish.subtitle || dish.name}. ${dish.headline} ${money(dish.price)}.`}
      </p>

      {/* 2 · Decorative ceramic plate — behind the title */}
      <div
        ref={plateLayer}
        data-depth="0.15"
        data-layer="plate"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10"
      >
        <div className={stageBox}>
          <div className="board-box mx-auto" />
          <div className="absolute left-1/2 top-[calc(84px+6vw)] w-[calc(min(92vw,560px)*0.5)] md:w-[calc(min(70vw,620px)*0.5)] -translate-x-1/2 md:top-[calc(96px+6vw)] xl:top-[calc(2.6vw+min(42vw,84vh)*0.112-11vw)] xl:w-[min(25vw,50vh)]">
            <div data-intro>
              <Image
                src="/images/decor/ceramic-plate.svg"
                alt=""
                width={600}
                height={600}
                unoptimized
                preload
                className="h-auto w-full drop-shadow-[0_30px_40px_rgba(0,0,0,0.3)]"
                style={{ transform: "perspective(900px) rotateX(8deg)" }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 3 · Giant 3D title */}
      <div
        ref={titleWrap}
        data-depth="0.08"
        data-layer="title"
        className="pointer-events-none absolute inset-x-0 top-[calc(84px+17vw-var(--ts)*0.86)] z-20 md:top-[calc(96px+17vw-var(--ts)*0.86)] xl:top-[calc(12vh+17vw-var(--ts)*0.86)]"
      >
        <h1
          className="extrude flex justify-center overflow-hidden pb-[0.08em] font-display uppercase leading-[0.86]"
          style={
            {
              fontSize: titleSize(s.name),
              "--fill": s.title_color,
              "--side": s.deep_color,
            } as React.CSSProperties
          }
        >
          <span className="sr-only">
            {site.restaurant_name} — {s.name}
          </span>
          {s.name.split("").map((ch, i) => (
            <span
              key={i}
              data-letter
              data-intro
              aria-hidden="true"
              className="inline-block whitespace-pre will-change-transform"
            >
              {ch}
            </span>
          ))}
        </h1>
      </div>

      {/* 4 · Board + plates — in front of the title */}
      <div
        ref={boardLayer}
        data-depth="0.3"
        data-layer="board"
        className="pointer-events-none absolute inset-0 z-30"
      >
        <div
          ref={boardStage}
          className={`${stageBox} [&_.board-box]:pointer-events-auto`}
        >
          <DishBoard
            dishes={dishes}
            active={active}
            shown={s}
            onSelect={setActive}
            reduced={reduced}
          />
        </div>
      </div>

      {/* 5 · Floating ingredients */}
      <Floating items={floats} />

      {/* 6 · UI. In normal flow below xl (it sets the section's height), a full overlay at xl.
             Pointer events pass through to the board except on the controls themselves. */}
      <div
        data-layer="ui"
        className="pointer-events-none relative z-50 xl:absolute xl:inset-0"
      >
        {/* Reserves the visual area above the text on phones/tablets */}
        <div aria-hidden="true" className={`${stageBox} xl:hidden`}>
          <div className="board-box mx-auto" />
        </div>

        {/* Left column */}
        <div
          id="dish-panel"
          role="tabpanel"
          aria-labelledby={`dish-tab-${s.slug}`}
          className="pointer-events-auto relative mt-8 max-w-[34rem] px-5 md:px-10 xl:absolute xl:bottom-[13vh] xl:left-10 xl:mt-0 xl:max-w-[24rem] xl:px-0 2xl:left-14"
        >
          <p data-swap data-intro className="label flex items-center gap-3">
            <span>{s.number}</span>
            <span
              aria-hidden="true"
              className="h-px w-10 bg-current opacity-70"
            />
            <span>{s.world_label || s.origin_label}</span>
          </p>
          <h2
            data-swap
            data-intro
            className="mt-4 text-balance font-serif text-[clamp(2.2rem,3.4vw,3.5rem)] leading-[0.98] tracking-[-0.01em]"
          >
            {s.headline}
          </h2>
          <p
            data-swap
            data-intro
            className="mt-4 font-body text-[15px] leading-relaxed opacity-90 xl:text-base"
          >
            {s.long_description}
          </p>
          <div
            data-swap
            data-intro
            className="mt-6 flex flex-wrap gap-3"
            style={{ "--fg": ink, "--bg": s.bg_color } as React.CSSProperties}
          >
            <MagneticButton
              variant="filled"
              onClick={(e) => reserve(e.currentTarget)}
            >
              {text(site, "hero", "book_label", "BOOK A TABLE")}
            </MagneticButton>
            <MagneticButton
              variant="outline"
              onClick={() => scrollTo(`#dish-${s.slug}`)}
            >
              {text(site, "hero", "see_label", "SEE THE PLATE")}
            </MagneticButton>
          </div>
          <p data-swap data-intro className="label mt-6 opacity-90">
            {s.tags.join(" · ")}
          </p>
          <p
            data-intro
            className="label mt-4 hidden items-center gap-3 opacity-90 md:flex"
          >
            <span
              aria-hidden="true"
              className="relative inline-flex h-4 w-7 items-center rounded-full border border-current"
            >
              <span className="absolute left-[3px] h-2 w-2 rounded-full bg-current motion-safe:animate-[nudge_2.4s_ease-in-out_infinite]" />
            </span>
            {text(site, "hero", "hint", "DRAG TO TURN THE BOARD")}
          </p>
        </div>

        {/* Right side: price + ingredients */}
        <div className="pointer-events-none relative mt-10 flex flex-wrap items-end justify-between gap-8 px-5 md:px-10 xl:static xl:mt-0 xl:px-0">
          <p
            data-swap
            data-intro
            className="pointer-events-auto font-display text-[clamp(4rem,7.5vw,8.5rem)] leading-none xl:absolute xl:right-10 xl:top-[calc(12vh+17vw+2vh)] 2xl:right-14"
          >
            <span className="sr-only">Price: </span>
            <span ref={priceRef}>{money(s.price)}</span>
          </p>
          <div className="pointer-events-auto flex gap-5 xl:absolute xl:bottom-[13vh] xl:right-10 2xl:right-14">
            <div>
              <h3 data-swap data-intro className="label">
                INGREDIENTI
              </h3>
              <ul className="mt-3 w-[15rem]">
                {s.ingredients.map((ing) => (
                  <li
                    key={ing.id}
                    data-intro
                    className="flex items-center gap-3 border-t border-current/30 py-2 font-body text-[15px]"
                  >
                    <span data-pop className="block h-6 w-6 shrink-0">
                      <SmartImage
                        src={ing.icon_url}
                        width={48}
                        height={48}
                        alt=""
                        sizes="24px"
                        className="h-6 w-6 object-contain"
                      />
                    </span>
                    <span data-swap>{ing.name}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p
              data-swap
              data-intro
              aria-hidden="true"
              className="font-serif text-sm italic lowercase opacity-90 [writing-mode:vertical-rl]"
            >
              {s.name.toLowerCase()} · {s.origin_label.toLowerCase()}
            </p>
          </div>
        </div>

        {/* Dish tabs */}
        <div
          data-intro
          className="pointer-events-auto relative mt-10 xl:absolute xl:inset-x-0 xl:bottom-5 xl:mt-0"
        >
          <Tabs dishes={dishes} active={active} onSelect={setActive} />
        </div>
      </div>
    </section>
  );
}
