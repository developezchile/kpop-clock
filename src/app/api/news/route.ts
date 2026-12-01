import { NextResponse } from "next/server";

const FEED_URL = "https://www.soompi.com/feed";
const MAX_ITEMS = 20;

export interface NewsItem {
  title: string;
  url: string;
  summary: string;
  date: number; // milisegundos; 0 si se desconoce
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decode(text: string) {
  return text
    .replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1")
    .replace(/&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]+);/gi, (match, entity: string) => {
      if (entity[0] !== "#") return ENTITIES[entity.toLowerCase()] ?? match;
      const code = /^#x/i.test(entity)
        ? parseInt(entity.slice(2), 16)
        : parseInt(entity.slice(1), 10);
      return code <= 0x10ffff ? String.fromCodePoint(code) : match;
    })
    .trim();
}

function readTag(xml: string, tag: string) {
  const match = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`));
  return match ? decode(match[1]) : "";
}

// El feed entrega un extracto en HTML: primer párrafo + enlace "Continue reading"
function readSummary(item: string) {
  const html = item.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>/)?.[1] ?? "";
  return decode(
    html
      .replace(/<p>The post [\s\S]*$/, "")
      .replace(/<a class="more-link"[\s\S]*?<\/a>/g, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
  );
}

// Soompi mezcla música con series: se queda solo con las noticias de K-pop
function isKpop(item: string) {
  const categories = [...item.matchAll(/<category>([\s\S]*?)<\/category>/g)].map(([, c]) =>
    decode(c)
  );
  return (
    !categories.includes("TV/Film") &&
    (categories.includes("kpop") || categories.includes("Music"))
  );
}

function parseFeed(xml: string): NewsItem[] {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)]
    .filter(([, item]) => isKpop(item))
    .map(([, item]) => ({
      title: readTag(item, "title"),
      url: readTag(item, "link"),
      summary: readSummary(item),
      date: Date.parse(readTag(item, "pubDate")) || 0,
    }))
    .filter((item) => item.title && item.url.startsWith("https://"))
    .sort((a, b) => b.date - a.date)
    .slice(0, MAX_ITEMS);
}

// Se genera por petición; solo se cachea la descarga del feed
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const res = await fetch(FEED_URL, {
      next: { revalidate: 60 * 15 },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`feed responded ${res.status}`);
    return NextResponse.json({ items: parseFeed(await res.text()) });
  } catch {
    return NextResponse.json({ items: [] }, { status: 502 });
  }
}
