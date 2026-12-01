"use client";

import { useEffect, useState } from "react";
import type { NewsItem } from "@/app/api/news/route";

const REFRESH_MS = 15 * 60_000;

export function useNews() {
  const [items, setItems] = useState<NewsItem[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch("/api/news");
        if (!res.ok) return;
        const data = (await res.json()) as { items: NewsItem[] };
        if (cancelled || data.items.length === 0) return;
        // Conserva la referencia si no hay novedades, para no reiniciar el banner
        setItems((prev) =>
          JSON.stringify(prev) === JSON.stringify(data.items) ? prev : data.items
        );
      } catch {
        // sin conexión: se mantienen los titulares anteriores
      }
    }

    load();
    const id = setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  return items;
}
