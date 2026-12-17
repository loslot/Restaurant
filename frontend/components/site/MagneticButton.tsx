"use client";

import { useRef, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { useFinePointer, useReducedMotion } from "@/lib/hooks";

type Variant = "filled" | "outline";
type Common = { children: ReactNode; variant?: Variant; strength?: number; className?: string };
type AsButton = Common & ComponentPropsWithoutRef<"button"> & { href?: undefined };
type AsLink = Common & ComponentPropsWithoutRef<"a"> & { href: string };

// Colors come from --fg / --bg so the same button works on every section.
const variants: Record<Variant, string> = {
  filled:
    "bg-[var(--fg,var(--dish-ink))] text-[var(--bg,var(--dish-bg))] border-[var(--fg,var(--dish-ink))] [--sweep:var(--bg,var(--dish-bg))] hover:text-[var(--fg,var(--dish-ink))] focus-visible:text-[var(--fg,var(--dish-ink))]",
  outline:
    "text-[var(--fg,var(--dish-ink))] [--sweep:var(--fg,var(--dish-ink))] hover:text-[var(--bg,var(--dish-bg))] focus-visible:text-[var(--bg,var(--dish-bg))]",
};

/** Pill button that leans toward the cursor, with a fill-sweep on hover. */
export default function MagneticButton(props: AsButton | AsLink) {
  const { children, variant = "outline", strength = 0.3, className = "", ...rest } = props;
  const ref = useRef<HTMLElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const fine = useFinePointer();
  const reduced = useReducedMotion();

  useGSAP(
    () => {
      const el = ref.current;
      if (!el || !fine || reduced) return;
      const xTo = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3.out" });
      const yTo = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3.out" });
      const lx = gsap.quickTo(label.current, "x", { duration: 0.5, ease: "power3.out" });
      const ly = gsap.quickTo(label.current, "y", { duration: 0.5, ease: "power3.out" });
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        xTo(dx * strength);
        yTo(dy * strength);
        lx(dx * strength * 0.35);
        ly(dy * strength * 0.35);
      };
      const leave = () =>
        gsap.to([el, label.current], { x: 0, y: 0, duration: 0.8, ease: "elastic.out(1, 0.4)", overwrite: true });
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerleave", leave);
      return () => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerleave", leave);
      };
    },
    { dependencies: [fine, reduced, strength], revertOnUpdate: true },
  );

  const cls = `pill will-change-transform ${variants[variant]} ${className}`;
  const inner = (
    <span ref={label} className="relative inline-flex items-center gap-2">
      {children}
    </span>
  );
  if (typeof rest.href === "string") {
    return (
      <a ref={ref as React.Ref<HTMLAnchorElement>} className={cls} {...(rest as ComponentPropsWithoutRef<"a">)}>
        {inner}
      </a>
    );
  }
  return (
    <button ref={ref as React.Ref<HTMLButtonElement>} type="button" className={cls} {...(rest as ComponentPropsWithoutRef<"button">)}>
      {inner}
    </button>
  );
}
