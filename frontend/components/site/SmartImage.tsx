"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";

type Props = {
  src: string | null | undefined;
  width: number;
  height: number;
  alt: string;
  blur?: string | null;
  sizes?: string;
  preload?: boolean;
  className?: string;
  style?: CSSProperties;
  draggable?: boolean;
};

/**
 * next/image that never breaks the layout: when the URL is empty or fails to load,
 * it renders a neutral placeholder with exactly the same aspect ratio.
 */
export default function SmartImage({ src, width, height, alt, blur, sizes, preload, className = "", style, draggable }: Props) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        className={`block rounded-full bg-[repeating-linear-gradient(45deg,rgb(255_255_255/0.08)_0_8px,transparent_8px_16px)] outline-1 -outline-offset-1 outline-dashed outline-current/30 ${className}`}
        style={{ aspectRatio: `${width} / ${height}`, ...style }}
      />
    );
  }
  return (
    <Image
      src={src.replace(/(\/uploads\/[0-9a-f]{32})-\d+\.webp$/, "$1.webp")}
      width={width}
      height={height}
      alt={alt}
      sizes={sizes}
      preload={preload}
      loading={preload ? undefined : "lazy"}
      placeholder={blur ? "blur" : "empty"}
      blurDataURL={blur ?? undefined}
      draggable={draggable}
      onError={() => setFailed(true)}
      className={className}
      style={style}
    />
  );
}
