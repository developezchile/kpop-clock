"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { GalleryImage } from "@/app/api/gallery/route";

const ENABLED_KEY = "reloj:wallpaper-enabled";
const ROTATE_MS = 60_000;

function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function preload(url: string) {
  return new Promise<void>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = reject;
    img.src = url;
  });
}

export function useWallpaper() {
  const [enabled, setEnabled] = useState(false);
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [index, setIndex] = useState(0);
  const [wallpaper, setWallpaper] = useState<GalleryImage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const failuresRef = useRef(0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- persisted state only readable after mount
    setEnabled(window.localStorage.getItem(ENABLED_KEY) === "true");
  }, []);

  // Descarga la galería una sola vez, cuando se activa el fondo
  useEffect(() => {
    if (!enabled || images.length > 0) return;
    let cancelled = false;
    fetch("/api/gallery")
      .then((res) => {
        if (!res.ok) throw new Error("request failed");
        return res.json() as Promise<{ images: GalleryImage[] }>;
      })
      .then((data) => {
        if (cancelled) return;
        if (data.images.length === 0) throw new Error("empty gallery");
        setImages(shuffle(data.images));
        setError(null);
      })
      .catch(() => {
        if (!cancelled) setError("No se pudo cargar la galería");
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, images.length]);

  // Muestra la imagen actual solo cuando ya está precargada; si falla, salta a la siguiente
  useEffect(() => {
    if (!enabled || images.length === 0) return;
    const image = images[index % images.length];
    let cancelled = false;
    preload(image.url)
      .then(() => {
        if (cancelled) return;
        failuresRef.current = 0;
        setWallpaper(image);
      })
      .catch(() => {
        if (cancelled) return;
        failuresRef.current += 1;
        if (failuresRef.current < images.length) setIndex((i) => i + 1);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, images, index]);

  useEffect(() => {
    if (!enabled || images.length === 0) return;
    const id = setInterval(() => setIndex((i) => i + 1), ROTATE_MS);
    return () => clearInterval(id);
  }, [enabled, images.length]);

  const toggleWallpaper = useCallback((next: boolean) => {
    setEnabled(next);
    window.localStorage.setItem(ENABLED_KEY, String(next));
  }, []);

  return { enabled, toggleWallpaper, wallpaper, error };
}
