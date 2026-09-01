// Spotify API Service & Authentication Client for Live Gym Session (2026 Web API Compliant)
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { App } from '@capacitor/app';

export type SpotifyTrack = {
  id: string;
  uri: string;
  name: string;
  artist: string;
  album: string;
  coverUrl: string;
  durationMs: number;
  previewUrl?: string;
  embedUrl: string;
  externalUrl?: string;
};

export type SpotifyPlaylist = {
  id: string;
  name: string;
  description: string;
  coverUrl: string;
  trackCount: number;
  embedUrl: string;
  ownerName?: string;
  isPublic?: boolean;
  externalUrl?: string;
};

export type SpotifyUserProfile = {
  id: string;
  displayName: string;
  email?: string;
  avatarUrl?: string;
  product?: string;
};

export type SpotifyDevice = {
  id: string;
  is_active: boolean;
  is_private_session: boolean;
  is_restricted: boolean;
  name: string;
  type: string;
  volume_percent: number;
};

export type SpotifyPlaybackState = {
  isPlaying: boolean;
  progressMs: number;
  item: SpotifyTrack | null;
  device: SpotifyDevice | null;
  shuffleState: boolean;
  repeatState: 'off' | 'track' | 'context';
};

export type SpotifyApiErrorCode =
  | 'AUTH_REQUIRED'
  | 'TOKEN_EXPIRED'
  | 'INSUFFICIENT_SCOPE'
  | 'FORBIDDEN'
  | 'PREMIUM_REQUIRED'
  | 'NO_ACTIVE_DEVICE'
  | 'RATE_LIMITED'
  | 'BAD_REQUEST'
  | 'NOT_FOUND'
  | 'NETWORK_ERROR'
  | 'UNKNOWN';

export interface SpotifyServiceError {
  code: SpotifyApiErrorCode;
  status?: number;
  message: string;
  userMessage: string;
  retryable: boolean;
  requiresReconnect?: boolean;
  retryAfterSec?: number;
}

export type SpotifyResult<T> =
  | { success: true; data: T; error?: never }
  | { success: false; error: SpotifyServiceError; data?: never };

const KEYS = {
  TOKEN: 'pixel_gym_spotify_token',
  REFRESH_TOKEN: 'pixel_gym_spotify_refresh_token',
  EXPIRES: 'pixel_gym_spotify_expires',
  CLIENT_ID: 'pixel_gym_spotify_client_id',
  USER_PROFILE: 'pixel_gym_spotify_user',
  VERIFIER: 'pixel_gym_spotify_verifier',
};

const SPOTIFY_SCOPES = [
  'playlist-read-private',
  'playlist-read-collaborative',
  'user-read-playback-state',
  'user-read-currently-playing',
  'user-modify-playback-state',
  'user-read-private',
  'user-read-email',
  'user-library-read',
].join(' ');

class SpotifyService {
  private isDeepLinkListenerInitialized = false;

  constructor() {
    this.initCapacitorDeepLinkListener();
  }

  initCapacitorDeepLinkListener() {
    if (this.isDeepLinkListenerInitialized) return;
    if (typeof window === 'undefined') return;

    if (Capacitor.isNativePlatform()) {
      this.isDeepLinkListenerInitialized = true;
      App.addListener('appUrlOpen', async (data) => {
        if (data.url && (data.url.includes('spotify-callback') || data.url.includes('code='))) {
          const success = await this.handleAuthCallback(data.url);
          if (success) {
            try {
              await Browser.close();
            } catch {
              // In-app browser close error handled silently
            }
          }
        }
      });
    }
  }

  private notify() {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('spotify-auth-changed'));
    }
  }

  getClientId(): string {
    const envId = import.meta.env.VITE_SPOTIFY_CLIENT_ID;
    return envId || (typeof localStorage !== 'undefined' ? localStorage.getItem(KEYS.CLIENT_ID) : '') || '';
  }

  setClientId(clientId: string) {
    if (typeof localStorage === 'undefined') return;
    if (clientId) localStorage.setItem(KEYS.CLIENT_ID, clientId.trim());
    else localStorage.removeItem(KEYS.CLIENT_ID);
    this.notify();
  }

  getAccessToken(): string | null {
    if (typeof localStorage === 'undefined') return null;
    const token = localStorage.getItem(KEYS.TOKEN);
    const expires = localStorage.getItem(KEYS.EXPIRES);
    if (!token || !expires) return null;
    if (Date.now() > parseInt(expires, 10)) {
      return null;
    }
    return token;
  }

  setToken(token: string, expiresInSec: number = 3600, refreshToken?: string) {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(KEYS.TOKEN, token);
    localStorage.setItem(KEYS.EXPIRES, (Date.now() + expiresInSec * 1000).toString());
    if (refreshToken) {
      localStorage.setItem(KEYS.REFRESH_TOKEN, refreshToken);
    }
    this.notify();
  }

  getUserProfile(): SpotifyUserProfile | null {
    if (typeof localStorage === 'undefined') return null;
    try {
      const raw = localStorage.getItem(KEYS.USER_PROFILE);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  logout() {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(KEYS.TOKEN);
    localStorage.removeItem(KEYS.REFRESH_TOKEN);
    localStorage.removeItem(KEYS.EXPIRES);
    localStorage.removeItem(KEYS.USER_PROFILE);
    this.notify();
  }

  // Deterministic Redirect URI helper converting 'localhost' to '127.0.0.1' for Spotify developer compliance
  getRedirectUri(): string {
    if (Capacitor.isNativePlatform()) {
      return 'pixelreimburse://spotify-callback';
    }
    if (typeof window === 'undefined') return 'http://127.0.0.1:8081/';
    let origin = window.location.origin;
    if (origin.includes('localhost')) {
      origin = origin.replace('localhost', '127.0.0.1');
    }
    return origin + window.location.pathname;
  }

  // Silent Refresh Token Handler
  async refreshAccessToken(): Promise<boolean> {
    if (typeof localStorage === 'undefined') return false;
    const refreshToken = localStorage.getItem(KEYS.REFRESH_TOKEN);
    const clientId = this.getClientId();
    if (!refreshToken || !clientId) return false;

    try {
      const bodyParams = new URLSearchParams({
        client_id: clientId,
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      });

      const res = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: bodyParams.toString(),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.access_token) {
          this.setToken(
            data.access_token,
            data.expires_in || 3600,
            data.refresh_token || refreshToken
          );
          return true;
        }
      }
    } catch {
      // Refresh failed silently
    }
    return false;
  }

  // --- Centralized Spotify HTTP Request Wrapper ---
  private async requestSpotify<T>(
    path: string,
    options: RequestInit = {},
    isRetry = false
  ): Promise<SpotifyResult<T>> {
    let token = this.getAccessToken();
    if (!token && !isRetry) {
      const refreshed = await this.refreshAccessToken();
      if (refreshed) {
        token = this.getAccessToken();
      }
    }

    if (!token) {
      return {
        success: false,
        error: {
          code: 'AUTH_REQUIRED',
          message: 'No access token available',
          userMessage: 'Connect your Spotify account to use Gym Music.',
          retryable: false,
          requiresReconnect: true,
        },
      };
    }

    const headers = new Headers(options.headers || {});
    headers.set('Authorization', `Bearer ${token}`);

    const url = path.startsWith('http')
      ? path
      : `https://api.spotify.com/v1${path.startsWith('/') ? '' : '/'}${path}`;

    try {
      const res = await fetch(url, { ...options, headers });

      if (res.ok) {
        if (res.status === 204 || res.status === 202) {
          return { success: true, data: {} as T };
        }
        const text = await res.text();
        if (!text || !text.trim()) {
          return { success: true, data: {} as T };
        }
        try {
          const data = JSON.parse(text);
          return { success: true, data };
        } catch {
          return { success: true, data: {} as T };
        }
      }

      const status = res.status;
      let errorData: any = null;
      try {
        errorData = await res.json();
      } catch {
        // Body might be empty
      }

      const spotifyMsg = errorData?.error?.message || errorData?.error_description || res.statusText;

      if (status === 401) {
        if (!isRetry) {
          const refreshed = await this.refreshAccessToken();
          if (refreshed) {
            return this.requestSpotify<T>(path, options, true);
          }
        }
        this.logout();
        return {
          success: false,
          error: {
            code: 'TOKEN_EXPIRED',
            status,
            message: spotifyMsg,
            userMessage: 'Your Spotify connection needs to be refreshed.',
            retryable: false,
            requiresReconnect: true,
          },
        };
      }

      if (status === 403) {
        const isPlaybackPath = path.includes('/player');
        const reason = errorData?.error?.reason || '';
        const lowerMsg = (spotifyMsg || '').toLowerCase();
        const isPremiumIssue =
          reason === 'PREMIUM_REQUIRED' ||
          lowerMsg.includes('premium');
        const isUserNotRegistered =
          lowerMsg.includes('not registered') ||
          lowerMsg.includes('developer') ||
          lowerMsg.includes('quota') ||
          lowerMsg.includes('forbidden');

        let code: SpotifyApiErrorCode = 'FORBIDDEN';
        let userMessage = spotifyMsg || 'Spotify action not permitted.';

        if (isPlaybackPath) {
          if (isPremiumIssue) {
            code = 'PREMIUM_REQUIRED';
            userMessage = 'Spotify playback control requires an active Spotify Premium account and device.';
          } else {
            code = 'FORBIDDEN';
            userMessage = spotifyMsg
              ? `Spotify player restriction: ${spotifyMsg}`
              : 'Spotify playback restricted. Make sure the official Spotify app is active on your device.';
          }
        } else {
          if (isUserNotRegistered) {
            userMessage = 'Spotify Developer Mode restriction: This account email must be added under "Users and Access" in your app\'s Spotify Developer Dashboard.';
          } else {
            userMessage = spotifyMsg || 'Spotify Access Restricted (403). Ensure this account email is registered in Spotify Developer Dashboard -> Users and Access.';
          }
        }

        return {
          success: false,
          error: {
            code,
            status,
            message: spotifyMsg,
            userMessage,
            retryable: false,
          },
        };
      }

      if (status === 404) {
        const isPlaybackPath = path.includes('/player');
        const code: SpotifyApiErrorCode = isPlaybackPath ? 'NO_ACTIVE_DEVICE' : 'NOT_FOUND';
        const userMessage = isPlaybackPath
          ? 'No active Spotify device found. Open Spotify on your phone, desktop, or another supported device and try again.'
          : 'The requested Spotify resource was not found.';

        return {
          success: false,
          error: {
            code,
            status,
            message: spotifyMsg,
            userMessage,
            retryable: true,
          },
        };
      }

      if (status === 429) {
        const retryAfterStr = res.headers.get('Retry-After');
        const retryAfterSec = retryAfterStr ? parseInt(retryAfterStr, 10) : 5;
        return {
          success: false,
          error: {
            code: 'RATE_LIMITED',
            status,
            message: spotifyMsg,
            userMessage: 'Spotify is temporarily rate-limiting requests. Please try again shortly.',
            retryable: true,
            retryAfterSec,
          },
        };
      }

      if (status === 400) {
        return {
          success: false,
          error: {
            code: 'BAD_REQUEST',
            status,
            message: spotifyMsg,
            userMessage: spotifyMsg ? `Spotify API error: ${spotifyMsg}` : 'Spotify could not process the request.',
            retryable: false,
          },
        };
      }

      return {
        success: false,
        error: {
          code: 'UNKNOWN',
          status,
          message: spotifyMsg,
          userMessage: 'Spotify couldn\'t complete that action.',
          retryable: true,
        },
      };
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        throw err;
      }
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: err?.message || 'Network error',
          userMessage: 'Couldn\'t reach Spotify. Check your connection and try again.',
          retryable: true,
        },
      };
    }
  }

  // --- Spotify OAuth 2.0 PKCE Code Flow URL Generator ---
  async getAuthUrl(overrideRedirectUri?: string): Promise<string> {
    const clientId = this.getClientId();
    if (!clientId) return '';

    const redirectUri = overrideRedirectUri || this.getRedirectUri();

    const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
    const values = window.crypto.getRandomValues(new Uint8Array(64));
    const verifier = Array.from(values).reduce((acc, x) => acc + possible[x % possible.length], '');
    localStorage.setItem(KEYS.VERIFIER, verifier);
    sessionStorage.setItem(KEYS.VERIFIER, verifier);

    const encoder = new TextEncoder();
    const data = encoder.encode(verifier);
    const hashed = await window.crypto.subtle.digest('SHA-256', data);
    const codeChallenge = btoa(String.fromCharCode(...new Uint8Array(hashed)))
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');

    const params = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: redirectUri,
      scope: SPOTIFY_SCOPES,
      code_challenge_method: 'S256',
      code_challenge: codeChallenge,
      show_dialog: 'true',
    });

    return `https://accounts.spotify.com/authorize?${params.toString()}`;
  }

  // Mobile & Web Unified OAuth Launcher
  async connectSpotify(): Promise<boolean> {
    const authUrl = await this.getAuthUrl();
    if (!authUrl) return false;

    if (Capacitor.isNativePlatform()) {
      try {
        await Browser.open({ url: authUrl });
        return true;
      } catch (err) {
        console.error('Failed to open Capacitor Browser:', err);
        window.location.href = authUrl;
        return true;
      }
    } else {
      window.location.href = authUrl;
      return true;
    }
  }

  // Handle OAuth Redirect Callback (supports browser window query and native appUrlOpen deep link URLs)
  async handleAuthCallback(customUrl?: string): Promise<boolean> {
    if (typeof window === 'undefined') return false;

    let search = window.location.search;
    let hash = window.location.hash;

    if (customUrl) {
      try {
        const parsed = new URL(customUrl);
        search = parsed.search;
        hash = parsed.hash;
      } catch {
        const qIndex = customUrl.indexOf('?');
        if (qIndex !== -1) {
          search = customUrl.substring(qIndex);
        }
      }
    }

    // Check for error in query string (e.g. error=access_denied or error=invalid_scope)
    const urlParams = new URLSearchParams(search);
    const authError = urlParams.get('error');
    if (authError) {
      console.warn('Spotify OAuth redirect error:', authError);
      if (!customUrl) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
      return false;
    }

    // Implicit Grant Fallback
    if (hash.includes('access_token=')) {
      const params = new URLSearchParams(hash.replace('#', '?'));
      const token = params.get('access_token');
      const expiresIn = params.get('expires_in');
      if (token) {
        this.setToken(token, expiresIn ? parseInt(expiresIn, 10) : 3600);
        if (!customUrl) window.location.hash = '';
        await this.fetchCurrentProfile();
        return true;
      }
    }

    // PKCE Grant Code Exchange
    const code = urlParams.get('code');
    if (!code) return false;

    const verifier = localStorage.getItem(KEYS.VERIFIER) || sessionStorage.getItem(KEYS.VERIFIER);
    const clientId = this.getClientId();
    const redirectUri = this.getRedirectUri();

    if (!clientId) return false;

    try {
      const bodyParams = new URLSearchParams({
        client_id: clientId,
        grant_type: 'authorization_code',
        code: code,
        redirect_uri: redirectUri,
      });

      if (verifier) {
        bodyParams.append('code_verifier', verifier);
      }

      const res = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: bodyParams.toString(),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.access_token) {
          this.setToken(
            data.access_token,
            data.expires_in || 3600,
            data.refresh_token
          );
          localStorage.removeItem(KEYS.VERIFIER);
          sessionStorage.removeItem(KEYS.VERIFIER);
          if (!customUrl) {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
          await this.fetchCurrentProfile();
          return true;
        }
      }
    } catch {
      // Exchange error handled
    }
    return false;
  }

  async fetchCurrentProfile(): Promise<SpotifyUserProfile | null> {
    const res = await this.requestSpotify<any>('/me');
    if (!res.success) return null;

    const data = res.data;
    const profile: SpotifyUserProfile = {
      id: data.id,
      displayName: data.display_name || data.id,
      email: data.email,
      avatarUrl: data.images?.[0]?.url,
      product: data.product,
    };
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(KEYS.USER_PROFILE, JSON.stringify(profile));
    }
    this.notify();
    return profile;
  }

  // Helper to extract track count defensively across 2026 and legacy Spotify schemas
  private extractTrackCount(p: any): number {
    if (typeof p.tracks === 'number') return p.tracks;
    if (p.tracks?.total !== undefined) return p.tracks.total;
    if (p.items?.total !== undefined) return p.items.total;
    if (typeof p.total_tracks === 'number') return p.total_tracks;
    if (typeof p.track_count === 'number') return p.track_count;
    if (Array.isArray(p.items)) return p.items.length;
    if (Array.isArray(p.tracks)) return p.tracks.length;
    return 0;
  }

  // --- Real-time Spotify Search (2026 API: limit <= 10) ---
  async searchSpotify(
    query: string,
    options?: { limit?: number; signal?: AbortSignal }
  ): Promise<SpotifyResult<{ tracks: SpotifyTrack[]; playlists: SpotifyPlaylist[] }>> {
    const cleanQ = query.trim();
    if (!cleanQ) {
      return { success: true, data: { tracks: [], playlists: [] } };
    }

    const limit = Math.min(options?.limit ?? 10, 10);

    const params = new URLSearchParams({
      q: cleanQ,
      type: 'track,playlist',
      limit: String(limit),
    });

    const res = await this.requestSpotify<any>(`/search?${params.toString()}`, {
      signal: options?.signal,
    });

    if (!res.success) return res;

    const rawTracks = res.data.tracks?.items || [];
    const tracks: SpotifyTrack[] = rawTracks.filter(Boolean).map((t: any) => ({
      id: t.id,
      uri: t.uri,
      name: t.name,
      artist: t.artists?.map((a: any) => a.name).join(', ') || 'Unknown Artist',
      album: t.album?.name || '',
      coverUrl: t.album?.images?.[0]?.url || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=100',
      durationMs: t.duration_ms || 0,
      previewUrl: t.preview_url || undefined,
      embedUrl: `https://open.spotify.com/embed/track/${t.id}?utm_source=generator&theme=0`,
      externalUrl: t.external_urls?.spotify,
    }));

    const rawPlaylists = res.data.playlists?.items || [];
    const playlists: SpotifyPlaylist[] = rawPlaylists.filter(Boolean).map((p: any) => ({
      id: p.id,
      name: p.name,
      description: p.description || '',
      coverUrl: p.images?.[0]?.url || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=100',
      trackCount: this.extractTrackCount(p),
      embedUrl: `https://open.spotify.com/embed/playlist/${p.id}?utm_source=generator&theme=0`,
      ownerName: p.owner?.display_name,
      isPublic: p.public,
      externalUrl: p.external_urls?.spotify,
    }));

    return { success: true, data: { tracks, playlists } };
  }

  // --- Fetch User Personal Playlists ---
  async getUserPlaylists(): Promise<SpotifyResult<SpotifyPlaylist[]>> {
    const res = await this.requestSpotify<any>('/me/playlists?limit=30');
    if (!res.success) return res;

    const items = res.data.items || [];
    const playlists: SpotifyPlaylist[] = items.filter(Boolean).map((p: any) => ({
      id: p.id,
      name: p.name,
      description: p.description || '',
      coverUrl: p.images?.[0]?.url || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=100',
      trackCount: this.extractTrackCount(p),
      embedUrl: `https://open.spotify.com/embed/playlist/${p.id}?utm_source=generator&theme=0`,
      ownerName: p.owner?.display_name,
      isPublic: p.public,
      externalUrl: p.external_urls?.spotify,
    }));

    return { success: true, data: playlists };
  }

  // --- Fetch Items Inside a Playlist (2026 API: /v1/playlists/{id}/items) ---
  async getPlaylistItems(
    playlistId: string,
    options?: { signal?: AbortSignal }
  ): Promise<SpotifyResult<SpotifyTrack[]>> {
    if (!playlistId) {
      return { success: true, data: [] };
    }

    const res = await this.requestSpotify<any>(`/playlists/${playlistId}/items?limit=50`, {
      signal: options?.signal,
    });

    if (!res.success) return res;

    // Handles root .items array, .tracks.items, or direct array responses
    const rawItems = res.data.items || res.data.tracks?.items || [];
    const tracks: SpotifyTrack[] = rawItems
      .map((entry: any) => {
        if (!entry) return null;
        // 2026 API /items endpoint returns track details in entry.item (or entry.track in older structures, or entry directly)
        const t = entry.item || entry.track || (entry.id && entry.name ? entry : null);
        if (!t || !t.id) return null;

        // Filter out non-track items (e.g. podcast episodes) if type is specified
        if (t.type && t.type !== 'track') return null;

        return {
          id: t.id,
          uri: t.uri || `spotify:track:${t.id}`,
          name: t.name || 'Unknown Track',
          artist: t.artists?.map((a: any) => a.name).join(', ') || t.artist || 'Unknown Artist',
          album: t.album?.name || '',
          coverUrl: t.album?.images?.[0]?.url || t.coverUrl || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=100',
          durationMs: t.duration_ms || t.durationMs || 0,
          previewUrl: t.preview_url || t.previewUrl || undefined,
          embedUrl: `https://open.spotify.com/embed/track/${t.id}?utm_source=generator&theme=0`,
          externalUrl: t.external_urls?.spotify,
        };
      })
      .filter((t): t is SpotifyTrack => Boolean(t));

    return { success: true, data: tracks };
  }

  // Backwards-compatibility helper for getPlaylistTracks
  async getPlaylistTracks(playlistId: string): Promise<SpotifyTrack[]> {
    const res = await this.getPlaylistItems(playlistId);
    if (res.success) return res.data;
    return [];
  }

  // --- Player Remote Control & Devices (Spotify Connect) ---
  async getAvailableDevices(): Promise<SpotifyResult<SpotifyDevice[]>> {
    const res = await this.requestSpotify<any>('/me/player/devices');
    if (!res.success) return res;
    return { success: true, data: res.data.devices || [] };
  }

  async getPlaybackState(): Promise<SpotifyResult<SpotifyPlaybackState | null>> {
    const res = await this.requestSpotify<any>('/me/player');
    if (!res.success) return res;
    if (!res.data || !res.data.item) {
      return { success: true, data: null };
    }
    const item = res.data.item;
    const track: SpotifyTrack = {
      id: item.id,
      uri: item.uri,
      name: item.name,
      artist: item.artists?.map((a: any) => a.name).join(', ') || 'Unknown Artist',
      album: item.album?.name || '',
      coverUrl: item.album?.images?.[0]?.url || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=100',
      durationMs: item.duration_ms || 0,
      previewUrl: item.preview_url || undefined,
      embedUrl: `https://open.spotify.com/embed/track/${item.id}?utm_source=generator&theme=0`,
      externalUrl: item.external_urls?.spotify,
    };

    return {
      success: true,
      data: {
        isPlaying: res.data.is_playing || false,
        progressMs: res.data.progress_ms || 0,
        item: track,
        device: res.data.device || null,
        shuffleState: res.data.shuffle_state || false,
        repeatState: res.data.repeat_state || 'off',
      },
    };
  }

  async playTrack(uri?: string, deviceId?: string): Promise<SpotifyResult<void>> {
    const query = deviceId ? `?device_id=${deviceId}` : '';
    const body = uri ? JSON.stringify({ uris: [uri] }) : undefined;
    return this.requestSpotify<void>(`/me/player/play${query}`, {
      method: 'PUT',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body,
    });
  }

  async pauseTrack(deviceId?: string): Promise<SpotifyResult<void>> {
    const query = deviceId ? `?device_id=${deviceId}` : '';
    return this.requestSpotify<void>(`/me/player/pause${query}`, { method: 'PUT' });
  }

  async nextTrack(deviceId?: string): Promise<SpotifyResult<void>> {
    const query = deviceId ? `?device_id=${deviceId}` : '';
    return this.requestSpotify<void>(`/me/player/next${query}`, { method: 'POST' });
  }

  async previousTrack(deviceId?: string): Promise<SpotifyResult<void>> {
    const query = deviceId ? `?device_id=${deviceId}` : '';
    return this.requestSpotify<void>(`/me/player/previous${query}`, { method: 'POST' });
  }

  async seekTrack(positionMs: number, deviceId?: string): Promise<SpotifyResult<void>> {
    const params = new URLSearchParams({ position_ms: String(positionMs) });
    if (deviceId) params.append('device_id', deviceId);
    return this.requestSpotify<void>(`/me/player/seek?${params.toString()}`, { method: 'PUT' });
  }

  async setVolume(volumePercent: number, deviceId?: string): Promise<SpotifyResult<void>> {
    const params = new URLSearchParams({ volume_percent: String(Math.max(0, Math.min(100, volumePercent))) });
    if (deviceId) params.append('device_id', deviceId);
    return this.requestSpotify<void>(`/me/player/volume?${params.toString()}`, { method: 'PUT' });
  }

  async setShuffle(state: boolean, deviceId?: string): Promise<SpotifyResult<void>> {
    const params = new URLSearchParams({ state: String(state) });
    if (deviceId) params.append('device_id', deviceId);
    return this.requestSpotify<void>(`/me/player/shuffle?${params.toString()}`, { method: 'PUT' });
  }

  async setRepeat(state: 'off' | 'track' | 'context', deviceId?: string): Promise<SpotifyResult<void>> {
    const params = new URLSearchParams({ state });
    if (deviceId) params.append('device_id', deviceId);
    return this.requestSpotify<void>(`/me/player/repeat?${params.toString()}`, { method: 'PUT' });
  }

  async transferPlayback(deviceId: string, play = true): Promise<SpotifyResult<void>> {
    return this.requestSpotify<void>('/me/player', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device_ids: [deviceId], play }),
    });
  }
}

export const spotifyService = new SpotifyService();
