"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getSpotifyToken,
  handleSpotifyRedirect,
  hasSpotifySession,
  loginWithSpotify,
  logoutFromSpotify,
  spotifyApi,
  spotifyConfigured,
} from "@/lib/spotify-auth";

const SDK_SRC = "https://sdk.scdn.co/spotify-player.js";

export type SpotifyStatus =
  | "unconfigured"
  | "loading"
  | "logged-out"
  | "connecting"
  | "ready"
  | "error";

export interface SpotifyPlaylist {
  id: string;
  name: string;
  uri: string;
}

export interface SpotifySearchResults {
  tracks: { id: string; uri: string; name: string; artists: string; image?: string }[];
  playlists: { id: string; uri: string; name: string; owner: string; image?: string }[];
}

interface ApiImage {
  url: string;
}

interface ApiSearchResponse {
  tracks?: {
    items: ({
      id: string;
      uri: string;
      name: string;
      artists: { name: string }[];
      album: { images: ApiImage[] };
    } | null)[];
  };
  playlists?: {
    items: ({
      id: string;
      uri: string;
      name: string;
      owner: { display_name?: string };
      images: ApiImage[] | null;
    } | null)[];
  };
}

// La imagen más chica de Spotify viene al final del arreglo
function smallestImage(images: ApiImage[] | null | undefined) {
  return images?.at(-1)?.url;
}

export async function searchSpotify(query: string): Promise<SpotifySearchResults> {
  const params = new URLSearchParams({ q: query, type: "track,playlist", limit: "10" });
  const data = await spotifyApi<ApiSearchResponse>(`/search?${params}`);
  return {
    tracks: (data?.tracks?.items ?? [])
      .filter((t) => t !== null)
      .map((t) => ({
        id: t.id,
        uri: t.uri,
        name: t.name,
        artists: t.artists.map((a) => a.name).join(", "),
        image: smallestImage(t.album.images),
      })),
    playlists: (data?.playlists?.items ?? [])
      .filter((p) => p !== null)
      .map((p) => ({
        id: p.id,
        uri: p.uri,
        name: p.name,
        owner: p.owner.display_name ?? "",
        image: smallestImage(p.images),
      })),
  };
}

let sdkPromise: Promise<void> | null = null;

function loadSdk() {
  if (window.Spotify) return Promise.resolve();
  sdkPromise ??= new Promise<void>((resolve, reject) => {
    window.onSpotifyWebPlaybackSDKReady = () => resolve();
    const script = document.createElement("script");
    script.src = SDK_SRC;
    script.async = true;
    script.onerror = () => {
      sdkPromise = null;
      reject(new Error("sdk load failed"));
    };
    document.body.appendChild(script);
  });
  return sdkPromise;
}

export function useSpotifyPlayer() {
  const [status, setStatus] = useState<SpotifyStatus>(
    spotifyConfigured ? "loading" : "unconfigured"
  );
  const [error, setError] = useState<string | null>(null);
  const [playback, setPlayback] = useState<Spotify.PlaybackState | null>(null);
  const [playlists, setPlaylists] = useState<SpotifyPlaylist[]>([]);
  const [session, setSession] = useState(0);
  const playerRef = useRef<Spotify.Player | null>(null);
  const deviceIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!spotifyConfigured) return;
    let cancelled = false;
    let player: Spotify.Player | null = null;

    function fail(message: string) {
      if (cancelled) return;
      setError(message);
      setStatus("error");
    }

    async function start() {
      try {
        await handleSpotifyRedirect();
      } catch {
        fail("No se pudo iniciar sesión en Spotify");
        return;
      }
      if (cancelled) return;
      if (!hasSpotifySession()) {
        setStatus("logged-out");
        return;
      }

      setStatus("connecting");
      await loadSdk();
      if (cancelled || !window.Spotify) return;

      player = new window.Spotify.Player({
        name: "Reloj",
        volume: 0.7,
        getOAuthToken: (cb) => {
          getSpotifyToken().then(cb, () => {
            logoutFromSpotify();
            if (!cancelled) setStatus("logged-out");
          });
        },
      });
      playerRef.current = player;

      player.addListener("ready", ({ device_id }) => {
        deviceIdRef.current = device_id;
        if (cancelled) return;
        setStatus("ready");
        setError(null);
        // Deja este navegador como dispositivo activo, sin empezar a reproducir
        spotifyApi("/me/player", {
          method: "PUT",
          body: JSON.stringify({ device_ids: [device_id], play: false }),
        }).catch(() => {});
        spotifyApi<{ items: (SpotifyPlaylist | null)[] }>("/me/playlists?limit=50")
          .then((data) => {
            if (cancelled || !data) return;
            setPlaylists(
              data.items
                .filter((p): p is SpotifyPlaylist => p !== null)
                .map(({ id, name, uri }) => ({ id, name, uri }))
            );
          })
          .catch(() => {});
      });
      player.addListener("not_ready", () => {
        if (!cancelled) setStatus("connecting");
      });
      player.addListener("player_state_changed", (state) => {
        if (!cancelled) setPlayback(state);
      });
      player.addListener("account_error", () => {
        fail("Se necesita una cuenta Spotify Premium");
      });
      player.addListener("authentication_error", () => {
        logoutFromSpotify();
        if (!cancelled) setStatus("logged-out");
      });
      player.addListener("initialization_error", () => {
        fail("Este navegador no es compatible con el reproductor de Spotify");
      });
      player.addListener("playback_error", () => {
        if (!cancelled) setError("No se pudo reproducir la canción");
      });

      const connected = await player.connect();
      if (!connected) fail("No se pudo conectar con Spotify");
    }

    start().catch(() => fail("No se pudo cargar Spotify"));

    return () => {
      cancelled = true;
      player?.disconnect();
      playerRef.current = null;
      deviceIdRef.current = null;
    };
  }, [session]);

  const login = useCallback(() => {
    loginWithSpotify();
  }, []);

  const logout = useCallback(() => {
    logoutFromSpotify();
    setPlayback(null);
    setPlaylists([]);
    setSession((s) => s + 1);
  }, []);

  const retry = useCallback(() => {
    setError(null);
    setSession((s) => s + 1);
  }, []);

  const togglePlay = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    // Necesario en Safari/iOS: el audio debe activarse dentro de un gesto del usuario
    player.activateElement().finally(() => player.togglePlay());
  }, []);

  const nextTrack = useCallback(() => {
    playerRef.current?.nextTrack();
  }, []);

  const previousTrack = useCallback(() => {
    playerRef.current?.previousTrack();
  }, []);

  const seek = useCallback((positionMs: number) => {
    playerRef.current?.seek(positionMs);
  }, []);

  const play = useCallback((body: { context_uri: string } | { uris: string[] }) => {
    const player = playerRef.current;
    const deviceId = deviceIdRef.current;
    if (!player || !deviceId) return;
    player.activateElement().finally(() => {
      spotifyApi(`/me/player/play?device_id=${deviceId}`, {
        method: "PUT",
        body: JSON.stringify(body),
      }).catch(() => setError("No se pudo reproducir"));
    });
  }, []);

  const playPlaylist = useCallback(
    (uri: string) => play({ context_uri: uri }),
    [play]
  );

  const playTrack = useCallback((uri: string) => play({ uris: [uri] }), [play]);

  return {
    status,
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
  };
}
