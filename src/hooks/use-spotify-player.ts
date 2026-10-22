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
const DEVICE_KEY = "reloj:spotify-device";
const POLL_MS = 3000;
// Si el SDK no avisa "ready" en este tiempo, se pasa a controlar la app de Spotify
const SDK_TIMEOUT_MS = 10_000;

export type SpotifyStatus =
  | "unconfigured"
  | "loading"
  | "logged-out"
  | "connecting"
  | "ready"
  | "error";

// "local": el navegador reproduce con el Web Playback SDK (solo escritorio).
// "remote": se controla la app de Spotify de otro dispositivo vía Spotify Connect.
export type SpotifyMode = "local" | "remote";

export interface SpotifyTrackInfo {
  name: string;
  artists: string;
  album: string;
  image?: string;
}

export interface SpotifyPlayerState {
  paused: boolean;
  position: number;
  duration: number;
  // Momento local (Date.now) en que se midió position, para interpolar el avance
  timestamp: number;
  contextUri: string | null;
  track: SpotifyTrackInfo | null;
}

export interface SpotifyDevice {
  id: string;
  name: string;
  type: string;
  isActive: boolean;
}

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

interface ApiPlaybackResponse {
  is_playing: boolean;
  progress_ms: number | null;
  context: { uri: string } | null;
  device: { id: string | null };
  item: {
    name: string;
    duration_ms: number;
    album?: { name: string; images: ApiImage[] };
    artists?: { name: string }[];
  } | null;
}

interface ApiDevicesResponse {
  devices: { id: string | null; name: string; type: string; is_active: boolean }[];
}

function fromSdkState(state: Spotify.PlaybackState | null): SpotifyPlayerState | null {
  if (!state) return null;
  const track = state.track_window.current_track;
  return {
    paused: state.paused,
    position: state.position,
    duration: state.duration,
    timestamp: Date.now(),
    contextUri: state.context.uri,
    track: track
      ? {
          name: track.name,
          artists: track.artists.map((a) => a.name).join(", "),
          album: track.album.name,
          image: track.album.images[0]?.url,
        }
      : null,
  };
}

function fromApiState(data: ApiPlaybackResponse | null): SpotifyPlayerState | null {
  if (!data) return null;
  const item = data.item;
  return {
    paused: !data.is_playing,
    position: data.progress_ms ?? 0,
    duration: item?.duration_ms ?? 0,
    timestamp: Date.now(),
    contextUri: data.context?.uri ?? null,
    track: item
      ? {
          name: item.name,
          artists: item.artists?.map((a) => a.name).join(", ") ?? "",
          album: item.album?.name ?? "",
          image: item.album?.images[0]?.url,
        }
      : null,
  };
}

// El Web Playback SDK no funciona en navegadores móviles ni en WebView (p. ej. Fully Kiosk)
function sdkUnsupported() {
  return /Android|iPhone|iPad|Mobile|wv\)/i.test(navigator.userAgent);
}

function readPreferredDevice() {
  try {
    return window.localStorage.getItem(DEVICE_KEY);
  } catch {
    return null;
  }
}

export function useSpotifyPlayer() {
  const [status, setStatus] = useState<SpotifyStatus>(
    spotifyConfigured ? "loading" : "unconfigured"
  );
  const [mode, setMode] = useState<SpotifyMode>("local");
  const [error, setError] = useState<string | null>(null);
  const [playback, setPlayback] = useState<SpotifyPlayerState | null>(null);
  const [playlists, setPlaylists] = useState<SpotifyPlaylist[]>([]);
  const [devices, setDevices] = useState<SpotifyDevice[]>([]);
  const [targetDeviceId, setTargetDeviceId] = useState<string | null>(null);
  const [session, setSession] = useState(0);
  const playerRef = useRef<Spotify.Player | null>(null);
  const deviceIdRef = useRef<string | null>(null);
  const modeRef = useRef<SpotifyMode>("local");
  const playbackRef = useRef<SpotifyPlayerState | null>(null);
  const refreshRef = useRef<() => void>(() => {});

  useEffect(() => {
    playbackRef.current = playback;
  }, [playback]);

  useEffect(() => {
    if (!spotifyConfigured) return;
    let cancelled = false;
    let player: Spotify.Player | null = null;
    let pollId: ReturnType<typeof setInterval> | null = null;
    let sdkTimeout: ReturnType<typeof setTimeout> | null = null;

    function fail(message: string) {
      if (cancelled) return;
      setError(message);
      setStatus("error");
    }

    function loadPlaylists() {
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
    }

    // Modo remoto: consulta periódicamente el estado y los dispositivos de Spotify Connect
    async function refreshRemote() {
      try {
        const [state, deviceData] = await Promise.all([
          spotifyApi<ApiPlaybackResponse>("/me/player"),
          spotifyApi<ApiDevicesResponse>("/me/player/devices"),
        ]);
        if (cancelled) return;
        const list: SpotifyDevice[] = (deviceData?.devices ?? [])
          .filter((d) => d.id !== null)
          .map((d) => ({ id: d.id!, name: d.name, type: d.type, isActive: d.is_active }));
        setDevices(list);
        setPlayback(fromApiState(state));
        if (list.length > 0) setError(null);

        const active = list.find((d) => d.isActive);
        const preferred = list.find((d) => d.id === readPreferredDevice());
        const phone = list.find((d) => d.type === "Smartphone" || d.type === "Tablet");
        setTargetDeviceId((active ?? preferred ?? phone ?? list[0])?.id ?? null);
      } catch {
        if (!cancelled) setError("No se pudo consultar Spotify");
      }
    }

    function startRemote() {
      if (cancelled) return;
      if (sdkTimeout) clearTimeout(sdkTimeout);
      player?.disconnect();
      player = null;
      playerRef.current = null;
      modeRef.current = "remote";
      setMode("remote");
      setStatus("ready");
      setError(null);
      loadPlaylists();
      refreshRef.current = () => void refreshRemote();
      refreshRemote();
      pollId = setInterval(refreshRemote, POLL_MS);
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
      if (sdkUnsupported()) {
        startRemote();
        return;
      }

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
      sdkTimeout = setTimeout(startRemote, SDK_TIMEOUT_MS);

      player.addListener("ready", ({ device_id }) => {
        if (sdkTimeout) clearTimeout(sdkTimeout);
        deviceIdRef.current = device_id;
        if (cancelled) return;
        modeRef.current = "local";
        setMode("local");
        setStatus("ready");
        setError(null);
        // Deja este navegador como dispositivo activo, sin empezar a reproducir
        spotifyApi("/me/player", {
          method: "PUT",
          body: JSON.stringify({ device_ids: [device_id], play: false }),
        }).catch(() => {});
        loadPlaylists();
      });
      player.addListener("not_ready", () => {
        if (!cancelled) setStatus("connecting");
      });
      player.addListener("player_state_changed", (state) => {
        if (!cancelled) setPlayback(fromSdkState(state));
      });
      player.addListener("account_error", () => {
        fail("Se necesita una cuenta Spotify Premium");
      });
      player.addListener("authentication_error", () => {
        logoutFromSpotify();
        if (!cancelled) setStatus("logged-out");
      });
      // Navegador sin soporte para el SDK: se controla la app de Spotify en su lugar
      player.addListener("initialization_error", startRemote);
      player.addListener("playback_error", () => {
        if (!cancelled) setError("No se pudo reproducir la canción");
      });

      const connected = await player.connect();
      if (!connected) startRemote();
    }

    start().catch(() => fail("No se pudo cargar Spotify"));

    return () => {
      cancelled = true;
      if (pollId) clearInterval(pollId);
      if (sdkTimeout) clearTimeout(sdkTimeout);
      player?.disconnect();
      playerRef.current = null;
      deviceIdRef.current = null;
      refreshRef.current = () => {};
    };
  }, [session]);

  const login = useCallback(() => {
    loginWithSpotify();
  }, []);

  const logout = useCallback(() => {
    logoutFromSpotify();
    setPlayback(null);
    setPlaylists([]);
    setDevices([]);
    setSession((s) => s + 1);
  }, []);

  const retry = useCallback(() => {
    setError(null);
    setSession((s) => s + 1);
  }, []);

  // En modo remoto ejecuta un comando de la Web API y refresca el estado poco después
  const remote = useCallback(
    (path: string, init: RequestInit, errorMessage: string) => {
      spotifyApi(path, init)
        .then(() => setTimeout(() => refreshRef.current(), 600))
        .catch(() => setError(errorMessage));
    },
    []
  );

  const deviceQuery = useCallback(() => {
    if (!targetDeviceId) {
      setError("Abre Spotify en la tablet y vuelve a intentar");
      return null;
    }
    return `device_id=${targetDeviceId}`;
  }, [targetDeviceId]);

  const togglePlay = useCallback(() => {
    if (modeRef.current === "remote") {
      const query = deviceQuery();
      if (!query) return;
      const paused = playbackRef.current?.paused ?? true;
      remote(
        `/me/player/${paused ? "play" : "pause"}?${query}`,
        { method: "PUT" },
        "No se pudo controlar Spotify"
      );
      return;
    }
    const player = playerRef.current;
    if (!player) return;
    // Necesario en Safari/iOS: el audio debe activarse dentro de un gesto del usuario
    player.activateElement().finally(() => player.togglePlay());
  }, [deviceQuery, remote]);

  const nextTrack = useCallback(() => {
    if (modeRef.current === "remote") {
      remote("/me/player/next", { method: "POST" }, "No se pudo cambiar de canción");
      return;
    }
    playerRef.current?.nextTrack();
  }, [remote]);

  const previousTrack = useCallback(() => {
    if (modeRef.current === "remote") {
      remote("/me/player/previous", { method: "POST" }, "No se pudo cambiar de canción");
      return;
    }
    playerRef.current?.previousTrack();
  }, [remote]);

  const seek = useCallback(
    (positionMs: number) => {
      if (modeRef.current === "remote") {
        remote(
          `/me/player/seek?position_ms=${Math.round(positionMs)}`,
          { method: "PUT" },
          "No se pudo adelantar la canción"
        );
        return;
      }
      playerRef.current?.seek(positionMs);
    },
    [remote]
  );

  const play = useCallback(
    (body: { context_uri: string } | { uris: string[] }) => {
      if (modeRef.current === "remote") {
        const query = deviceQuery();
        if (!query) return;
        remote(
          `/me/player/play?${query}`,
          { method: "PUT", body: JSON.stringify(body) },
          "No se pudo reproducir"
        );
        return;
      }
      const player = playerRef.current;
      const deviceId = deviceIdRef.current;
      if (!player || !deviceId) return;
      player.activateElement().finally(() => {
        spotifyApi(`/me/player/play?device_id=${deviceId}`, {
          method: "PUT",
          body: JSON.stringify(body),
        }).catch(() => setError("No se pudo reproducir"));
      });
    },
    [deviceQuery, remote]
  );

  const playPlaylist = useCallback(
    (uri: string) => play({ context_uri: uri }),
    [play]
  );

  const playTrack = useCallback((uri: string) => play({ uris: [uri] }), [play]);

  const selectDevice = useCallback(
    (id: string) => {
      try {
        window.localStorage.setItem(DEVICE_KEY, id);
      } catch {}
      setTargetDeviceId(id);
      setError(null);
      remote(
        "/me/player",
        { method: "PUT", body: JSON.stringify({ device_ids: [id] }) },
        "No se pudo cambiar de dispositivo"
      );
    },
    [remote]
  );

  return {
    status,
    mode,
    error,
    playback,
    playlists,
    devices,
    targetDeviceId,
    login,
    logout,
    retry,
    togglePlay,
    nextTrack,
    previousTrack,
    seek,
    playPlaylist,
    playTrack,
    selectDevice,
  };
}
