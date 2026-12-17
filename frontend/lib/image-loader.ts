"use client";

// Uploaded images are stored by the API as /uploads/<uuid>-{480,960,1600}.webp.
// SmartImage hands next/image the size-less form (/uploads/<uuid>.webp) and this loader picks the
// smallest stored variant that covers the requested width. (Passing the -1600 URL straight through
// would make the output equal the input for 1600px images, which Next flags as "loader ignores width".)
// Other images are left untouched.
const WIDTHS = [480, 960, 1600];

export default function loader({ src, width }: { src: string; width: number; quality?: number }) {
  const m = src.match(/^(.*\/uploads\/[0-9a-f]{32})(?:-\d+)?\.webp$/);
  if (!m) return src;
  const w = WIDTHS.find((v) => v >= width) ?? WIDTHS[WIDTHS.length - 1];
  return `${m[1]}-${w}.webp`;
}
