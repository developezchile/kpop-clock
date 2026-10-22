"use client";

import { useEffect, useState } from "react";
import { ListMusic, Music, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  searchSpotify,
  type SpotifySearchResults,
} from "@/hooks/use-spotify-player";

const DEBOUNCE_MS = 400;

interface SpotifySearchDialogProps {
  onPlayTrack: (uri: string) => void;
  onPlayPlaylist: (uri: string) => void;
}

interface ResultRowProps {
  image?: string;
  title: string;
  subtitle: string;
  icon: typeof Music;
  onSelect: () => void;
}

function ResultRow({ image, title, subtitle, icon: Icon, onSelect }: ResultRowProps) {
  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-muted"
      >
        <div className="size-10 shrink-0 overflow-hidden rounded bg-muted">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element -- portada remota de Spotify
            <img src={image} alt="" className="size-full object-cover" />
          ) : (
            <div className="flex size-full items-center justify-center text-muted-foreground">
              <Icon className="size-4" />
            </div>
          )}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{title}</p>
          <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
        </div>
      </button>
    </li>
  );
}

export function SpotifySearchDialog({
  onPlayTrack,
  onPlayPlaylist,
}: SpotifySearchDialogProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SpotifySearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) return;
    let cancelled = false;
    const id = setTimeout(() => {
      setLoading(true);
      searchSpotify(trimmed)
        .then((data) => {
          if (cancelled) return;
          setResults(data);
          setError(null);
        })
        .catch(() => {
          if (!cancelled) setError("No se pudo buscar en Spotify");
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [query]);

  function handleQueryChange(value: string) {
    setQuery(value);
    if (!value.trim()) {
      setResults(null);
      setError(null);
    }
  }

  function select(play: (uri: string) => void, uri: string) {
    play(uri);
    setOpen(false);
  }

  const empty =
    results && results.tracks.length === 0 && results.playlists.length === 0;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="text-white/40 hover:text-white"
            aria-label="Buscar en Spotify"
          />
        }
      >
        <Search className="size-4" />
      </DialogTrigger>
      <DialogContent className="flex max-h-[80vh] flex-col sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Buscar en Spotify</DialogTitle>
        </DialogHeader>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Canción, artista o playlist"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            className="pl-8"
            autoFocus
          />
        </div>
        <ScrollArea className="min-h-0 flex-1">
          {loading && !results && (
            <p className="py-6 text-center text-sm text-muted-foreground">Buscando…</p>
          )}
          {error && <p className="py-6 text-center text-sm text-destructive">{error}</p>}
          {empty && (
            <p className="py-6 text-center text-sm text-muted-foreground">Sin resultados</p>
          )}
          {results && !error && (
            <div className="grid gap-4 pr-2">
              {results.tracks.length > 0 && (
                <section className="grid gap-1">
                  <h3 className="px-2 text-xs font-medium text-muted-foreground">Canciones</h3>
                  <ul>
                    {results.tracks.map((track) => (
                      <ResultRow
                        key={track.id}
                        image={track.image}
                        title={track.name}
                        subtitle={track.artists}
                        icon={Music}
                        onSelect={() => select(onPlayTrack, track.uri)}
                      />
                    ))}
                  </ul>
                </section>
              )}
              {results.playlists.length > 0 && (
                <section className="grid gap-1">
                  <h3 className="px-2 text-xs font-medium text-muted-foreground">Playlists</h3>
                  <ul>
                    {results.playlists.map((playlist) => (
                      <ResultRow
                        key={playlist.id}
                        image={playlist.image}
                        title={playlist.name}
                        subtitle={playlist.owner}
                        icon={ListMusic}
                        onSelect={() => select(onPlayPlaylist, playlist.uri)}
                      />
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
