import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Music, Search, Play, Pause, SkipBack, SkipForward,
  ChevronDown, ChevronUp, Disc, Library, RefreshCw, ChevronRight, ArrowLeft,
  ExternalLink, Smartphone, Monitor, Speaker, AlertTriangle, Radio, ShieldAlert, KeyRound
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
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
    const authUrl = await spotifyService.getAuthUrl();
    if (!authUrl) {
      toast.error('VITE_SPOTIFY_CLIENT_ID missing in .env configuration');
      return;
    }
    window.location.href = authUrl;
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
    <div className={`bg-slate-950/90 border border-emerald-500/40 rounded-2xl overflow-hidden shadow-2xl backdrop-blur-2xl ring-1 ring-emerald-500/20 ${className}`}>
      {/* ── TOP PLAYER DECK ── */}
      <div className="p-3.5 bg-gradient-to-r from-emerald-950/90 via-slate-900 to-slate-900 border-b border-emerald-500/30">
        <div className="flex items-center justify-between gap-3">
          {/* Active Track Artwork & Details */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="relative shrink-0 w-12 h-12 rounded-xl overflow-hidden border border-emerald-500/40 shadow-lg bg-slate-900">
              <img
                src={activeTrack?.coverUrl || selectedPlaylist?.coverUrl || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=150'}
                alt={activeTrack?.name || 'Spotify Track'}
                className="w-full h-full object-cover"
              />
              {isPlaying && (
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                  <Disc className="w-5 h-5 text-emerald-400 animate-spin [animation-duration:3s]" />
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black tracking-widest text-emerald-400 uppercase flex items-center gap-1">
                  <span className={`w-2 h-2 rounded-full ${isPlaying ? 'bg-emerald-400 animate-ping' : 'bg-slate-500'}`} />
                  Spotify Connect
                </span>
                {activeDevice && (
                  <span className="text-[10px] text-slate-400 flex items-center gap-1 truncate max-w-[120px]">
                    • {activeDevice.name}
                  </span>
                )}
              </div>

              <div className="text-sm font-extrabold text-white truncate mt-0.5">
                {activeTrack?.name || selectedPlaylist?.name || 'Select a Track or Playlist'}
              </div>
              <div className="text-xs text-slate-400 truncate">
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
                className="p-1.5 text-slate-400 hover:text-emerald-400 rounded-lg hover:bg-slate-800 transition-colors"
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
              className="h-8 w-8 p-0 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 shrink-0"
              title={isExpanded ? 'Collapse Player' : 'Expand Player'}
            >
              {isExpanded ? <ChevronUp className="w-4.5 h-4.5" /> : <ChevronDown className="w-4.5 h-4.5" />}
            </Button>
          </div>
        </div>

        {/* Dynamic Progress Bar */}
        {durationMs > 0 && (
          <div className="w-full bg-slate-800 h-1.5 rounded-full mt-2.5 overflow-hidden">
            <div
              className="bg-emerald-400 h-full transition-all duration-300"
              style={{ width: `${Math.min(100, (progressMs / durationMs) * 100)}%` }}
            />
          </div>
        )}

        {/* Playback Control Buttons */}
        <div className="mt-2.5 pt-2 border-t border-emerald-500/15 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setActiveTab('devices')}
              className={`p-1.5 rounded-lg text-xs flex items-center gap-1 transition-colors ${
                activeTab === 'devices'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Active Spotify Device"
            >
              <Radio className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-[10px] font-bold hidden sm:inline">Devices</span>
            </button>
          </div>

          {/* Central Transport Controls */}
          <div className="flex items-center gap-3">
            <button
              onClick={handlePrevTrack}
              className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors"
              title="Previous Track"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            <button
              onClick={togglePlayPause}
              disabled={!activeTrack && !selectedPlaylist}
              className={`w-9 h-9 rounded-full font-bold flex items-center justify-center shadow-lg transition-transform active:scale-95 ${
                activeTrack || selectedPlaylist
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/30'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
            </button>

            <button
              onClick={handleNextTrack}
              className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors"
              title="Next Track"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          <div className="text-[11px] font-mono text-emerald-400 font-semibold shrink-0">
            {activeTrack ? `${formatMsTime(progressMs)} / ${formatMsTime(durationMs)}` : '0:00'}
          </div>
        </div>
      </div>

      {/* ── RECONNECT BANNER (WHEN EXPIRED) ── */}
      {connectionStatus === 'reconnect' && (
        <div className="p-3 bg-amber-950/60 border-b border-amber-500/30 flex items-center justify-between text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Spotify connection needs to be refreshed.</span>
          </div>
          <Button
            size="sm"
            onClick={handleOAuthConnect}
            className="h-7 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-[11px] shrink-0"
          >
            Reconnect
          </Button>
        </div>
      )}

      {/* ── SPOTIFY TABS NAVIGATION ── */}
      <div className="flex items-center border-b border-emerald-500/20 bg-slate-900/90 p-1 text-xs">
        <button
          onClick={() => {
            haptics.selection();
            setActiveTab('search');
            setSelectedPlaylist(null);
          }}
          className={`flex-1 py-1.5 rounded-xl font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === 'search'
              ? 'bg-emerald-500 text-slate-950 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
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
          className={`flex-1 py-1.5 rounded-xl font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === 'library'
              ? 'bg-emerald-500 text-slate-950 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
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
          className={`flex-1 py-1.5 rounded-xl font-extrabold flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === 'devices'
              ? 'bg-emerald-500 text-slate-950 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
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
            className="p-3 bg-slate-950/80 max-h-80 overflow-y-auto space-y-3"
          >
            {/* 🔍 TAB 1: REAL-TIME SPOTIFY SEARCH (MAX LIMIT = 10) */}
            {activeTab === 'search' && (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <Input
                    placeholder="Search tracks, artists, albums (max 10 results)..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 bg-slate-900 border-emerald-500/30 text-white rounded-xl text-xs h-9 focus-visible:ring-emerald-500"
                  />
                  {isSearching && (
                    <RefreshCw className="w-3.5 h-3.5 absolute right-3 top-3 text-emerald-400 animate-spin" />
                  )}
                </div>

                {connectionStatus !== 'connected' && !searchQuery.trim() && (
                  <div className="p-3.5 bg-slate-900/90 border border-emerald-500/30 rounded-xl text-center space-y-2">
                    <p className="text-xs text-slate-300">
                      Connect your Spotify account to search tracks & playlists for your workout!
                    </p>
                    <Button
                      onClick={handleOAuthConnect}
                      size="sm"
                      className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs"
                    >
                      Connect Spotify Account
                    </Button>
                  </div>
                )}

                {/* Search Error State */}
                {searchError && (
                  <div className="p-3 bg-red-950/40 border border-red-500/30 rounded-xl text-xs text-red-300 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-red-200">Search Failed</div>
                      <div>{searchError.userMessage}</div>
                    </div>
                  </div>
                )}

                {/* Empty Results State */}
                {!isSearching && searchQuery.trim() && searchResults.tracks.length === 0 && searchResults.playlists.length === 0 && !searchError && (
                  <div className="py-6 text-center text-xs text-slate-400">
                    No playable Spotify items found matching "{searchQuery}".
                  </div>
                )}

                {/* Tracks Search Results */}
                {searchResults.tracks.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-extrabold text-emerald-400 uppercase tracking-wider flex items-center justify-between">
                      <span>Tracks</span>
                      <span className="text-[10px] text-slate-500 font-mono">Max 10 items</span>
                    </div>
                    {searchResults.tracks.map((track, idx) => (
                      <div
                        key={track.id || idx}
                        onClick={() => handleSelectTrack(track)}
                        className={`flex items-center justify-between p-2 rounded-xl border cursor-pointer transition-colors text-xs group ${
                          activeTrack?.id === track.id
                            ? 'bg-emerald-500/20 border-emerald-500 text-white'
                            : 'bg-slate-900/80 hover:bg-emerald-500/15 border-slate-800 hover:border-emerald-500/40 text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img src={track.coverUrl} alt={track.name} className="w-8 h-8 rounded-lg object-cover" />
                          <div className="min-w-0">
                            <div className="font-bold truncate">{track.name}</div>
                            <div className="text-[11px] text-slate-400 truncate">{track.artist}</div>
                          </div>
                        </div>
                        <Button size="sm" className="h-7 px-2.5 bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500 hover:text-slate-950 font-extrabold rounded-lg text-[11px] shrink-0">
                          <Play className="w-3 h-3 fill-current mr-1" /> Play
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Playlists Search Results */}
                {searchResults.playlists.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <div className="text-[11px] font-extrabold text-emerald-400 uppercase tracking-wider">Playlists</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {searchResults.playlists.map((playlist, idx) => (
                        <div
                          key={playlist.id || idx}
                          onClick={() => handleSelectPlaylist(playlist)}
                          className="flex items-center gap-2 p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500/40 cursor-pointer transition-colors text-xs"
                        >
                          <img src={playlist.coverUrl} alt={playlist.name} className="w-8 h-8 rounded-lg object-cover shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-slate-200 truncate">{playlist.name}</div>
                            <div className="text-[10px] text-slate-400">{playlist.trackCount} tracks</div>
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
                      className="text-xs text-emerald-400 hover:text-emerald-300 font-bold flex items-center gap-1"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Back to My Playlists
                    </button>

                    <div className="flex items-center justify-between p-2.5 bg-slate-900/90 rounded-xl border border-emerald-500/30">
                      <div className="flex items-center gap-3 min-w-0">
                        <img src={selectedPlaylist.coverUrl} alt={selectedPlaylist.name} className="w-10 h-10 rounded-xl object-cover" />
                        <div className="min-w-0">
                          <div className="font-extrabold text-white text-xs truncate">{selectedPlaylist.name}</div>
                          <div className="text-[11px] text-slate-400">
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
                          className="p-1.5 text-slate-400 hover:text-emerald-400 rounded-lg hover:bg-slate-800 shrink-0"
                          title="Open playlist in Spotify"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                    </div>

                    {/* Playlist Loading State */}
                    {isLoadingPlaylistTracks && (
                      <div className="py-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                        <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
                        Loading playlist items...
                      </div>
                    )}

                    {/* Defensive Playlist 403 Forbidden Error State */}
                    {playlistError && (
                      <div className="p-4 bg-amber-950/40 border border-amber-500/40 rounded-2xl space-y-2">
                        <div className="flex items-center gap-2 text-amber-400 font-bold text-xs">
                          <ShieldAlert className="w-4 h-4 shrink-0" />
                          Playlist Restricted (403)
                        </div>
                        <p className="text-xs text-amber-200/90 leading-relaxed">
                          {playlistError.userMessage}
                        </p>
                        {selectedPlaylist.externalUrl && (
                          <div className="pt-1">
                            <a
                              href={selectedPlaylist.externalUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:underline"
                            >
                              Open on Spotify Web/App <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Genuine Empty Playlist State (Not Error) */}
                    {!isLoadingPlaylistTracks && !playlistError && playlistTracks.length === 0 && (
                      <div className="py-6 text-center text-xs text-slate-400">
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
                                ? 'bg-emerald-500/20 border-emerald-500 text-white'
                                : 'bg-slate-900/80 hover:bg-emerald-500/15 border-slate-800 hover:border-emerald-500/40 text-slate-200'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <img src={track.coverUrl} alt={track.name} className="w-8 h-8 rounded-lg object-cover" />
                              <div className="min-w-0">
                                <div className="font-bold truncate">{track.name}</div>
                                <div className="text-[11px] text-slate-400 truncate">{track.artist}</div>
                              </div>
                            </div>
                            <Button size="sm" className="h-7 px-2 bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500 hover:text-slate-950 font-extrabold rounded-lg text-[11px] shrink-0">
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
                      <div className="text-xs font-bold text-slate-200">Personal Spotify Playlists</div>
                      {userProfile && (
                        <span className="text-[10px] text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/30">
                          {userProfile.displayName}
                        </span>
                      )}
                    </div>

                    {connectionStatus !== 'connected' && (
                      <div className="p-3.5 bg-slate-900/90 border border-emerald-500/30 rounded-xl space-y-2 text-center">
                        <p className="text-xs text-slate-300">
                          Connect your Spotify account in <strong className="text-emerald-400">Settings</strong> to sync your playlists!
                        </p>
                        <Button
                          onClick={handleOAuthConnect}
                          size="sm"
                          className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs"
                        >
                          Connect Spotify
                        </Button>
                      </div>
                    )}

                    {libraryError && (
                      <div className="p-3 bg-red-950/40 border border-red-500/30 rounded-xl text-xs text-red-300 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold text-red-200">Library Sync Failed</div>
                          <div>{libraryError.userMessage}</div>
                        </div>
                      </div>
                    )}

                    {isLoadingLibrary ? (
                      <div className="py-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                        <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
                        Pulling your Spotify playlists...
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {userPlaylists.map((playlist, idx) => (
                          <div
                            key={playlist.id || idx}
                            onClick={() => handleSelectPlaylist(playlist)}
                            className="flex items-center justify-between p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500/40 cursor-pointer transition-all text-xs group"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <img src={playlist.coverUrl} alt={playlist.name} className="w-9 h-9 rounded-lg object-cover shrink-0" />
                              <div className="min-w-0">
                                <div className="font-bold truncate text-xs text-slate-200 group-hover:text-emerald-300">{playlist.name}</div>
                                <div className="text-[10px] text-slate-400">{playlist.trackCount} items</div>
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 shrink-0" />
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
                  <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                    <Radio className="w-3.5 h-3.5 text-emerald-400" /> Connected Spotify Devices
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={loadAvailableDevices}
                    disabled={isLoadingDevices}
                    className="h-7 px-2 text-xs text-emerald-400 hover:text-emerald-300 hover:bg-slate-800"
                  >
                    <RefreshCw className={`w-3 h-3 mr-1 ${isLoadingDevices ? 'animate-spin' : ''}`} /> Refresh
                  </Button>
                </div>

                {isLoadingDevices ? (
                  <div className="py-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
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
                            ? 'bg-emerald-500/20 border-emerald-500 text-white'
                            : 'bg-slate-900/80 hover:bg-slate-800 border-slate-800 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`p-2 rounded-lg ${d.is_active ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'}`}>
                            {getDeviceIcon(d.type)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold flex items-center gap-2 truncate">
                              {d.name}
                              {d.is_active && (
                                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0" />
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 capitalize">
                              {d.type} {d.volume_percent ? `• Volume ${d.volume_percent}%` : ''}
                            </div>
                          </div>
                        </div>

                        {d.is_active ? (
                          <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/20 px-2 py-0.5 rounded-full border border-emerald-500/30">
                            Active
                          </span>
                        ) : (
                          <Button size="sm" className="h-7 text-[11px] font-bold bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-slate-200">
                            Switch
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 bg-slate-900/90 border border-emerald-500/20 rounded-2xl text-center space-y-2">
                    <Radio className="w-6 h-6 text-emerald-400 mx-auto animate-pulse" />
                    <div className="text-xs font-extrabold text-white">No Active Spotify Device Found</div>
                    <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">
                      Open Spotify on your phone, desktop app, or browser player, start playing any song, and click Refresh.
                    </p>
                    <Button
                      onClick={loadAvailableDevices}
                      size="sm"
                      className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs mt-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Retry Device Detection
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
