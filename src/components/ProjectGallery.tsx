"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export interface GalleryPhoto {
  src: string;
  alt: string;
}

/** Large selected photo with a thumbnail strip; the first photo is the cover. */
export default function ProjectGallery({ photos }: { photos: GalleryPhoto[] }) {
  const [selected, setSelected] = useState(0);
  const current = photos[selected] ?? photos[0];
  if (!current) return null;

  return (
    <div className="space-y-3">
      <div className="relative aspect-[16/10] overflow-hidden rounded-3xl bg-neutral-200 shadow-card">
        {/* eslint-disable-next-line @next/next/no-img-element -- served from R2 via /media; optimisation comes with Cloudflare Images */}
        <img src={current.src} alt={current.alt} className="absolute inset-0 h-full w-full object-cover" />
      </div>

      {photos.length > 1 && (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {photos.map((photo, index) => (
            <button
              key={photo.src}
              type="button"
              onClick={() => setSelected(index)}
              aria-label={`Show photo ${index + 1} of ${photos.length}`}
              aria-current={index === selected}
              className={cn(
                "relative h-20 w-28 shrink-0 overflow-hidden rounded-xl border-2 transition",
                index === selected ? "border-gold" : "border-transparent opacity-70 hover:opacity-100",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.src} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
