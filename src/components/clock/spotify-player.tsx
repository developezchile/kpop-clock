"use client";

import { useEffect, useState } from "react";
import {
  LogOut,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Speaker,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SpotifyEmbed } from "@/components/clock/spotify-embed";
import { SpotifySearchDialog } from "@/components/clock/spotify-search-dialog";
import { useSpotifyPlayer } from "@/hooks/use-spotify-player";

function formatMs(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

const cardClass =
  "flex w-full flex-col gap-3 rounded-xl border border-white/10 bg-black/40 p-3 text-white backdrop-blur-md";

export function SpotifyPlayer() {
  const {
    status,
    mode,
    error,
    playback,
    playlists,
    login,
    logout,
    retry,
    togglePlay,
    nextTrack,
    previousTrack,
    seek,
    playPlaylist,
    playTrack,
    devices,
    targetDeviceId,
    selectDevice,
  } = useSpotifyPlayer();
  const [nowMs, setNowMs] = useState(0);
  const playing = !!playback && !playback.paused;

  // El SDK solo avisa cambios de estado; la posición se interpola mientras suena
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [playing]);

  if (status === "unconfigured") return <SpotifyEmbed />;

  if (status === "loading" || status === "connecting") {
    return (
      <div className={cardClass}>
        <p className="py-6 text-center text-sm text-white/60">
          Conectando con Spotify…
        </p>
      </div>
    );
  }

  if (status === "logged-out") {
    return (
      <div className={`${cardClass} items-center py-6 text-center`}>
        <Music className="size-6 text-white/50" />
        <p className="text-sm text-white/60">
          Conecta tu cuenta Premium para escuchar música
        </p>
        <Button onClick={login}>Conectar Spotify</Button>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className={`${cardClass} items-center py-6 text-center`}>
        <p className="text-sm text-white/70">{error}</p>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={retry}>
            Reintentar
          </Button>
          <Button variant="ghost" onClick={logout}>
            Cerrar sesión
          </Button>
        </div>
      </div>
    );
  }

  const track = playback?.track ?? null;
  const art = track?.image;
  const duration = playback?.duration ?? 0;
  const elapsed =
    playing && nowMs > playback.timestamp ? nowMs - playback.timestamp : 0;
  const position = Math.min(duration, (playback?.position ?? 0) + elapsed);
  const contextUri = playback?.contextUri ?? null;
  const selectedPlaylist = playlists.some((p) => p.uri === contextUri)
    ? contextUri
    : null;

  return (
    <div className={cardClass}>
      <div className="flex items-center gap-3 [@media(orientation:landscape)]:flex-col [@media(orientation:landscape)]:items-stretch">
        <div className="size-16 shrink-0 overflow-hidden rounded-lg bg-white/5 [@media(orientation:landscape)]:size-auto [@media(orientation:landscape)]:aspect-square">
          {art ? (
            // eslint-disable-next-line @next/next/no-img-element -- portada remota de Spotify
            <img src={art} alt={track?.album ?? ""} className="size-full object-cover" />
          ) : (
            <div className="flex size-full items-center justify-center text-white/30">
              <Music className="size-6" />
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">
            {track?.name ?? "Nada sonando"}
          </p>
          <p className="truncate text-sm text-white/60">
            {track
              ? track.artists
              : "Elige una playlist"}
          </p>
        </div>
      </div>

      <div className="grid gap-1">
        <input
          type="range"
          min={0}
          max={duration || 1}
          value={position}
          onChange={(e) => seek(Number(e.target.value))}
          disabled={!track}
          aria-label="Posición de la canción"
          className="h-1 w-full cursor-pointer accent-white disabled:cursor-default disabled:opacity-40"
        />
        <div className="flex justify-between text-[10px] tabular-nums text-white/50">
          <span>{formatMs(position)}</span>
          <span>{formatMs(duration)}</span>
        </div>
      </div>

      <div className="flex items-center justify-center gap-2">
        <Button
          variant="ghost"
          size="icon-lg"
          onClick={previousTrack}
          disabled={!track}
          aria-label="Canción anterior"
        >
          <SkipBack className="size-5" />
        </Button>
        <Button
          size="icon-lg"
          className="rounded-full bg-white text-black hover:bg-white/80"
          onClick={togglePlay}
          disabled={!track}
          aria-label={playing ? "Pausar" : "Reproducir"}
        >
          {playing ? <Pause className="size-5" /> : <Play className="size-5" />}
        </Button>
        <Button
          variant="ghost"
          size="icon-lg"
          onClick={nextTrack}
          disabled={!track}
          aria-label="Siguiente canción"
        >
          <SkipForward className="size-5" />
        </Button>
      </div>

      <div className="flex items-center gap-1">
        <Select
          items={playlists.map((p) => ({ value: p.uri, label: p.name }))}
          value={selectedPlaylist}
          onValueChange={(uri) => uri && playPlaylist(uri)}
        >
          <SelectTrigger className="min-w-0 flex-1 border-white/10 text-white">
            <SelectValue placeholder="Playlists" />
          </SelectTrigger>
          <SelectContent>
            {playlists.map((p) => (
              <SelectItem key={p.id} value={p.uri}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <SpotifySearchDialog onPlayTrack={playTrack} onPlayPlaylist={playPlaylist} />
        <Button
          variant="ghost"
          size="icon"
          className="text-white/40 hover:text-white"
          onClick={logout}
          aria-label="Cerrar sesión de Spotify"
        >
          <LogOut className="size-4" />
        </Button>
      </div>

      {mode === "remote" && (
        <div className="flex items-center gap-2 text-xs text-white/60">
          <Speaker className="size-4 shrink-0" />
          {devices.length > 0 ? (
            <Select
              items={devices.map((d) => ({ value: d.id, label: d.name }))}
              value={targetDeviceId}
              onValueChange={(id) => id && selectDevice(id)}
            >
              <SelectTrigger size="sm" className="min-w-0 flex-1 border-white/10 text-white">
                <SelectValue placeholder="Elegir dispositivo" />
              </SelectTrigger>
              <SelectContent>
                {devices.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <span>Abre la app de Spotify en la tablet para controlarla</span>
          )}
        </div>
      )}

      {error && <p className="text-xs text-red-300">{error}</p>}
    </div>
  );
}
