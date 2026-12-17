"use client";

import Image from "next/image";
import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { imageOf, text } from "@/lib/types";
import SmartImage from "./SmartImage";
import { useSite } from "./SiteExperience";

const parseStat = (v: string) => {
  const m = v.match(/^(\D*)(\d+(?:\.\d+)?)(.*)$/);
  return m ? { pre: m[1], num: Number(m[2]), post: m[3], dec: (m[2].split(".")[1] ?? "").length } : null;
};

// Math.sin/cos can differ in the last digit between Node (SSR) and the browser, which breaks
// hydration on attributes; round everything computed with trig.
const r2 = (n: number) => Math.round(n * 100) / 100;

function Sunburst() {
  const rays = Array.from({ length: 24 }, (_, i) => {
    const a0 = Math.PI + (i / 24) * Math.PI;
    const a1 = a0 + Math.PI / 48;
    const R = 495;
    return `M500 500L${r2(500 + Math.cos(a0) * R)} ${r2(500 + Math.sin(a0) * R)}L${r2(500 + Math.cos(a1) * R)} ${r2(500 + Math.sin(a1) * R)}Z`;
  });
  return (
    <svg viewBox="0 0 1000 500" className="h-auto w-full [mask-image:radial-gradient(circle_at_50%_100%,black_55%,transparent_100%)]" aria-hidden="true" preserveAspectRatio="xMidYMax meet">
      {rays.map((d, i) => (
        <path key={i} d={d} fill="#1F4FA8" opacity="0.35" />
      ))}
      <path d="M150 500A350 350 0 0 1 850 500Z" fill="#1F4FA8" />
      <path d="M200 500A300 300 0 0 1 800 500" fill="none" stroke="#FFF4E2" strokeOpacity="0.25" strokeWidth="2" strokeDasharray="4 10" />
    </svg>
  );
}

export default function LaTavola() {
  const { site, dishes, reduced } = useSite();
  const root = useRef<HTMLElement>(null);
  const plates = dishes.map((d) => ({ d, img: imageOf(d, "top_view") }));

  useGSAP(
    () => {
      if (reduced) return;
      // Stats count up once.
      gsap.utils.toArray<HTMLElement>("[data-count]", root.current).forEach((el) => {
        const p = parseStat(el.dataset.count ?? "");
        if (!p) return;
        const o = { v: 0 };
        gsap.to(o, {
          v: p.num,
          duration: 1.8,
          ease: "power2.out",
          scrollTrigger: { trigger: el, start: "top 85%", once: true },
          onUpdate: () => (el.textContent = `${p.pre}${o.v.toFixed(p.dec)}${p.post}`),
        });
      });
      gsap.from("[data-tavola-text] > *", {
        y: 40,
        opacity: 0,
        duration: 1,
        ease: "expo.out",
        stagger: 0.08,
        scrollTrigger: { trigger: "[data-tavola-text]", start: "top 80%" },
      });
      // Board: scroll adds rotation, then it rises to fill the screen.
      const st = { trigger: "[data-board-zone]", start: "top bottom", end: "bottom bottom", scrub: 0.8 };
      gsap.fromTo("[data-board-scroll]", { rotation: 0 }, { rotation: 140, ease: "none", scrollTrigger: st });
      gsap.fromTo("[data-board-rise]", { scale: 0.75, yPercent: 25 }, { scale: 1.3, yPercent: -5, ease: "none", scrollTrigger: st });
    },
    { scope: root, dependencies: [reduced], revertOnUpdate: true },
  );

  return (
    <section id="tavola" ref={root} aria-labelledby="tavola-title" className="grain relative overflow-hidden bg-night text-cream [--focus:var(--color-cream)]">
      {/* Marquee of plates */}
      <div className="marquee-wrap overflow-hidden bg-cream py-6" data-cursor="view">
        <div className="marquee flex w-max">
          {[0, 1].map((k) => (
            <ul key={k} aria-hidden={k === 1} className="flex shrink-0 items-center gap-10 pr-10">
              {plates.concat(plates).map(({ d, img }, i) => (
                <li key={`${d.id}-${i}`} className="w-[110px] shrink-0 md:w-[150px]">
                  <SmartImage src={img?.url} width={img?.width ?? 1} height={img?.height ?? 1} alt={k === 0 && i < plates.length ? img?.alt || d.subtitle : ""} sizes="150px" className="h-auto w-full" />
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>

      <div className="relative mx-auto max-w-[1700px] px-5 pt-24 md:px-10 xl:pt-36 2xl:px-14">
        {/* Sun */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-8 mx-auto w-[min(1200px,130vw)] -translate-x-[0%] xl:top-4">
          <Sunburst />
          <p className="absolute inset-x-0 bottom-[2%] text-center font-display text-[15vw] uppercase leading-none text-cream/[0.07]">
            {text(site, "tavola", "sun_word", "LA TAVOLA")}
          </p>
        </div>

        <div className="relative grid gap-16 xl:grid-cols-[1.2fr_1fr] xl:items-end">
          <div data-tavola-text>
            <p className="label">{text(site, "tavola", "label", "—— LA TAVOLA · THE EXPERIENCE")}</p>
            <h2 id="tavola-title" className="extrude mt-6 max-w-[11ch] font-display text-[clamp(3.4rem,8vw,8.5rem)] uppercase leading-[0.9] [--side:#00000099]">
              {text(site, "tavola", "headline", "ORDER FOR THE TABLE.")}
            </h2>
            <p className="mt-5 font-serif text-3xl italic md:text-4xl">{text(site, "tavola", "subtitle", "Everything turns.")}</p>
            <p className="mt-6 max-w-lg font-body text-lg leading-relaxed text-cream/85">{text(site, "tavola", "body")}</p>
          </div>

          <dl className="grid grid-cols-2 gap-x-8 gap-y-10">
            {site.stats.slice(0, 4).map((s) => (
              <div key={s.label} className="flex flex-col border-t border-cream/25 pt-5">
                <dt className="label order-2 mt-3 text-cream/80">{s.label}</dt>
                <dd data-count={s.value} className="font-display text-[clamp(3.5rem,6vw,6.5rem)] leading-none">
                  {s.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {/* Big board from above */}
      <div data-board-zone data-cursor="drag" aria-hidden="true" className="relative mt-16 h-[110vw] overflow-hidden md:h-[90vw] xl:h-[100vh]">
        <div data-board-rise className="absolute left-1/2 top-[8%] w-[140vw] -translate-x-1/2 md:w-[90vw] xl:w-[min(78vw,1100px)]">
          <div data-board-scroll>
            <div className="spin-60 relative aspect-square">
              <Image src="/images/decor/olive-board.svg" alt="" fill unoptimized className="drop-shadow-[0_60px_60px_rgba(0,0,0,0.6)]" />
              {plates.map(({ d, img }, i) => {
                const a = (i / plates.length) * Math.PI * 2 - Math.PI / 2;
                return (
                  <div key={d.id} className="absolute w-[25%]" style={{ left: `${r2(50 + Math.cos(a) * 29 - 12.5)}%`, top: `${r2(50 + Math.sin(a) * 29 - 12.5)}%` }}>
                    <SmartImage src={img?.url} width={img?.width ?? 1} height={img?.height ?? 1} alt="" sizes="25vw" className="h-auto w-full drop-shadow-[6px_14px_14px_rgba(40,20,5,0.55)]" />
                  </div>
                );
              })}
              <div className="absolute left-1/2 top-1/2 grid w-[16%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-4 border-ceramic bg-[#FBF7EE] p-[3%] shadow-[0_10px_20px_rgba(40,20,5,0.5)]">
                <span className="font-display text-[2.2vw] uppercase leading-none text-ceramic xl:text-[1.6vw]">{site.restaurant_name}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
