"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { text } from "@/lib/types";
import SmartImage from "./SmartImage";
import { useSite } from "./SiteExperience";

const FLOATS = [
  { left: "70%", top: "8%", w: "clamp(70px,9vw,150px)", tilt: -18 },
  { left: "86%", top: "30%", w: "clamp(60px,7vw,120px)", tilt: 24 },
  { left: "58%", top: "34%", w: "clamp(70px,8vw,140px)", tilt: -8 },
  { left: "88%", top: "4%", w: "clamp(60px,7vw,120px)", tilt: 12 },
];

const ICONS: Record<string, string> = {
  instagram:
    "M12 7.4a4.6 4.6 0 1 0 0 9.2 4.6 4.6 0 0 0 0-9.2Zm0 7.6a3 3 0 1 1 0-6 3 3 0 0 1 0 6Zm5.9-7.8a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0ZM21 8.3c-.1-1.5-.4-2.8-1.5-3.8-1-1.1-2.3-1.4-3.8-1.5C14.2 3 9.8 3 8.3 3c-1.5.1-2.8.4-3.8 1.5C3.4 5.5 3.1 6.8 3 8.3 3 9.8 3 14.2 3 15.7c.1 1.5.4 2.8 1.5 3.8 1 1.1 2.3 1.4 3.8 1.5 1.5.1 5.9.1 7.4 0 1.5-.1 2.8-.4 3.8-1.5 1.1-1 1.4-2.3 1.5-3.8.1-1.5.1-5.9 0-7.4Z",
  facebook: "M14 8.5V6.8c0-.8.2-1.3 1.4-1.3H17V2.6c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v1.9H8V12h2.6v9.5H14V12h2.7l.4-3.5H14Z",
  tiktok: "M16.6 5.8A4.3 4.3 0 0 1 15.5 3h-3.1v12.4a2.6 2.6 0 1 1-1.8-2.5V9.7a5.8 5.8 0 1 0 4.9 5.7V9.1a7.4 7.4 0 0 0 4.3 1.4V7.4s-1.9.1-3.2-1.6Z",
};

export default function Visit() {
  const { site, reduced } = useSite();
  const root = useRef<HTMLElement>(null);
  const headline = text(site, "visit", "headline", "Good pasta,");

  useGSAP(
    () => {
      if (reduced) return;
      gsap.fromTo(
        "[data-mark]",
        { yPercent: 100 },
        { yPercent: 0, ease: "none", stagger: 0.08, scrollTrigger: { trigger: "[data-wordmark]", start: "top bottom", end: "bottom bottom", scrub: 0.6 } },
      );
      gsap.from("[data-visit-head] > *", { y: 50, opacity: 0, duration: 1, ease: "expo.out", stagger: 0.1, scrollTrigger: { trigger: root.current, start: "top 70%" } });
    },
    { scope: root, dependencies: [reduced], revertOnUpdate: true },
  );

  return (
    <section id="visit" ref={root} aria-labelledby="visit-title" className="grain relative overflow-hidden bg-ceramic text-cream [--focus:var(--color-cream)]">
      <div aria-hidden="true" className="h-3 bg-cream" />
      <div aria-hidden="true" className="vignette absolute inset-0 [--vig:#0f2c66]" />

      {FLOATS.map((f, i) => {
        const src = text(site, "visit", `float_image_${i + 1}`);
        return src ? (
          <div key={i} aria-hidden="true" className={`absolute z-10 ${i > 1 ? "hidden md:block" : ""}`} style={{ left: f.left, top: f.top, width: f.w }}>
            <div className="bob" style={{ "--tilt": `${f.tilt}deg`, "--dur": `${3.5 + i * 0.5}s` } as React.CSSProperties}>
              <SmartImage src={src} width={240} height={240} alt="" sizes="10vw" className="h-auto w-full drop-shadow-[0_18px_18px_rgba(0,0,0,0.3)]" />
            </div>
          </div>
        ) : null;
      })}

      <div className="relative z-20 mx-auto max-w-[1700px] px-5 pt-24 md:px-10 xl:pt-36 2xl:px-14">
        <div data-visit-head>
          <p className="label">{text(site, "visit", "label", "—— VISIT · FIND US")}</p>
          <h2 id="visit-title" className="mt-6 font-serif text-[clamp(3.2rem,8vw,8.5rem)] leading-[0.92] tracking-[-0.02em]">
            <span className="relative inline-block">
              {text(site, "visit", "tomato_image") && (
                <span aria-hidden="true" className="absolute -left-[0.25em] -top-[0.35em] -z-10 w-[1.3em]">
                  <SmartImage src={text(site, "visit", "tomato_image")} width={260} height={220} alt="" sizes="12vw" className="h-auto w-full" />
                </span>
              )}
              {headline}
            </span>
            <br />
            <em className="italic">{text(site, "visit", "headline_italic", "long tables.")}</em>
          </h2>
          <p className="mt-6 max-w-md font-body text-lg text-cream/85">{text(site, "visit", "body")}</p>
        </div>

        <div className="label mt-16 grid gap-10 text-cream/90 sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <h3 className="mb-3 text-cream/70">Address</h3>
            <address className="not-italic leading-6">{site.address}</address>
          </div>
          <div>
            <h3 className="mb-3 text-cream/70">Hours</h3>
            <dl className="space-y-1 leading-6">
              {site.opening_hours.map((h) => (
                <div key={h.days} className="flex flex-wrap gap-x-3">
                  <dt>{h.days}</dt>
                  <dd className="text-cream/75">{h.hours}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <h3 className="mb-3 text-cream/70">Contact</h3>
            <p className="leading-6">
              <a className="hover:underline" href={`tel:${site.phone.replace(/[^\d+]/g, "")}`}>
                {site.phone}
              </a>
              <br />
              <a className="hover:underline" href={`mailto:${site.email}`}>
                {site.email}
              </a>
            </p>
          </div>
          <div>
            <h3 className="mb-3 text-cream/70">Follow</h3>
            <ul className="flex gap-2">
              {site.social_links.map((s) => {
                const path = ICONS[s.label.toLowerCase()];
                return (
                  <li key={s.url}>
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${site.restaurant_name} on ${s.label}`}
                      className="grid h-11 w-11 place-items-center rounded-full border border-cream/50 transition-colors hover:bg-cream hover:text-ceramic"
                    >
                      {path ? (
                        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                          <path d={path} fill="currentColor" />
                        </svg>
                      ) : (
                        <span aria-hidden="true">{s.label.slice(0, 2)}</span>
                      )}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>

      <p
        data-wordmark
        aria-hidden="true"
        className="extrude relative z-20 mt-16 flex justify-center overflow-hidden whitespace-nowrap pb-[0.06em] font-display uppercase leading-[0.82] [--side:#0f2c66]"
        style={{ fontSize: `min(30vw, ${(95 / (site.restaurant_name.length * 0.55)).toFixed(2)}vw)` }}
      >
        {site.restaurant_name.split("").map((ch, i) => (
          <span key={i} data-mark className="inline-block">
            {ch}
          </span>
        ))}
      </p>
    </section>
  );
}
