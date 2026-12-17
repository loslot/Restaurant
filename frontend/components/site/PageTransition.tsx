"use client";

import { useImperativeHandle, useRef, type Ref } from "react";
import { gsap } from "@/lib/gsap";

export type PageTransitionHandle = {
  /** Expand a circle of the current dish color from `origin` until it covers the screen. */
  cover: (origin: { x: number; y: number }) => Promise<void>;
  /** Shrink the circle back to where it came from. */
  reveal: () => Promise<void>;
};

export default function PageTransition({ ref }: { ref: Ref<PageTransitionHandle> }) {
  const circle = useRef<HTMLDivElement>(null);

  useImperativeHandle(ref, () => ({
    cover: ({ x, y }) =>
      new Promise<void>((resolve) => {
        const el = circle.current!;
        const w = window.innerWidth;
        const h = window.innerHeight;
        const r = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
        gsap.set(el, { width: r * 2, height: r * 2, left: x - r, top: y - r, scale: 0, autoAlpha: 1 });
        gsap.to(el, { scale: 1, duration: 0.75, ease: "power3.inOut", onComplete: resolve });
      }),
    reveal: () =>
      new Promise<void>((resolve) => {
        gsap.to(circle.current, {
          scale: 0,
          duration: 0.6,
          ease: "power3.inOut",
          onComplete: () => {
            gsap.set(circle.current, { autoAlpha: 0 });
            resolve();
          },
        });
      }),
  }));

  return (
    <div
      ref={circle}
      aria-hidden="true"
      className="pointer-events-none invisible fixed z-[90] rounded-full bg-[var(--dish-bg)] opacity-0 will-change-transform"
    />
  );
}
