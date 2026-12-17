"use client";

import { useRef } from "react";
import { inkFor } from "@/lib/color";
import { gsap, useGSAP } from "@/lib/gsap";
import { imageOf, text } from "@/lib/types";
import MagneticButton from "./MagneticButton";
import SmartImage from "./SmartImage";
import { useSite } from "./SiteExperience";

export default function DishPanels() {
  const { site, dishes, setActive, reserve, scrollTo, money, reduced } = useSite();
  const root = useRef<HTMLElement>(null);
  const total = String(dishes.length).padStart(2, "0");

  useGSAP(
    () => {
      if (reduced) return;
      gsap.utils.toArray<HTMLElement>("[data-panel]", root.current).forEach((panel) => {
        gsap.fromTo(
          panel.querySelector("[data-plate]"),
          { rotation: 0, scale: 0.9 },
          { rotation: 25, scale: 1, ease: "none", scrollTrigger: { trigger: panel, start: "top bottom", end: "top top", scrub: 0.5 } },
        );
        gsap.from(panel.querySelectorAll("[data-stagger]"), {
          y: 40,
          opacity: 0,
          duration: 0.9,
          ease: "expo.out",
          stagger: 0.07,
          scrollTrigger: { trigger: panel, start: "top 55%", toggleActions: "play none none reverse" },
        });
      });
    },
    { scope: root, dependencies: [reduced, dishes.length], revertOnUpdate: true },
  );

  return (
    <section id="menu" ref={root} aria-label="The plates">
      {dishes.map((d, i) => {
        const ink = inkFor(d.bg_color);
        const plate = imageOf(d, "panel_plate");
        const extras = d.floating_items.slice(0, 2);
        return (
          <article
            key={d.id}
            id={`dish-${d.slug}`}
            data-panel
            aria-labelledby={`panel-title-${d.slug}`}
            className="grain relative flex min-h-[100svh] flex-col overflow-hidden md:sticky md:top-0 md:h-[100svh]"
            style={{ backgroundColor: d.bg_color, color: ink, zIndex: i + 1, "--fg": ink, "--bg": d.bg_color, "--focus": ink } as React.CSSProperties}
          >
            <div aria-hidden="true" className="vignette absolute inset-0" style={{ "--vig": d.deep_color } as React.CSSProperties} />

            {/* Name repeated as huge outlined letters */}
            <p aria-hidden="true" className="outline-word pointer-events-none absolute inset-x-0 bottom-[-0.12em] whitespace-nowrap font-display text-[26vw] uppercase leading-none opacity-[0.08]">
              {`${d.name} ${d.name} ${d.name}`}
            </p>

            <div className="relative mx-auto grid h-full w-full max-w-[1800px] flex-1 grid-rows-[auto_1fr] items-center gap-8 px-5 pb-16 pt-24 md:px-10 xl:grid-cols-[1.1fr_1fr] xl:grid-rows-1 xl:pb-0 xl:pt-0 2xl:px-14">
              <div data-cursor="view" className="relative mx-auto w-[78vw] max-w-[520px] md:w-[52vw] xl:-ml-[14vw] xl:w-[45vw] xl:max-w-none">
                <div data-plate>
                  <SmartImage
                    src={plate?.url}
                    width={plate?.width ?? 1}
                    height={plate?.height ?? 1}
                    alt={plate?.alt || d.subtitle}
                    blur={plate?.blur_data_url}
                    sizes="(min-width: 1280px) 45vw, 78vw"
                    className="h-auto w-full drop-shadow-[0_40px_50px_rgba(0,0,0,0.35)]"
                  />
                </div>
                {extras.map((f, k) => (
                  <div
                    key={f.id}
                    aria-hidden="true"
                    className="bob absolute w-[18%]"
                    style={{ [k ? "right" : "left"]: k ? "-4%" : "70%", top: k ? "70%" : "-2%", "--tilt": `${f.rotation}deg`, "--dur": `${4 + k}s` } as React.CSSProperties}
                  >
                    <SmartImage src={f.image_url} width={200} height={200} alt="" sizes="10vw" className="h-auto w-full drop-shadow-[0_14px_14px_rgba(0,0,0,0.3)]" />
                  </div>
                ))}
              </div>

              <div className="relative max-w-[40rem]">
                <p data-stagger className="label">
                  {d.number} / {total} · {d.name} · {d.origin_label}
                </p>
                <h3
                  id={`panel-title-${d.slug}`}
                  data-stagger
                  className="extrude mt-4 font-display text-[clamp(4.5rem,11vw,11rem)] uppercase leading-[0.88]"
                  style={{ "--fill": d.title_color, "--side": d.deep_color } as React.CSSProperties}
                >
                  {d.name}
                </h3>
                <p data-stagger className="mt-3 font-serif text-2xl italic md:text-3xl">
                  {d.subtitle}
                </p>
                <p data-stagger className="mt-5 line-clamp-3 max-w-[34rem] font-body text-lg leading-relaxed opacity-90">
                  {d.long_description || d.short_description}
                </p>
                <div data-stagger className="mt-8 flex flex-wrap items-center gap-3">
                  <span className="mr-3 font-display text-6xl leading-none">
                    <span className="sr-only">Price: </span>
                    {money(d.price)}
                  </span>
                  <MagneticButton variant="outline" onClick={(e) => reserve(e.currentTarget, d)}>
                    {text(site, "panels", "reserve_label", "RESERVE THIS PLATE")}
                  </MagneticButton>
                  <MagneticButton
                    variant="outline"
                    onClick={() => {
                      setActive(i);
                      scrollTo("#top");
                    }}
                  >
                    {text(site, "panels", "turn_label", "TURN TO IT")}
                  </MagneticButton>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
}
