/** Soft looping steam wisps rising from the hero plate (decorative). */
const wisps = [
  { left: "38%", delay: "0s", drift: "-10px", scale: 1 },
  { left: "50%", delay: "1.3s", drift: "12px", scale: 1.25 },
  { left: "60%", delay: "2.6s", drift: "-6px", scale: 0.9 },
  { left: "45%", delay: "3.4s", drift: "8px", scale: 0.8 },
];

export default function Steam() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute bottom-[46%] left-1/2 h-[55%] w-[34%] -translate-x-1/2"
    >
      {wisps.map((w, i) => (
        <svg
          key={i}
          viewBox="0 0 40 120"
          className="steam-wisp absolute bottom-0 w-[26%] blur-[6px]"
          style={
            {
              left: w.left,
              "--delay": w.delay,
              "--drift": w.drift,
              height: `${70 * w.scale}%`,
            } as React.CSSProperties
          }
        >
          <path
            d="M20 118C8 100 32 86 20 68S8 36 20 20 26 6 22 0"
            fill="none"
            stroke="rgba(255,248,236,.9)"
            strokeWidth="9"
            strokeLinecap="round"
          />
        </svg>
      ))}
    </div>
  );
}
