"use client";

import { useEffect, useRef, useState } from "react";
import SmartImage from "./SmartImage";
import MagneticButton from "./MagneticButton";
import { useSite } from "./SiteExperience";

const LINKS = [
  { label: "MENU", href: "#menu" },
  { label: "LA SALA", href: "#sala" },
  { label: "LA TAVOLA", href: "#tavola" },
  { label: "VISIT", href: "#visit" },
];

export function LogoBadge({ className = "" }: { className?: string }) {
  const { site } = useSite();
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden rounded-full border border-current ${className}`}>
      {site.logo_url ? (
        <SmartImage src={site.logo_url} width={80} height={80} alt="" className="h-full w-full object-cover" />
      ) : (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <circle cx="20" cy="20" r="13" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="1.5 2.5" />
          <path
            d="M20 12c4.4 0 8 3.6 8 8s-3.6 8-8 8-6.2-2.8-6.2-6.2 2.6-5.6 5.6-5.6 4.6 2 4.6 4.4-1.8 3.8-3.8 3.8"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      )}
    </span>
  );
}

export default function Nav() {
  const { site, reserve, scrollTo } = useSite();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const burger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        burger.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const go = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    setOpen(false);
    scrollTo(href);
  };

  const dark = scrolled || open;

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-[background-color,padding,color] duration-500 ${
          dark
            ? "bg-night/80 py-3 text-cream backdrop-blur-lg [--fg:var(--color-cream)] [--bg:var(--color-night)]"
            : "py-5 text-[var(--dish-ink)] xl:py-7"
        }`}
      >
        <nav aria-label="Primary" className="mx-auto flex max-w-[1800px] items-center justify-between gap-4 px-5 md:px-10">
          <a href="#top" onClick={(e) => go(e, "#top")} data-intro className="flex items-center gap-3">
            <LogoBadge className="h-10 w-10" />
            <span className="font-serif text-xl italic tracking-tight xl:text-2xl">{site.restaurant_name}</span>
            <span className="sr-only">— back to top</span>
          </a>

          <ul data-intro className="hidden items-center gap-1 lg:flex">
            {LINKS.map((l, i) => (
              <li key={l.href} className="flex items-center gap-1">
                {i > 0 && (
                  <span aria-hidden="true" className="opacity-50">
                    ·
                  </span>
                )}
                <a
                  href={l.href}
                  onClick={(e) => go(e, l.href)}
                  className="label relative px-3 py-2 after:absolute after:inset-x-3 after:bottom-1 after:h-px after:origin-right after:scale-x-0 after:bg-current after:transition-transform after:duration-500 hover:after:origin-left hover:after:scale-x-100"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>

          <div data-intro className="flex items-center gap-2">
            <MagneticButton variant="outline" onClick={(e) => reserve(e.currentTarget)}>
              RESERVE
            </MagneticButton>
            <button
              ref={burger}
              type="button"
              className="grid h-11 w-11 place-items-center rounded-full border border-current lg:hidden"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((o) => !o)}
            >
              <span aria-hidden="true" className="flex w-4 flex-col gap-[5px]">
                <span className={`h-px bg-current transition-transform duration-300 ${open ? "translate-y-[3px] rotate-45" : ""}`} />
                <span className={`h-px bg-current transition-transform duration-300 ${open ? "-translate-y-[3px] -rotate-45" : ""}`} />
              </span>
            </button>
          </div>
        </nav>
      </header>

      <div id="mobile-menu" hidden={!open} className="fixed inset-0 z-40 overflow-y-auto bg-night px-5 pb-10 pt-28 text-cream lg:hidden">
        <ul className="flex flex-col">
          {LINKS.map((l, i) => (
            <li key={l.href} className="border-b border-cream/20">
              <a href={l.href} onClick={(e) => go(e, l.href)} className="flex items-baseline justify-between py-4 font-display text-5xl uppercase">
                {l.label}
                <span className="label opacity-70">0{i + 1}</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="label mt-10 opacity-75">{site.address}</p>
      </div>
    </>
  );
}
