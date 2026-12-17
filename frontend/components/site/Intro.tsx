"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { text } from "@/lib/types";
import { useSite } from "./SiteExperience";

/** Wrap each word in a mask so it can slide up from below. */
function Words({ children }: { children: string }) {
  return (
    <>
      {children.split(" ").map((w, i, all) => (
        <span key={i}>
          <span className="inline-block overflow-hidden pb-[0.12em] align-top">
            <span data-word className="inline-block">
              {w}
            </span>
          </span>
          {i < all.length - 1 ? " " : null}
        </span>
      ))}
    </>
  );
}

export default function Intro() {
  const { site, reduced } = useSite();
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (reduced) return;
      gsap.from("[data-word]", {
        yPercent: 110,
        duration: 1.1,
        ease: "expo.out",
        stagger: 0.06,
        scrollTrigger: { trigger: root.current, start: "top 75%" },
      });
    },
    { scope: root, dependencies: [reduced], revertOnUpdate: true },
  );

  return (
    <section id="sala" ref={root} aria-labelledby="intro-title" className="grain relative overflow-hidden bg-cream px-5 py-24 text-ink [--focus:var(--color-ink)] md:px-10 md:py-32 xl:py-44 2xl:px-14">
      <div className="mx-auto grid max-w-[1700px] items-end gap-12 xl:grid-cols-[1.5fr_1fr]">
        <div>
          <p className="label">{text(site, "intro", "label", "02 —— IL MENU")}</p>
          <h2 id="intro-title" className="mt-6 font-display uppercase leading-[0.9] tracking-[0.005em]">
            <span className="extrude block text-[clamp(3.6rem,10.5vw,12rem)] [--fill:var(--color-ceramic)] [--side:#0f2c66]">
              <Words>{text(site, "intro", "line_1", "SIX PLATES.")}</Words>
            </span>
            <span className="extrude-outline block text-[clamp(3.6rem,10.5vw,12rem)]">
              <Words>{text(site, "intro", "line_2", "SIX WORLDS.")}</Words>
            </span>
          </h2>
        </div>
        <p className="max-w-md font-body text-xl leading-relaxed text-ink/85 xl:mb-6 xl:text-2xl">
          <Words>{text(site, "intro", "body")}</Words>
        </p>
      </div>
    </section>
  );
}
