"use client";

// Autenticación de Spotify con Authorization Code + PKCE (sin client secret)
const CLIENT_ID = process.env.NEXT_PUBLIC_SPOTIFY_CLIENT_ID ?? "";
const TOKEN_KEY = "reloj:spotify-token";
const VERIFIER_KEY = "reloj:spotify-verifier";
const SCOPES = [
  "streaming",
  "user-read-email",
  "user-read-private",
  "user-read-playback-state",
  "user-modify-playback-state",
  "playlist-read-private",
  "playlist-read-collaborative",
].join(" ");

interface StoredToken {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

export const spotifyConfigured = CLIENT_ID.length > 0;

function redirectUri() {
  return `${window.location.origin}/`;
}

function base64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function readToken(): StoredToken | null {
  try {
    const raw = window.localStorage.getItem(TOKEN_KEY);
    return raw ? (JSON.parse(raw) as StoredToken) : null;
  } catch {
    return null;
  }
}

function saveToken(data: {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}) {
  const previous = readToken();
  const token: StoredToken = {
    accessToken: data.access_token,
    // Spotify no siempre devuelve un refresh token nuevo al refrescar
    refreshToken: data.refresh_token ?? previous?.refreshToken ?? "",
    expiresAt: Date.now() + data.expires_in * 1000,
  };
  window.localStorage.setItem(TOKEN_KEY, JSON.stringify(token));
  return token;
}

async function requestToken(params: Record<string, string>) {
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENT_ID, ...params }),
  });
  if (!res.ok) throw new Error("token request failed");
  return saveToken(await res.json());
}

export async function loginWithSpotify() {
  // Spotify no acepta "localhost" como redirect URI; hay que usar la IP de loopback.
  // El login debe empezar en ese mismo origen porque el verifier vive en su localStorage.
  if (window.location.hostname === "localhost") {
    const url = new URL(window.location.href);
    url.hostname = "127.0.0.1";
    window.location.assign(url.toString());
    return;
  }

  const verifier = base64Url(crypto.getRandomValues(new Uint8Array(64)));
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier)
  );
  window.localStorage.setItem(VERIFIER_KEY, verifier);

  const url = new URL("https://accounts.spotify.com/authorize");
  url.search = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: "code",
    redirect_uri: redirectUri(),
    scope: SCOPES,
    code_challenge_method: "S256",
    code_challenge: base64Url(new Uint8Array(digest)),
  }).toString();
  window.location.assign(url.toString());
}

// Procesa el ?code= que deja Spotify al volver del login. Devuelve true si había uno.
export async function handleSpotifyRedirect() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("code");
  const hadAuthParams = code !== null || params.has("error");
  if (!hadAuthParams) return false;

  window.history.replaceState(null, "", window.location.pathname);
  const verifier = window.localStorage.getItem(VERIFIER_KEY);
  window.localStorage.removeItem(VERIFIER_KEY);
  if (!code || !verifier) return true;

  await requestToken({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri(),
    code_verifier: verifier,
  });
  return true;
}

export function hasSpotifySession() {
  return readToken() !== null;
}

export async function getSpotifyToken() {
  const token = readToken();
  if (!token) throw new Error("not logged in");
  if (Date.now() < token.expiresAt - 60_000) return token.accessToken;
  const refreshed = await requestToken({
    grant_type: "refresh_token",
    refresh_token: token.refreshToken,
  });
  return refreshed.accessToken;
}

export function logoutFromSpotify() {
  window.localStorage.removeItem(TOKEN_KEY);
}

export async function spotifyApi<T = unknown>(
  path: string,
  init: RequestInit = {}
): Promise<T | null> {
  const token = await getSpotifyToken();
  const res = await fetch(`https://api.spotify.com/v1${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  if (!res.ok) throw new Error(`Spotify API ${res.status}`);
  return res.status === 204 || res.headers.get("content-length") === "0"
    ? null
    : ((await res.json().catch(() => null)) as T | null);
}
