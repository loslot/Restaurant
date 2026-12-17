"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "@/lib/gsap";
import { useFinePointer, useReducedMotion } from "@/lib/hooks";

type Mode = "default" | "link" | "drag" | "view";

/** Cream dot + trailing ring. The ring grows and shows DRAG over boards and VIEW over plates. */
export default function CustomCursor() {
  const fine = useFinePointer();
  const reduced = useReducedMotion();
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>("default");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!fine) return;
    const html = document.documentElement;
    html.classList.add("has-cursor");
    const fast = reduced ? 0.01 : 0.12;
    const slow = reduced ? 0.01 : 0.45;
    const dx = gsap.quickTo(dot.current, "x", { duration: fast, ease: "power3.out" });
    const dy = gsap.quickTo(dot.current, "y", { duration: fast, ease: "power3.out" });
    const rx = gsap.quickTo(ring.current, "x", { duration: slow, ease: "power3.out" });
    const ry = gsap.quickTo(ring.current, "y", { duration: slow, ease: "power3.out" });

    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      dx(e.clientX);
      dy(e.clientY);
      rx(e.clientX);
      ry(e.clientY);
      setVisible(true);
    };
    const over = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      const tagged = t.closest<HTMLElement>("[data-cursor]");
      if (tagged) setMode(tagged.dataset.cursor as Mode);
      else if (t.closest("a, button, label, select, input, textarea")) setMode("link");
      else setMode("default");
    };
    const leave = () => setVisible(false);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerover", over);
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      html.classList.remove("has-cursor");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerover", over);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, [fine, reduced]);

  if (!fine) return null;
  const big = mode === "drag" || mode === "view";

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[300] mix-blend-normal" style={{ opacity: visible ? 1 : 0, transition: "opacity .3s" }}>
      <div ref={ring} className="absolute left-0 top-0">
        <div
          className="-ml-10 -mt-10 grid h-20 w-20 place-items-center rounded-full border border-cream transition-[transform,background-color] duration-500 ease-out-expo"
          style={{
            transform: `scale(${big ? 1 : mode === "link" ? 0.6 : 0.42})`,
            backgroundColor: big ? "var(--color-cream)" : "transparent",
          }}
        >
          <span className="label text-[var(--dish-bg)] transition-opacity duration-300" style={{ opacity: big ? 1 : 0 }}>
            {mode === "view" ? "VIEW" : "DRAG"}
          </span>
        </div>
      </div>
      <div ref={dot} className="absolute left-0 top-0">
        <div className="-ml-[3px] -mt-[3px] h-1.5 w-1.5 rounded-full bg-cream shadow-[0_0_0_1px_rgb(0_0_0/0.15)] transition-opacity duration-300" style={{ opacity: big ? 0 : 1 }} />
      </div>
    </div>
  );
}
