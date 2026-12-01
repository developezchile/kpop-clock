"use client";

import { useState } from "react";
import { Newspaper, Pause, Play } from "lucide-react";
import { useNews } from "@/hooks/use-news";
import type { NewsItem } from "@/app/api/news/route";

const MS_PER_CHARACTER = 130;

function Headlines({ items, duplicate = false }: { items: NewsItem[]; duplicate?: boolean }) {
  return (
    <ul
      className={`flex shrink-0 items-center ${duplicate ? "news-duplicate" : ""}`}
      aria-hidden={duplicate || undefined}
      inert={duplicate}
    >
      {items.map((item) => (
        <li key={item.url} className="flex shrink-0 items-center whitespace-nowrap">
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded px-1 text-white/85 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-400"
          >
            {item.title}
          </a>
          <span aria-hidden="true" className="mx-4 text-emerald-400">
            •
          </span>
        </li>
      ))}
    </ul>
  );
}

export function NewsBanner() {
  const items = useNews();
  const [paused, setPaused] = useState(false);

  if (items.length === 0) return null;

  // Duración según el largo del texto para que la velocidad sea constante
  const characters = items.reduce((n, item) => n + item.title.length + 6, 0);
  const Icon = paused ? Play : Pause;

  return (
    <section
      aria-label="Noticias de K-pop de Soompi"
      className="relative z-20 flex h-11 shrink-0 items-center border-t border-white/10 bg-black/75 font-[family-name:var(--font-geist)] text-base"
    >
      <div className="flex h-full shrink-0 items-center gap-2 bg-emerald-500/15 px-4 font-semibold text-emerald-400">
        <Newspaper className="size-5" aria-hidden="true" />
        <span>Soompi</span>
      </div>
      <div className="news-viewport min-w-0 flex-1 overflow-hidden">
        <div
          className="news-track flex w-max"
          data-paused={paused}
          style={{ animationDuration: `${characters * MS_PER_CHARACTER}ms` }}
        >
          <Headlines items={items} />
          <Headlines items={items} duplicate />
        </div>
      </div>
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? "Reanudar noticias" : "Pausar noticias"}
        className="news-toggle flex size-11 shrink-0 items-center justify-center text-white/60 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-400"
      >
        <Icon className="size-4" aria-hidden="true" />
      </button>
    </section>
  );
}
