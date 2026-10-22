"use client";

import { useState } from "react";
import type { GalleryImage } from "@/app/api/gallery/route";

interface WallpaperBackgroundProps {
  wallpaper: GalleryImage;
}

// Mantiene la imagen anterior debajo para hacer un fundido cruzado al cambiar
export function WallpaperBackground({ wallpaper }: WallpaperBackgroundProps) {
  const [current, setCurrent] = useState(wallpaper);
  const [previous, setPrevious] = useState<GalleryImage | null>(null);

  if (wallpaper.url !== current.url) {
    setPrevious(current);
    setCurrent(wallpaper);
  }

  return (
    <>
      {previous && (
        <div
          key={previous.url}
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${previous.url})` }}
        />
      )}
      <div
        key={current.url}
        className="absolute inset-0 bg-cover bg-center animate-in fade-in duration-1000"
        style={{ backgroundImage: `url(${current.url})` }}
      />
      <div className="absolute inset-0 bg-gradient-to-br from-black/70 via-black/55 to-black/75" />
    </>
  );
}
