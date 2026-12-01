import { NextResponse } from "next/server";

// TheAudioDB ofrece "123" como clave pública gratuita
const AUDIODB_KEY = process.env.THEAUDIODB_API_KEY ?? "123";
// La clave gratuita admite 30 consultas por minuto: no superar ese número de artistas
const AUDIODB_ARTISTS = [
  "BLACKPINK",
  "TWICE",
  "Stray Kids",
  "ILLIT",
  "LE SSERAFIM",
  "NMIXX",
  "Billlie",
  "KATSEYE",
  "aespa",
  "BTS",
  "Red Velvet",
  "ITZY",
  "IVE",
  "NewJeans",
  "(G)I-DLE",
  "EXO",
  "SEVENTEEN",
  "ATEEZ",
  "TOMORROW X TOGETHER",
  "ENHYPEN",
  "MAMAMOO",
  "BABYMONSTER",
  "KISS OF LIFE",
  "STAYC",
  "Kep1er",
  "Dreamcatcher",
  "XG",
  "Hearts2Hearts",
];
const FANART_FIELDS = [
  "strArtistFanart",
  "strArtistFanart2",
  "strArtistFanart3",
  "strArtistFanart4",
] as const;

// Imágenes adicionales de Wikimedia Commons con licencia libre (CC BY / CC0)
const COMMONS_IMAGES: GalleryImage[] = [
  {
    url: "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7b/Ourbirthday%2C_2026.jpg/1920px-Ourbirthday%2C_2026.jpg",
    artist: "Ourbirthday",
    credit: "K-POPIT 케이팝잇 · CC BY 4.0",
    creditUrl: "https://commons.wikimedia.org/wiki/File:Ourbirthday,_2026.jpg",
  },
  {
    url: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f9/TripleS_LOVElution_01.jpg/1920px-TripleS_LOVElution_01.jpg",
    artist: "tripleS",
    credit: "Kyotone · CC0",
    creditUrl: "https://commons.wikimedia.org/wiki/File:TripleS_LOVElution_01.jpg",
  },
  {
    url: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d2/250305_%ED%95%98%EC%B8%A0%ED%88%AC%ED%95%98%EC%B8%A0_Hearts2Hearts_SBS_Radio_Commute.jpg/1920px-250305_%ED%95%98%EC%B8%A0%ED%88%AC%ED%95%98%EC%B8%A0_Hearts2Hearts_SBS_Radio_Commute.jpg",
    artist: "Hearts2Hearts",
    credit: "티비텐 · CC BY 3.0",
    creditUrl: "https://commons.wikimedia.org/wiki/File:250305_%ED%95%98%EC%B8%A0%ED%88%AC%ED%95%98%EC%B8%A0_Hearts2Hearts_SBS_Radio_Commute.jpg",
  },
];

export interface GalleryImage {
  url: string;
  artist: string;
  credit: string;
  creditUrl: string;
}

async function fetchArtistImages(name: string): Promise<GalleryImage[]> {
  const res = await fetch(
    `https://www.theaudiodb.com/api/v1/json/${AUDIODB_KEY}/search.php?s=${encodeURIComponent(name)}`,
    { next: { revalidate: 60 * 60 * 24 } }
  );
  if (!res.ok) return [];

  const data = await res.json();
  const artist: Record<string, string | null> | undefined = data.artists?.[0];
  if (!artist) return [];

  return FANART_FIELDS.flatMap((field) => {
    const url = artist[field];
    return url
      ? [
          {
            url,
            artist: name,
            credit: "TheAudioDB",
            creditUrl: `https://www.theaudiodb.com/artist/${artist.idArtist}`,
          },
        ]
      : [];
  });
}

export async function GET() {
  const results = await Promise.allSettled(AUDIODB_ARTISTS.map(fetchArtistImages));
  const images = [
    ...results.flatMap((r) => (r.status === "fulfilled" ? r.value : [])),
    ...COMMONS_IMAGES,
  ];

  return NextResponse.json({ images });
}
