import React, { useState, useEffect } from 'react';
import { Music, Key, LogOut, CheckCircle2, ChevronLeft, ExternalLink, Sparkles, RefreshCw, ShieldCheck, Radio, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { haptics } from '@/lib/haptics';
import { spotifyService, SpotifyUserProfile } from '@/lib/spotify-service';

interface SpotifySettingsModuleProps {
  onBack: () => void;
}

export const SpotifySettingsModule: React.FC<SpotifySettingsModuleProps> = ({ onBack }) => {
  const [userProfile, setUserProfile] = useState<SpotifyUserProfile | null>(() => spotifyService.getUserProfile());
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnected, setIsConnected] = useState<boolean>(() => !!spotifyService.getAccessToken());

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
    const authUrl = await spotifyService.getAuthUrl();
    if (!authUrl) {
      toast.error('VITE_SPOTIFY_CLIENT_ID is missing in .env configuration');
      return;
    }
    haptics.medium();
    setIsConnecting(true);
    window.location.href = authUrl;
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
            Spotify Integration (2026 Web API)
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
      </div>
    </div>
  );
};
