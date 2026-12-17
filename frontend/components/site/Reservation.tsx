"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { text, type ApiError } from "@/lib/types";
import MagneticButton from "./MagneticButton";
import { useSite } from "./SiteExperience";

const pad = (n: number) => String(n).padStart(2, "0");
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const SLOTS = Array.from({ length: 22 }, (_, i) => {
  const m = 11 * 60 + 30 + i * 30;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
});

const schema = z.object({
  name: z.string().trim().min(2, "Tell us who the table is for (at least 2 letters).").max(120),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d\s().-]{7,24}$/, "Use digits, spaces or + — e.g. +855 12 345 678.")
    .refine((v) => {
      const d = v.replace(/\D/g, "").length;
      return d >= 7 && d <= 15;
    }, "A phone number has 7 to 15 digits."),
  email: z.email("That email address doesn't look right."),
  date: z
    .string()
    .min(1, "Pick a date.")
    .refine((v) => v >= today(), "That date has already passed."),
  time: z.string().refine((v) => SLOTS.includes(v), "Pick a time between 11:30 and 22:00."),
  guests: z.coerce.number<string>().int().min(1, "At least one guest.").max(12, "For more than 12, please call us."),
  note: z.string().max(500, "Keep the note under 500 characters."),
});
type Input = z.input<typeof schema>;
type Output = z.output<typeof schema>;

function Check() {
  return (
    <svg viewBox="0 0 52 52" className="h-16 w-16 text-ceramic" aria-hidden="true">
      <circle cx="26" cy="26" r="24" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="151" strokeDashoffset="151" className="motion-safe:animate-[draw_0.7s_ease-out_forwards] motion-reduce:[stroke-dashoffset:0]" />
      <path d="M15 27l7 7 15-16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="40" strokeDashoffset="40" className="motion-safe:animate-[draw_0.4s_0.6s_ease-out_forwards] motion-reduce:[stroke-dashoffset:0]" />
    </svg>
  );
}

export default function Reservation() {
  const { site, prefill } = useSite();
  const [done, setDone] = useState<Output | null>(null);
  const [serverError, setServerError] = useState("");
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Input, unknown, Output>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", phone: "", email: "", date: "", time: "", guests: "2", note: "" },
    mode: "onTouched",
  });

  useEffect(() => {
    if (!prefill) return;
    setDone(null);
    setValue("note", `I'd like the ${prefill.dish.subtitle || prefill.dish.name}, please.`);
  }, [prefill, setValue]);

  const onSubmit = async (data: Output) => {
    setServerError("");
    const res = await fetch("/api/reservations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }).catch(() => null);
    if (!res) return setServerError("We couldn't reach the restaurant. Check your connection and try again.");
    if (res.ok) {
      setDone(data);
      reset();
      requestAnimationFrame(() => document.getElementById("reserve-success")?.focus());
      return;
    }
    const body = (await res.json().catch(() => null)) as ApiError | null;
    body?.error.details?.forEach((d) => {
      if (d.field in schema.shape) setError(d.field as keyof Input, { message: d.message });
    });
    setServerError(body?.error.message ?? "Something went wrong. Please try again.");
  };

  const field = "mt-2 w-full border-b border-ink/30 bg-transparent pb-3 font-serif text-2xl outline-none transition-colors placeholder:text-ink/40 focus:border-ink aria-[invalid=true]:border-[#B3261E]";
  const Err = ({ name }: { name: keyof Input }) =>
    errors[name] ? (
      <p id={`reserve-${name}-err`} className="mt-2 font-mono text-xs text-[#B3261E]">
        {errors[name]?.message}
      </p>
    ) : null;
  const aria = (name: keyof Input) => ({
    id: `reserve-${name}`,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `reserve-${name}-err` : undefined,
  });

  return (
    <section id="reserve" aria-labelledby="reserve-title" className="grain relative overflow-hidden bg-cream text-ink [--focus:var(--color-ink)] [--fg:var(--color-ink)] [--bg:var(--color-cream)]">
      <div className="mx-auto grid max-w-[1700px] gap-16 px-5 py-24 md:px-10 xl:grid-cols-[1fr_1.1fr] xl:py-36 2xl:px-14">
        <div>
          <p className="label">{text(site, "reservation", "label", "—— PRENOTA · RESERVE")}</p>
          <h2 id="reserve-title" className="extrude mt-6 font-display text-[clamp(4rem,10vw,10rem)] uppercase leading-[0.88] [--fill:var(--color-ink)] [--side:#00000033]">
            {text(site, "reservation", "headline", "PULL UP A CHAIR.")}
          </h2>
          <p className="mt-8 max-w-md font-serif text-2xl italic leading-snug text-ink/80">{text(site, "reservation", "body")}</p>

          <div className="mt-14 grid gap-10 sm:grid-cols-2">
            <div>
              <h3 className="label text-ink/70">Opening hours</h3>
              <table className="mt-4 w-full font-body text-[15px]">
                <tbody>
                  {site.opening_hours.map((h) => (
                    <tr key={h.days} className="border-t border-ink/15">
                      <th scope="row" className="label py-2 pr-4 text-left font-normal">
                        {h.days}
                      </th>
                      <td className="py-2">{h.hours}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div>
              <h3 className="label text-ink/70">Find us</h3>
              <address className="mt-4 font-body text-[15px] not-italic leading-7">
                {site.address}
                <br />
                <a className="underline-offset-4 hover:underline" href={`tel:${site.phone.replace(/[^\d+]/g, "")}`}>
                  {site.phone}
                </a>
              </address>
            </div>
          </div>
        </div>

        <div className="rounded-[28px] bg-white/60 p-6 shadow-[0_30px_80px_-40px_rgba(26,20,15,0.35)] md:p-10">
          {done ? (
            <div role="status" className="flex min-h-[420px] flex-col items-start justify-center">
              <Check />
              <h3 id="reserve-success" tabIndex={-1} className="mt-6 font-serif text-4xl outline-none md:text-5xl">
                {text(site, "reservation", "success_title", "Grazie! The table is yours.")}
              </h3>
              <p className="mt-4 max-w-md font-body text-lg text-ink/80">
                {done.name.split(" ")[0]}, a table for {done.guests} on{" "}
                {new Date(`${done.date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })} at {done.time}.{" "}
                {text(site, "reservation", "success_body")}
              </p>
              <button type="button" onClick={() => setDone(null)} className="pill mt-8 text-ink [--sweep:var(--color-ink)] hover:text-cream">
                Book another table
              </button>
            </div>
          ) : (
            <form noValidate onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 gap-x-8 gap-y-8 md:grid-cols-2">
              <div className="md:col-span-2">
                <label htmlFor="reserve-name" className="label text-ink/70">
                  Name
                </label>
                <input {...register("name")} {...aria("name")} autoComplete="name" placeholder="Your name" className={field} />
                <Err name="name" />
              </div>
              <div>
                <label htmlFor="reserve-phone" className="label text-ink/70">
                  Phone
                </label>
                <input {...register("phone")} {...aria("phone")} type="tel" autoComplete="tel" placeholder="+855 12 345 678" className={field} />
                <Err name="phone" />
              </div>
              <div>
                <label htmlFor="reserve-email" className="label text-ink/70">
                  Email
                </label>
                <input {...register("email")} {...aria("email")} type="email" autoComplete="email" placeholder="you@example.com" className={field} />
                <Err name="email" />
              </div>
              <div>
                <label htmlFor="reserve-date" className="label text-ink/70">
                  Date
                </label>
                <input {...register("date")} {...aria("date")} type="date" min={today()} className={field} />
                <Err name="date" />
              </div>
              <div>
                <label htmlFor="reserve-time" className="label text-ink/70">
                  Time
                </label>
                <select {...register("time")} {...aria("time")} className={`${field} appearance-none`}>
                  <option value="">Choose a time</option>
                  {SLOTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <Err name="time" />
              </div>
              <div>
                <label htmlFor="reserve-guests" className="label text-ink/70">
                  Guests
                </label>
                <select {...register("guests")} {...aria("guests")} className={`${field} appearance-none`}>
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i} value={i + 1}>
                      {i + 1} {i ? "guests" : "guest"}
                    </option>
                  ))}
                </select>
                <Err name="guests" />
              </div>
              <div className="md:col-span-2">
                <label htmlFor="reserve-note" className="label text-ink/70">
                  Note (optional)
                </label>
                <textarea {...register("note")} {...aria("note")} rows={3} placeholder="Allergies, a birthday, a plate you have your eye on…" className={`${field} resize-none text-xl`} />
                <Err name="note" />
              </div>
              <div className="flex flex-wrap items-center gap-4 md:col-span-2">
                <MagneticButton type="submit" variant="filled" disabled={isSubmitting} aria-busy={isSubmitting}>
                  {isSubmitting ? "Sending…" : "Reserve the table"}
                </MagneticButton>
                {serverError && (
                  <p role="alert" className="font-mono text-xs text-[#B3261E]">
                    {serverError}
                  </p>
                )}
              </div>
            </form>
          )}
        </div>
      </div>

      <footer className="label mx-auto flex max-w-[1700px] flex-col items-center justify-between gap-3 border-t border-ink/15 px-5 py-6 text-ink/70 md:flex-row md:px-10 2xl:px-14">
        <p>
          © {new Date().getFullYear()} {site.restaurant_name}
        </p>
        <p>{site.tagline}</p>
      </footer>
    </section>
  );
}
