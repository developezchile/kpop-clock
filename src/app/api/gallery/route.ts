import { NextResponse } from "next/server";

// TheAudioDB ofrece "123" como clave pública gratuita
const AUDIODB_KEY = process.env.THEAUDIODB_API_KEY ?? "123";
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
];
const FANART_FIELDS = [
  "strArtistFanart",
  "strArtistFanart2",
  "strArtistFanart3",
  "strArtistFanart4",
] as const;

// Artistas que no están en TheAudioDB: imágenes de Wikimedia Commons (CC BY)
const COMMONS_IMAGES: GalleryImage[] = [
  {
    url: "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7b/Ourbirthday%2C_2026.jpg/1920px-Ourbirthday%2C_2026.jpg",
    artist: "Ourbirthday",
    credit: "K-POPIT 케이팝잇 · CC BY 4.0",
    creditUrl: "https://commons.wikimedia.org/wiki/File:Ourbirthday,_2026.jpg",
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
            artist: artist.strArtist ?? name,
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
