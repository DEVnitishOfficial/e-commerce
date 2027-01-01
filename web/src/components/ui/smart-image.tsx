"use client";

import { ImageOff } from "lucide-react";
import Image, { type ImageProps } from "next/image";
import { useState } from "react";
import { cn } from "@/lib/cn";

// Keep in step with images.remotePatterns in next.config.ts
const OPTIMISED_IMAGE_HOSTS = ["images.unsplash.com"];

/**
 * A photo that fills its parent. An admin can enter any image address, so other hosts are shown
 * without optimising, and a photo that fails to load is replaced instead of looking broken.
 */
export function SmartImage({
  src,
  alt,
  className,
  preload,
  ...props
}: ImageProps & { src: string }) {
  const [failedSrc, setFailedSrc] = useState<string>();

  if (failedSrc === src) {
    return (
      <div
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        className="absolute inset-0 grid place-items-center bg-mist text-line-strong"
      >
        <ImageOff aria-hidden className="size-8" />
      </div>
    );
  }
  return (
    <Image
      fill
      src={src}
      alt={alt}
      unoptimized={!OPTIMISED_IMAGE_HOSTS.some((host) => src.startsWith(`https://${host}/`))}
      preload={preload}
      // The main photo of a page comes before everything else.
      fetchPriority={preload ? "high" : undefined}
      onError={() => setFailedSrc(src)}
      className={cn("object-cover", className)}
      {...props}
    />
  );
}
