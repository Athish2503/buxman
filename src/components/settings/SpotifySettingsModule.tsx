import React, { useState, useEffect } from 'react';
import { Music, Key, LogOut, CheckCircle2, ChevronLeft, ExternalLink, Sparkles, RefreshCw, ShieldCheck, Radio, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/lib/toast';
import { haptics } from '@/lib/haptics';
import { spotifyService, SpotifyUserProfile } from '@/lib/spotify-service';

interface SpotifySettingsModuleProps {
  onBack: () => void;
}

export const SpotifySettingsModule: React.FC<SpotifySettingsModuleProps> = ({ onBack }) => {
  const [userProfile, setUserProfile] = useState<SpotifyUserProfile | null>(() => spotifyService.getUserProfile());
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnected, setIsConnected] = useState<boolean>(() => !!spotifyService.getAccessToken());
  const [customClientId, setCustomClientId] = useState(() => spotifyService.getClientId());
  const [showClientIdEdit, setShowClientIdEdit] = useState(false);

  const handleSaveClientId = () => {
    spotifyService.setClientId(customClientId);
    toast.success('Spotify Client ID updated');
    setShowClientIdEdit(false);
  };

  useEffect(() => {
    // Handle return from OAuth callback
    spotifyService.handleAuthCallback().then(success => {
      if (success) {
        const profile = spotifyService.getUserProfile();
        setUserProfile(profile);
        setIsConnected(true);
        toast.success('Successfully connected Spotify account!');
      }
    });

    const handleAuthChange = () => {
      setUserProfile(spotifyService.getUserProfile());
      setIsConnected(!!spotifyService.getAccessToken());
    };
    window.addEventListener('spotify-auth-changed', handleAuthChange);
    return () => window.removeEventListener('spotify-auth-changed', handleAuthChange);
  }, []);

  const handleConnect = async () => {
    if (!spotifyService.getClientId()) {
      toast.error('VITE_SPOTIFY_CLIENT_ID is missing in .env configuration');
      return;
    }
    haptics.medium();
    setIsConnecting(true);
    await spotifyService.connectSpotify();
    setIsConnecting(false);
  };

  const handleDisconnect = () => {
    haptics.light();
    spotifyService.logout();
    setUserProfile(null);
    setIsConnected(false);
    toast.info('Disconnected from Spotify');
  };

  return (
    <div className="space-y-4 px-1">
      {/* Top Header */}
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={onBack}
          className="rounded-xl h-9 w-9 p-0 text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <div>
          <h3 className="text-base font-extrabold text-foreground flex items-center gap-2">
            <Music className="w-5 h-5 text-emerald-400" />
            Spotify Integration
          </h3>
          <p className="text-xs text-muted-foreground">
            Connect your Spotify account for live gym session music controls, playlists, & Spotify Connect.
          </p>
        </div>
      </div>

      {/* Main Connection Status Card */}
      <div className="p-5 rounded-3xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/40 via-card/60 to-card/90 backdrop-blur-md space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Music className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="font-extrabold text-sm text-foreground flex items-center gap-2">
                Spotify Account
                {isConnected ? (
                  <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/20 px-2 py-0.5 rounded-full border border-emerald-500/30 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Connected
                  </span>
                ) : (
                  <span className="text-[10px] font-bold text-amber-400 bg-amber-500/20 px-2 py-0.5 rounded-full border border-amber-500/30">
                    Not Connected
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {userProfile ? `Linked as ${userProfile.displayName}` : 'OAuth 2.0 PKCE Code Flow'}
              </p>
            </div>
          </div>
        </div>

        {isConnected && userProfile ? (
          <div className="p-4 rounded-2xl bg-muted/40 border border-border/50 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground font-medium">Display Name</span>
              <span className="font-bold text-foreground">{userProfile.displayName}</span>
            </div>
            {userProfile.email && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground font-medium">Account Email</span>
                <span className="font-mono text-foreground">{userProfile.email}</span>
              </div>
            )}
            {userProfile.product && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground font-medium">Subscription Tier</span>
                <span className="font-bold text-emerald-400 uppercase text-[11px] bg-emerald-500/10 px-2 py-0.5 rounded">
                  {userProfile.product}
                </span>
              </div>
            )}

            <div className="pt-3 border-t border-border/40 flex items-center justify-between gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleConnect}
                className="rounded-xl text-xs font-bold h-9 px-3 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
              >
                <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Refresh / Reconnect
              </Button>

              <Button
                variant="destructive"
                size="sm"
                onClick={handleDisconnect}
                className="rounded-xl text-xs font-bold h-9 px-3"
              >
                <LogOut className="w-3.5 h-3.5 mr-1.5" /> Disconnect
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 pt-1">
            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-emerald-400">
                <ShieldCheck className="w-4 h-4" /> Secure PKCE Authorization Flow
              </div>
              <p className="text-[11px] text-muted-foreground">
                Log in to Spotify to enable track search, personal library sync, and remote Spotify Connect playback directly inside your live gym workouts.
              </p>
            </div>

            <Button
              onClick={handleConnect}
              disabled={isConnecting}
              className="w-full bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-extrabold rounded-2xl h-11 text-xs shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2"
            >
              {isConnecting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" /> Redirecting to Spotify...
                </>
              ) : (
                <>
                  <Music className="w-4 h-4" /> Connect Spotify Account (OAuth)
                </>
              )}
            </Button>
          </div>
        )}

        {/* Developer Mode & Multi-Account Guidance Card */}
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 space-y-2 text-xs">
          <div className="font-bold text-amber-400 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Spotify Developer Mode Notice for Multiple Accounts
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            If your Spotify App is in <strong>Development Mode</strong> on the Spotify Developer Dashboard, Spotify restricts API access to registered test users.
          </p>
          <div className="p-2.5 rounded-xl bg-background/60 border border-border/40 text-[11px] text-foreground space-y-1">
            <div className="font-semibold text-amber-300">To allow a friend or another Spotify account:</div>
            <ol className="list-decimal list-inside space-y-0.5 text-muted-foreground">
              <li>Open <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noreferrer" className="text-emerald-400 underline font-semibold">Spotify Developer Dashboard</a></li>
              <li>Select your App &rarr; Go to <strong>Users and Access</strong></li>
              <li>Click <strong>Add User</strong> & enter your friend's Spotify account email</li>
            </ol>
          </div>
        </div>

        {/* Client ID Customization */}
        <div className="p-4 rounded-2xl bg-muted/40 border border-border/50 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <Key className="w-3.5 h-3.5 text-emerald-400" /> Spotify Client ID
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowClientIdEdit(!showClientIdEdit)}
              className="text-[11px] h-7 text-emerald-400 hover:text-emerald-300"
            >
              {showClientIdEdit ? 'Cancel' : 'Change'}
            </Button>
          </div>

          {showClientIdEdit ? (
            <div className="space-y-2 pt-1">
              <input
                type="text"
                value={customClientId}
                onChange={(e) => setCustomClientId(e.target.value)}
                placeholder="Enter Spotify Client ID..."
                className="w-full h-9 px-3 text-xs font-mono rounded-xl bg-background border border-border text-foreground focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
              <Button
                size="sm"
                onClick={handleSaveClientId}
                className="w-full bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold rounded-xl h-8 text-xs"
              >
                Save Client ID
              </Button>
            </div>
          ) : (
            <div className="text-[11px] font-mono text-muted-foreground truncate bg-background/50 px-3 py-1.5 rounded-xl border border-border/40">
              {spotifyService.getClientId() || 'Not set (using default .env)'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
