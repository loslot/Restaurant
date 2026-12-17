"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { Draggable, gsap, useGSAP } from "@/lib/gsap";
import { prefersReducedMotion } from "@/lib/hooks";
import { imageOf, type Dish } from "@/lib/types";
import SmartImage from "./SmartImage";
import Steam from "./Steam";

type Props = {
  dishes: Dish[];
  active: number;
  /** Dish drawn on the hero plate (lags `active` while the swap animates). */
  shown: Dish;
  onSelect: (index: number) => void;
  reduced: boolean;
};

/** Rotation (deg) that brings dish `i` to the front, nearest to `from`. */
const nearest = (i: number, step: number, from: number) => {
  const base = -i * step;
  return base + Math.round((from - base) / 360) * 360;
};

export default function DishBoard({ dishes, active, shown, onSelect, reduced }: Props) {
  const n = dishes.length;
  const step = 360 / n;
  const box = useRef<HTMLDivElement>(null);
  const rotor = useRef<HTMLDivElement>(null);
  const state = useRef({ rot: 0, target: 0 });
  const set = useRef<(v: number) => void>(() => {});
  const spin = useRef<gsap.core.Tween | null>(null);
  const select = useRef(onSelect);
  select.current = onSelect;

  useGSAP(
    () => {
      const apply = gsap.quickSetter(rotor.current, "rotation", "deg") as (v: number) => void;
      set.current = (v) => {
        state.current.rot = v;
        apply(v);
      };
      set.current(state.current.target);

      // Drag a hidden proxy horizontally; its x maps to board rotation. Inertia + snap per plate.
      const proxy = document.createElement("div");
      const degPerPx = () => 220 / (box.current?.offsetWidth || 600);
      const finish = () => {
        const target = Math.round(state.current.rot / step) * step;
        state.current.target = target;
        select.current((((-target / step) % n) + n) % n);
      };
      const [drag] = Draggable.create(proxy, {
        type: "x",
        trigger: box.current,
        inertia: true,
        allowNativeTouchScrolling: true,
        dragClickables: true,
        onPress() {
          spin.current?.kill();
          gsap.set(proxy, { x: -state.current.rot / degPerPx() });
          this.update();
        },
        onDrag() {
          set.current(-this.x * degPerPx());
        },
        onThrowUpdate() {
          set.current(-this.x * degPerPx());
        },
        snap: {
          x: (endX: number) => {
            const k = degPerPx();
            return -(Math.round((-endX * k) / step) * step) / k;
          },
        },
        onThrowComplete: finish,
      });

      if (prefersReducedMotion()) return () => drag.kill();

      // Load intro: spin in from -30°, plates drop one by one.
      const p = { r: state.current.target - 30 };
      spin.current = gsap.to(p, { r: state.current.target, delay: 0.15, duration: 1.8, ease: "expo.out", onUpdate: () => set.current(p.r) });
      gsap
        .timeline({ delay: 0.15 })
        .from("[data-board-plane]", { opacity: 0, scale: 0.85, duration: 1.2, ease: "expo.out" }, 0)
        .from("[data-drop]", { scale: 1.6, opacity: 0, duration: 0.7, ease: "back.out(2.2)", stagger: 0.08 }, 0.35)
        .from("[data-hero-plate-drop]", { scale: 1.5, opacity: 0, duration: 0.9, ease: "back.out(1.8)" }, 0.8);
      return () => drag.kill();
    },
    { scope: box, dependencies: [n] },
  );

  // Tabs, arrows, keys or panels changed the dish → turn the board.
  useEffect(() => {
    const target = nearest(active, step, state.current.target);
    if (target === state.current.target) return;
    state.current.target = target;
    spin.current?.kill();
    if (reduced) {
      set.current(target);
      return;
    }
    const p = { r: state.current.rot };
    spin.current = gsap.to(p, { r: target, duration: 1.1, ease: "expo.out", onUpdate: () => set.current(p.r) });
  }, [active, step, reduced]);

  const hero = imageOf(shown, "hero_plate");
  const bowl = Math.min(19, 120 / n);

  return (
    <div
      ref={box}
      data-cursor="drag"
      role="group"
      aria-roledescription="rotating serving board"
      aria-label={`Serving board with ${shown.subtitle || shown.name} on the hero plate. Drag or swipe sideways to turn it, or use the dish tabs.`}
      className="board-box relative mx-auto touch-pan-y select-none"
      style={{ perspective: "calc(var(--bw) * 2.4)" }}
    >
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-[56%] h-[46%] w-[104%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgb(0_0_0/0.45),transparent)]"
      />
      <div className="breathe absolute inset-0" style={{ transformStyle: "preserve-3d" }}>
        <div
          data-board-plane
          className="absolute left-0 top-1/2 aspect-square w-full"
          style={{ transform: "translateY(-50%) rotateX(62deg)", transformStyle: "preserve-3d" }}
        >
          {/* Board thickness */}
          {[16, 12, 8, 4].map((z, i) => (
            <div
              key={z}
              aria-hidden="true"
              className="absolute inset-[1%] rounded-full"
              style={{ transform: `translateZ(-${z}px)`, background: ["#3E2612", "#5A381B", "#6E4524", "#7E5129"][i] }}
            />
          ))}

          <div ref={rotor} className="absolute inset-0" style={{ transformStyle: "preserve-3d" }}>
            <Image src="/images/decor/olive-board.svg" alt="" fill unoptimized preload draggable={false} className="pointer-events-none" />
            {dishes.map((d, i) => {
              const angle = 90 + i * step;
              const isActive = i === active;
              const top = imageOf(d, "top_view");
              const icon = d.ingredients[0]?.icon_url;
              return (
                <div key={d.id}>
                  <div
                    className="absolute left-1/2 top-1/2"
                    style={{
                      width: `${bowl}%`,
                      transform: `translate(-50%, -50%) rotate(${angle}deg) translateX(calc(var(--bw) * 0.355)) rotate(${-angle}deg)`,
                    }}
                  >
                    <div data-drop>
                      <div
                        className="relative transition-[transform,opacity] duration-700 ease-out-expo"
                        style={{ opacity: isActive ? 0 : 1, transform: isActive ? "scale(0.6)" : "scale(1)" }}
                      >
                        <div aria-hidden="true" className="absolute inset-[-6%] translate-x-[4%] translate-y-[6%] rounded-full bg-[radial-gradient(closest-side,rgb(40_20_5/0.55),transparent)]" />
                        <SmartImage
                          src={top?.url}
                          width={top?.width ?? 1}
                          height={top?.height ?? 1}
                          alt=""
                          sizes="12vw"
                          draggable={false}
                          className="pointer-events-none relative h-auto w-full"
                        />
                      </div>
                    </div>
                    <div aria-hidden="true" className="absolute inset-[12%] rounded-full border-2 border-dashed border-[#F3D9AE]/45 transition-opacity duration-700" style={{ opacity: isActive ? 1 : 0 }} />
                  </div>

                  {icon && (
                    <div
                      className="absolute left-1/2 top-1/2 w-[9%]"
                      style={{
                        transform: `translate(-50%, -50%) rotate(${angle + step / 2}deg) translateX(calc(var(--bw) * 0.405)) rotate(${-angle - step / 2}deg)`,
                      }}
                    >
                      <div data-drop className="relative aspect-square rounded-full border-[3px] border-ceramic bg-[#FBF7EE] shadow-[3px_6px_10px_rgb(40_20_5/0.45)]">
                        <SmartImage src={icon} width={96} height={96} alt="" sizes="5vw" draggable={false} className="absolute inset-[16%] h-[68%] w-[68%] object-contain" />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="absolute left-1/2 top-1/2 w-[47%]" style={{ transform: "translate(-50%,-50%) translateZ(2px)" }}>
            <div data-hero-plate-drop>
              <div data-hero-plate className="relative">
                <div aria-hidden="true" className="absolute inset-[-5%] translate-x-[3%] translate-y-[7%] rounded-full bg-[radial-gradient(closest-side,rgb(40_20_5/0.6),transparent)]" />
                <SmartImage
                  src={hero?.url}
                  width={hero?.width ?? 1}
                  height={hero?.height ?? 1}
                  alt={hero?.alt || shown.subtitle}
                  blur={hero?.blur_data_url}
                  preload
                  sizes="(min-width: 1280px) 22vw, 45vw"
                  draggable={false}
                  className="pointer-events-none relative h-auto w-full"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
      {!reduced && <Steam />}
    </div>
  );
}
