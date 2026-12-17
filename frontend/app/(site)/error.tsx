"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-svh place-items-center bg-night p-10 text-center text-cream">
      <div>
        <h1 className="font-display text-6xl uppercase">The kitchen is busy</h1>
        <p className="mt-4 font-body text-lg text-cream/80">We couldn&apos;t load the menu just now.</p>
        <button type="button" onClick={reset} className="pill mt-8 text-cream [--sweep:var(--color-cream)] hover:text-night">
          Try again
        </button>
      </div>
    </main>
  );
}
