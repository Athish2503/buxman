import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Music, Search, Play, Pause, SkipBack, SkipForward,
  ChevronDown, ChevronUp, Disc, Library, RefreshCw, ChevronRight, ArrowLeft,
  ExternalLink, Smartphone, Monitor, Speaker, AlertTriangle, Radio, ShieldAlert, KeyRound
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/lib/toast';
import { haptics } from '@/lib/haptics';
import {
  spotifyService,
  SpotifyTrack,
  SpotifyPlaylist,
  SpotifyUserProfile,
  SpotifyDevice,
  SpotifyServiceError
} from '@/lib/spotify-service';

interface SpotifyGymWidgetProps {
  className?: string;
  isCollapsedInitial?: boolean;
}

export const SpotifyGymWidget: React.FC<SpotifyGymWidgetProps> = ({
  className = '',
  isCollapsedInitial = false,
}) => {
  const [activeTab, setActiveTab] = useState<'search' | 'library' | 'devices'>('search');
  const [isExpanded, setIsExpanded] = useState<boolean>(!isCollapsedInitial);

  // User & Auth State
  const [userProfile, setUserProfile] = useState<SpotifyUserProfile | null>(() => spotifyService.getUserProfile());
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'reconnect' | 'disconnected'>(() => {
    return spotifyService.getAccessToken() ? 'connected' : 'disconnected';
  });

  // Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<SpotifyServiceError | null>(null);
  const [searchResults, setSearchResults] = useState<{ tracks: SpotifyTrack[]; playlists: SpotifyPlaylist[] }>({
    tracks: [],
    playlists: [],
  });

  // Library & Playlist Detail State
  const [userPlaylists, setUserPlaylists] = useState<SpotifyPlaylist[]>([]);
  const [isLoadingLibrary, setIsLoadingLibrary] = useState(false);
  const [libraryError, setLibraryError] = useState<SpotifyServiceError | null>(null);

  const [selectedPlaylist, setSelectedPlaylist] = useState<SpotifyPlaylist | null>(null);
  const [playlistTracks, setPlaylistTracks] = useState<SpotifyTrack[]>([]);
  const [isLoadingPlaylistTracks, setIsLoadingPlaylistTracks] = useState(false);
  const [playlistError, setPlaylistError] = useState<SpotifyServiceError | null>(null);

  // Device Management State
  const [devices, setDevices] = useState<SpotifyDevice[]>([]);
  const [isLoadingDevices, setIsLoadingDevices] = useState(false);

  // Audio Playback & Remote Control State
  const [activeTrack, setActiveTrack] = useState<SpotifyTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [progressMs, setProgressMs] = useState<number>(0);
  const [durationMs, setDurationMs] = useState<number>(0);
  const [activeDevice, setActiveDevice] = useState<SpotifyDevice | null>(null);

  // Abort Controller refs for search & playlist requests
  const searchAbortRef = useRef<AbortController | null>(null);
  const playlistAbortRef = useRef<AbortController | null>(null);

  // Check URL query/hash for OAuth redirect code
  useEffect(() => {
    spotifyService.handleAuthCallback().then((success) => {
      if (success) {
        const profile = spotifyService.getUserProfile();
        setUserProfile(profile);
        setConnectionStatus('connected');
        toast.success('Connected to Spotify!');
        loadUserLibrary();
      }
    });
  }, []);

  // Listen to global auth changes
  useEffect(() => {
    const handleAuthChange = () => {
      const profile = spotifyService.getUserProfile();
      setUserProfile(profile);
      setConnectionStatus(spotifyService.getAccessToken() ? 'connected' : 'disconnected');
    };
    window.addEventListener('spotify-auth-changed', handleAuthChange);
    return () => window.removeEventListener('spotify-auth-changed', handleAuthChange);
  }, []);

  // Fetch Playback State from Spotify Connect
  const fetchPlaybackState = useCallback(async () => {
    if (!spotifyService.getAccessToken()) return;
    const res = await spotifyService.getPlaybackState();
    if (res.success) {
      if (res.data) {
        const pb = res.data;
        setIsPlaying(pb.isPlaying);
        setProgressMs(pb.progressMs);
        if (pb.item) {
          setActiveTrack(pb.item);
          setDurationMs(pb.item.durationMs);
        }
        if (pb.device) {
          setActiveDevice(pb.device);
        }
      } else {
        // Playback idle / stopped on all devices
        setIsPlaying(false);
      }
    } else if (res.error?.requiresReconnect) {
      setConnectionStatus('reconnect');
    }
  }, []);

  // Poll Spotify Playback state unconditionally every 3 seconds when connected
  useEffect(() => {
    if (connectionStatus !== 'connected') return;
    fetchPlaybackState();
    const interval = setInterval(() => {
      fetchPlaybackState();
    }, 3000);
    return () => clearInterval(interval);
  }, [connectionStatus, fetchPlaybackState]);

  // Smooth local timer tick every 1000ms while isPlaying is true
  useEffect(() => {
    if (!isPlaying) return;
    const tick = setInterval(() => {
      setProgressMs((prev) => {
        if (durationMs > 0 && prev >= durationMs) return durationMs;
        return prev + 1000;
      });
    }, 1000);
    return () => clearInterval(tick);
  }, [isPlaying, durationMs]);

  // Load Available Devices
  const loadAvailableDevices = async () => {
    setIsLoadingDevices(true);
    const res = await spotifyService.getAvailableDevices();
    if (res.success) {
      setDevices(res.data);
      const active = res.data.find(d => d.is_active);
      if (active) setActiveDevice(active);
    } else if (res.error.requiresReconnect) {
      setConnectionStatus('reconnect');
    }
    setIsLoadingDevices(false);
  };

  // Load User Library Playlists
  const loadUserLibrary = async () => {
    if (!spotifyService.getAccessToken()) return;
    setIsLoadingLibrary(true);
    setLibraryError(null);
    const res = await spotifyService.getUserPlaylists();
    if (res.success) {
      setUserPlaylists(res.data);
    } else {
      setLibraryError(res.error);
      if (res.error.requiresReconnect) {
        setConnectionStatus('reconnect');
      }
    }
    setIsLoadingLibrary(false);
  };

  useEffect(() => {
    if (activeTab === 'library' && userPlaylists.length === 0 && connectionStatus === 'connected') {
      loadUserLibrary();
    }
    if (activeTab === 'devices' && connectionStatus === 'connected') {
      loadAvailableDevices();
    }
  }, [activeTab, connectionStatus]);

  // Debounced Search with AbortController (max 10 limit)
  useEffect(() => {
    const cleanQ = searchQuery.trim();
    if (!cleanQ) {
      setSearchResults({ tracks: [], playlists: [] });
      setSearchError(null);
      setIsSearching(false);
      return;
    }

    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
    }

    const abortController = new AbortController();
    searchAbortRef.current = abortController;

    const timer = setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);
      try {
        const res = await spotifyService.searchSpotify(cleanQ, {
          limit: 10,
          signal: abortController.signal,
        });

        if (res.success) {
          setSearchResults(res.data);
        } else {
          setSearchError(res.error);
          if (res.error.requiresReconnect) {
            setConnectionStatus('reconnect');
          }
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          console.warn('Search request failed:', err);
        }
      } finally {
        setIsSearching(false);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      abortController.abort();
    };
  }, [searchQuery]);

  // Handle Playlist Selection -> Fetch Items
  const handleSelectPlaylist = async (playlist: SpotifyPlaylist) => {
    haptics.selection();
    setSelectedPlaylist(playlist);
    setPlaylistError(null);
    setPlaylistTracks([]);
    setIsLoadingPlaylistTracks(true);

    if (playlistAbortRef.current) {
      playlistAbortRef.current.abort();
    }
    const abortController = new AbortController();
    playlistAbortRef.current = abortController;

    try {
      const res = await spotifyService.getPlaylistItems(playlist.id, {
        signal: abortController.signal,
      });

      if (res.success) {
        setPlaylistTracks(res.data);
      } else {
        setPlaylistError(res.error);
        if (res.error.requiresReconnect) {
          setConnectionStatus('reconnect');
        }
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        console.warn('Playlist items fetch failed:', err);
      }
    } finally {
      setIsLoadingPlaylistTracks(false);
    }
  };

  // Select & Play Track
  const handleSelectTrack = async (track: SpotifyTrack) => {
    haptics.medium();
    setActiveTrack(track);
    setIsPlaying(true);
    setProgressMs(0);
    setDurationMs(track.durationMs);

    const res = await spotifyService.playTrack(track.uri, activeDevice?.id);
    if (res.success) {
      toast.success(`Playing on Spotify: ${track.name} 🎵`);
      setTimeout(fetchPlaybackState, 400);
    } else {
      const err = res.error;
      if (err.code === 'NO_ACTIVE_DEVICE') {
        toast.info(err.userMessage);
        setActiveTab('devices');
        loadAvailableDevices();
      } else if (err.code === 'PREMIUM_REQUIRED') {
        toast.error(err.userMessage);
      } else {
        toast.error(err.userMessage || 'Could not start playback.');
      }
      setTimeout(fetchPlaybackState, 400);
    }
  };

  // Toggle Play / Pause
  const togglePlayPause = async () => {
    haptics.light();
    const devId = activeDevice?.id;
    if (isPlaying) {
      setIsPlaying(false);
      const res = await spotifyService.pauseTrack(devId);
      if (res.success) {
        setTimeout(fetchPlaybackState, 400);
      } else {
        toast.error(res.error.userMessage);
        setIsPlaying(true);
      }
    } else {
      setIsPlaying(true);
      const res = await spotifyService.playTrack(activeTrack?.uri, devId);
      if (res.success) {
        setTimeout(fetchPlaybackState, 400);
      } else {
        toast.error(res.error.userMessage);
        setIsPlaying(false);
      }
    }
  };

  // Skip Next / Prev
  const handleNextTrack = async () => {
    haptics.light();
    const devId = activeDevice?.id;
    const res = await spotifyService.nextTrack(devId);
    if (res.success) {
      setTimeout(fetchPlaybackState, 400);
    } else {
      toast.error(res.error.userMessage);
    }
  };

  const handlePrevTrack = async () => {
    haptics.light();
    const devId = activeDevice?.id;
    const res = await spotifyService.previousTrack(devId);
    if (res.success) {
      setTimeout(fetchPlaybackState, 400);
    } else {
      toast.error(res.error.userMessage);
    }
  };

  // Device Transfer
  const handleSelectDevice = async (device: SpotifyDevice) => {
    haptics.medium();
    const res = await spotifyService.transferPlayback(device.id, isPlaying);
    if (res.success) {
      setActiveDevice(device);
      toast.success(`Playback transferred to ${device.name}`);
      loadAvailableDevices();
      setTimeout(fetchPlaybackState, 400);
    } else {
      toast.error(res.error.userMessage);
    }
  };

  // OAuth Connect Trigger
  const handleOAuthConnect = async () => {
    if (!spotifyService.getClientId()) {
      toast.error('VITE_SPOTIFY_CLIENT_ID missing in .env configuration');
      return;
    }
    await spotifyService.connectSpotify();
  };

  const formatMsTime = (ms: number) => {
    if (!ms || isNaN(ms)) return '0:00';
    const totalSec = Math.floor(ms / 1000);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getDeviceIcon = (type: string) => {
    const t = (type || '').toLowerCase();
    if (t.includes('phone') || t.includes('smartphone')) return <Smartphone className="w-4 h-4" />;
    if (t.includes('speaker')) return <Speaker className="w-4 h-4" />;
    return <Monitor className="w-4 h-4" />;
  };

  return (
    <div className={`bg-card border border-border rounded-2xl overflow-hidden shadow-md ${className}`}>
      {/* ── TOP PLAYER DECK ── */}
      <div className="p-3.5 bg-surface-2/60 border-b border-border">
        <div className="flex items-center justify-between gap-3">
          {/* Active Track Artwork & Details */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="relative shrink-0 w-12 h-12 rounded-xl overflow-hidden border border-border shadow-xs bg-surface-3">
              <img
                src={activeTrack?.coverUrl || selectedPlaylist?.coverUrl || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=150'}
                alt={activeTrack?.name || 'Spotify Track'}
                className="w-full h-full object-cover"
              />
              {isPlaying && (
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                  <Disc className="w-5 h-5 text-success animate-spin [animation-duration:3s]" />
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-success flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${isPlaying ? 'bg-success' : 'bg-muted-foreground/50'}`} />
                  Spotify Connect
                </span>
                {activeDevice && (
                  <span className="text-[11px] text-muted-foreground flex items-center gap-1 truncate max-w-[120px]">
                    • {activeDevice.name}
                  </span>
                )}
              </div>

              <div className="text-sm font-semibold text-foreground truncate mt-0.5">
                {activeTrack?.name || selectedPlaylist?.name || 'Select a track or playlist'}
              </div>
              <div className="text-xs text-muted-foreground truncate">
                {activeTrack?.artist || selectedPlaylist?.description || 'Search or select from My Library'}
              </div>
            </div>
          </div>

          {/* Quick Action: Open in Spotify & Expand Toggle */}
          <div className="flex items-center gap-1.5 shrink-0">
            {activeTrack?.externalUrl && (
              <a
                href={activeTrack.externalUrl}
                target="_blank"
                rel="noreferrer"
                className="p-1.5 text-muted-foreground hover:text-success rounded-lg hover:bg-surface-3 transition-colors"
                title="Open track in Spotify"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}

            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                haptics.selection();
                setIsExpanded(!isExpanded);
              }}
              className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground rounded-xl hover:bg-surface-3 shrink-0"
              title={isExpanded ? 'Collapse Player' : 'Expand Player'}
            >
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </Button>
          </div>
        </div>

        {/* Dynamic Progress Bar */}
        {durationMs > 0 && (
          <div className="w-full bg-surface-3 h-1.5 rounded-full mt-2.5 overflow-hidden">
            <div
              className="bg-success h-full transition-all duration-300"
              style={{ width: `${Math.min(100, (progressMs / durationMs) * 100)}%` }}
            />
          </div>
        )}

        {/* Playback Control Buttons */}
        <div className="mt-2.5 pt-2 border-t border-border flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setActiveTab('devices')}
              className={`p-1.5 rounded-lg text-xs flex items-center gap-1 transition-colors ${
                activeTab === 'devices'
                  ? 'bg-success/15 text-success border border-success/30'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
              title="Active Spotify Device"
            >
              <Radio className="w-3.5 h-3.5 text-success" />
              <span className="text-[11px] font-medium hidden sm:inline">Devices</span>
            </button>
          </div>

          {/* Central Transport Controls */}
          <div className="flex items-center gap-3">
            <button
              onClick={handlePrevTrack}
              className="text-muted-foreground hover:text-foreground p-1 rounded-lg transition-colors"
              title="Previous Track"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            <button
              onClick={togglePlayPause}
              disabled={!activeTrack && !selectedPlaylist}
              className={`w-9 h-9 rounded-full font-semibold flex items-center justify-center shadow-sm transition-transform active:scale-95 ${
                activeTrack || selectedPlaylist
                  ? 'bg-success hover:bg-success/90 text-success-foreground'
                  : 'bg-surface-3 text-muted-foreground cursor-not-allowed'
              }`}
            >
              {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
            </button>

            <button
              onClick={handleNextTrack}
              className="text-muted-foreground hover:text-foreground p-1 rounded-lg transition-colors"
              title="Next Track"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          <div className="text-[11px] font-mono text-success font-medium tabular-nums shrink-0">
            {activeTrack ? `${formatMsTime(progressMs)} / ${formatMsTime(durationMs)}` : '0:00'}
          </div>
        </div>
      </div>

      {/* ── RECONNECT BANNER (WHEN EXPIRED) ── */}
      {connectionStatus === 'reconnect' && (
        <div className="p-3 bg-warning/15 border-b border-warning/30 flex items-center justify-between text-xs text-foreground">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-warning shrink-0" />
            <span>Spotify connection needs to be refreshed.</span>
          </div>
          <Button
            size="sm"
            onClick={handleOAuthConnect}
            className="h-7 bg-warning hover:bg-warning/90 text-warning-foreground font-medium rounded-lg text-[11px] shrink-0"
          >
            Reconnect
          </Button>
        </div>
      )}

      {/* ── SPOTIFY TABS NAVIGATION ── */}
      <div className="flex items-center border-b border-border bg-surface-2/80 p-1 text-xs gap-1">
        <button
          onClick={() => {
            haptics.selection();
            setActiveTab('search');
            setSelectedPlaylist(null);
          }}
          className={`flex-1 py-1.5 rounded-xl font-medium flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === 'search'
              ? 'bg-card text-success font-semibold shadow-xs'
              : 'text-muted-foreground hover:text-foreground hover:bg-surface-3/60'
          }`}
        >
          <Search className="w-3.5 h-3.5" />
          Search
        </button>

        <button
          onClick={() => {
            haptics.selection();
            setActiveTab('library');
            setSelectedPlaylist(null);
          }}
          className={`flex-1 py-1.5 rounded-xl font-medium flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === 'library'
              ? 'bg-card text-success font-semibold shadow-xs'
              : 'text-muted-foreground hover:text-foreground hover:bg-surface-3/60'
          }`}
        >
          <Library className="w-3.5 h-3.5" />
          My Library
        </button>

        <button
          onClick={() => {
            haptics.selection();
            setActiveTab('devices');
          }}
          className={`flex-1 py-1.5 rounded-xl font-medium flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === 'devices'
              ? 'bg-card text-success font-semibold shadow-xs'
              : 'text-muted-foreground hover:text-foreground hover:bg-surface-3/60'
          }`}
        >
          <Radio className="w-3.5 h-3.5" />
          Devices
        </button>
      </div>

      {/* ── EXPANDABLE TAB CONTENT ── */}
      <AnimatePresence mode="wait">
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="p-3 bg-card max-h-80 overflow-y-auto space-y-3"
          >
            {/* 🔍 TAB 1: REAL-TIME SPOTIFY SEARCH (MAX LIMIT = 10) */}
            {activeTab === 'search' && (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
                  <Input
                    placeholder="Search tracks, artists, albums"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 bg-input-bg border-border text-foreground rounded-xl text-xs h-9 focus-visible:ring-success"
                  />
                  {isSearching && (
                    <RefreshCw className="w-3.5 h-3.5 absolute right-3 top-3 text-success animate-spin" />
                  )}
                </div>

                {connectionStatus !== 'connected' && !searchQuery.trim() && (
                  <div className="p-3.5 bg-surface-2 border border-border rounded-xl text-center space-y-2">
                    <p className="text-xs text-muted-foreground">
                      Connect your Spotify account to search tracks and playlists for your workout.
                    </p>
                    <Button
                      onClick={handleOAuthConnect}
                      size="sm"
                      className="bg-success hover:bg-success/90 text-success-foreground font-medium rounded-xl text-xs"
                    >
                      Connect Spotify account
                    </Button>
                  </div>
                )}

                {/* Search Error State */}
                {searchError && (
                  <div className="p-3 bg-destructive/10 border border-destructive/30 rounded-xl text-xs text-destructive flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">Search failed</div>
                      <div>{searchError.userMessage}</div>
                    </div>
                  </div>
                )}

                {/* Empty Results State */}
                {!isSearching && searchQuery.trim() && searchResults.tracks.length === 0 && searchResults.playlists.length === 0 && !searchError && (
                  <div className="py-6 text-center text-xs text-muted-foreground">
                    No playable Spotify items found matching "{searchQuery}".
                  </div>
                )}

                {/* Tracks Search Results */}
                {searchResults.tracks.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-success flex items-center justify-between">
                      <span>Tracks</span>
                      <span className="text-[11px] text-muted-foreground font-mono">Max 10 items</span>
                    </div>
                    {searchResults.tracks.map((track, idx) => (
                      <div
                        key={track.id || idx}
                        onClick={() => handleSelectTrack(track)}
                        className={`flex items-center justify-between p-2 rounded-xl border cursor-pointer transition-colors text-xs group ${
                          activeTrack?.id === track.id
                            ? 'bg-success/15 border-success text-foreground'
                            : 'bg-surface-2/60 hover:bg-surface-2 border-border hover:border-success/40 text-foreground'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img src={track.coverUrl} alt={track.name} className="w-8 h-8 rounded-lg object-cover" />
                          <div className="min-w-0">
                            <div className="font-semibold truncate">{track.name}</div>
                            <div className="text-[11px] text-muted-foreground truncate">{track.artist}</div>
                          </div>
                        </div>
                        <Button size="sm" className="h-7 px-2.5 bg-success/15 text-success hover:bg-success hover:text-success-foreground font-medium rounded-lg text-[11px] shrink-0">
                          <Play className="w-3 h-3 fill-current mr-1" /> Play
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Playlists Search Results */}
                {searchResults.playlists.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <div className="text-xs font-semibold text-success">Playlists</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {searchResults.playlists.map((playlist, idx) => (
                        <div
                          key={playlist.id || idx}
                          onClick={() => handleSelectPlaylist(playlist)}
                          className="flex items-center gap-2 p-2 rounded-xl bg-surface-2/60 hover:bg-surface-2 border border-border hover:border-success/40 cursor-pointer transition-colors text-xs"
                        >
                          <img src={playlist.coverUrl} alt={playlist.name} className="w-8 h-8 rounded-lg object-cover shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-foreground truncate">{playlist.name}</div>
                            <div className="text-[11px] text-muted-foreground">{playlist.trackCount} tracks</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 📚 TAB 2: MY PERSONAL SPOTIFY LIBRARY */}
            {activeTab === 'library' && (
              <div className="space-y-3">
                {/* Playlist Tracklist Detail View */}
                {selectedPlaylist ? (
                  <div className="space-y-2.5">
                    <button
                      onClick={() => {
                        setSelectedPlaylist(null);
                        setPlaylistError(null);
                      }}
                      className="text-xs text-success hover:underline font-medium flex items-center gap-1"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Back to My Playlists
                    </button>

                    <div className="flex items-center justify-between p-2.5 bg-surface-2 rounded-xl border border-border">
                      <div className="flex items-center gap-3 min-w-0">
                        <img src={selectedPlaylist.coverUrl} alt={selectedPlaylist.name} className="w-10 h-10 rounded-xl object-cover" />
                        <div className="min-w-0">
                          <div className="font-semibold text-foreground text-xs truncate">{selectedPlaylist.name}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {selectedPlaylist.ownerName ? `By ${selectedPlaylist.ownerName} • ` : ''}
                            {selectedPlaylist.trackCount} items
                          </div>
                        </div>
                      </div>
                      {selectedPlaylist.externalUrl && (
                        <a
                          href={selectedPlaylist.externalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 text-muted-foreground hover:text-success rounded-lg hover:bg-surface-3 shrink-0"
                          title="Open playlist in Spotify"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                    </div>

                    {/* Playlist Loading State */}
                    {isLoadingPlaylistTracks && (
                      <div className="py-8 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
                        <RefreshCw className="w-4 h-4 animate-spin text-success" />
                        Loading playlist items...
                      </div>
                    )}

                    {/* Defensive Playlist 403 Forbidden Error State */}
                    {playlistError && (
                      <div className="p-4 bg-warning/10 border border-warning/30 rounded-2xl space-y-2">
                        <div className="flex items-center gap-2 text-warning font-semibold text-xs">
                          <ShieldAlert className="w-4 h-4 shrink-0" />
                          Playlist restricted (403)
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {playlistError.userMessage}
                        </p>
                        {selectedPlaylist.externalUrl && (
                          <div className="pt-1">
                            <a
                              href={selectedPlaylist.externalUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-success hover:underline"
                            >
                              Open on Spotify Web/App <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Genuine Empty Playlist State (Not Error) */}
                    {!isLoadingPlaylistTracks && !playlistError && playlistTracks.length === 0 && (
                      <div className="py-6 text-center text-xs text-muted-foreground">
                        This playlist has no playable tracks.
                      </div>
                    )}

                    {/* Playable Playlist Track List */}
                    {!isLoadingPlaylistTracks && !playlistError && playlistTracks.length > 0 && (
                      <div className="space-y-1.5">
                        {playlistTracks.map((track, idx) => (
                          <div
                            key={track.id || idx}
                            onClick={() => handleSelectTrack(track)}
                            className={`flex items-center justify-between p-2 rounded-xl border cursor-pointer transition-colors text-xs ${
                              activeTrack?.id === track.id
                                ? 'bg-success/15 border-success text-foreground'
                                : 'bg-surface-2/60 hover:bg-surface-2 border-border hover:border-success/40 text-foreground'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <img src={track.coverUrl} alt={track.name} className="w-8 h-8 rounded-lg object-cover" />
                              <div className="min-w-0">
                                <div className="font-semibold truncate">{track.name}</div>
                                <div className="text-[11px] text-muted-foreground truncate">{track.artist}</div>
                              </div>
                            </div>
                            <Button size="sm" className="h-7 px-2 bg-success/15 text-success hover:bg-success hover:text-success-foreground font-medium rounded-lg text-[11px] shrink-0">
                              <Play className="w-3 h-3 fill-current mr-1" /> Play
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-semibold text-foreground">Personal Spotify playlists</div>
                      {userProfile && (
                        <span className="text-[11px] text-success bg-success/10 px-2 py-0.5 rounded-full border border-success/25">
                          {userProfile.displayName}
                        </span>
                      )}
                    </div>

                    {connectionStatus !== 'connected' && (
                      <div className="p-3.5 bg-surface-2 border border-border rounded-xl space-y-2 text-center">
                        <p className="text-xs text-muted-foreground">
                          Connect your Spotify account in <strong className="text-foreground">Settings</strong> to sync your playlists.
                        </p>
                        <Button
                          onClick={handleOAuthConnect}
                          size="sm"
                          className="bg-success hover:bg-success/90 text-success-foreground font-medium rounded-xl text-xs"
                        >
                          Connect Spotify
                        </Button>
                      </div>
                    )}

                    {libraryError && (
                      <div className="p-3 bg-destructive/10 border border-destructive/30 rounded-xl text-xs text-destructive flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-semibold">Library sync failed</div>
                          <div>{libraryError.userMessage}</div>
                        </div>
                      </div>
                    )}

                    {isLoadingLibrary ? (
                      <div className="py-8 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
                        <RefreshCw className="w-4 h-4 animate-spin text-success" />
                        Pulling your Spotify playlists...
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {userPlaylists.map((playlist, idx) => (
                          <div
                            key={playlist.id || idx}
                            onClick={() => handleSelectPlaylist(playlist)}
                            className="flex items-center justify-between p-2 rounded-xl bg-surface-2/60 hover:bg-surface-2 border border-border hover:border-success/40 cursor-pointer transition-colors text-xs group"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <img src={playlist.coverUrl} alt={playlist.name} className="w-9 h-9 rounded-lg object-cover shrink-0" />
                              <div className="min-w-0">
                                <div className="font-semibold truncate text-xs text-foreground group-hover:text-success">{playlist.name}</div>
                                <div className="text-[11px] text-muted-foreground">{playlist.trackCount} items</div>
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-success shrink-0" />
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* 📻 TAB 3: SPOTIFY CONNECT DEVICES */}
            {activeTab === 'devices' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Radio className="w-3.5 h-3.5 text-success" /> Connected Spotify devices
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={loadAvailableDevices}
                    disabled={isLoadingDevices}
                    className="h-7 px-2 text-xs text-success hover:bg-surface-2"
                  >
                    <RefreshCw className={`w-3 h-3 mr-1 ${isLoadingDevices ? 'animate-spin' : ''}`} /> Refresh
                  </Button>
                </div>

                {isLoadingDevices ? (
                  <div className="py-8 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin text-success" />
                    Scanning for active Spotify devices...
                  </div>
                ) : devices.length > 0 ? (
                  <div className="space-y-2">
                    {devices.map((d, idx) => (
                      <div
                        key={d.id || idx}
                        onClick={() => handleSelectDevice(d)}
                        className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-colors text-xs ${
                          d.is_active
                            ? 'bg-success/15 border-success text-foreground'
                            : 'bg-surface-2/60 hover:bg-surface-2 border-border text-foreground'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`p-2 rounded-lg ${d.is_active ? 'bg-success text-success-foreground' : 'bg-surface-3 text-muted-foreground'}`}>
                            {getDeviceIcon(d.type)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold flex items-center gap-2 truncate">
                              {d.name}
                              {d.is_active && (
                                <span className="w-2 h-2 rounded-full bg-success shrink-0" />
                              )}
                            </div>
                            <div className="text-[11px] text-muted-foreground capitalize">
                              {d.type} {d.volume_percent ? `• Volume ${d.volume_percent}%` : ''}
                            </div>
                          </div>
                        </div>

                        {d.is_active ? (
                          <span className="text-[11px] font-medium text-success bg-success/15 px-2 py-0.5 rounded-full border border-success/30">
                            Active
                          </span>
                        ) : (
                          <Button size="sm" className="h-7 text-[11px] font-medium bg-surface-3 hover:bg-success hover:text-success-foreground text-foreground">
                            Switch
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 bg-surface-2 border border-border rounded-2xl text-center space-y-2">
                    <Radio className="w-6 h-6 text-success mx-auto" />
                    <div className="text-xs font-semibold text-foreground">No active Spotify device found</div>
                    <p className="text-xs text-muted-foreground max-w-xs mx-auto leading-relaxed">
                      Open Spotify on your phone, desktop app, or browser player, start playing any song, and click Refresh.
                    </p>
                    <Button
                      onClick={loadAvailableDevices}
                      size="sm"
                      className="bg-success hover:bg-success/90 text-success-foreground font-medium rounded-xl text-xs mt-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Retry device detection
                    </Button>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
