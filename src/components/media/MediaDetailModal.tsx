import {
  Star,
  Film,
  Tv,
  Clock,
  Pin,
  Edit2,
  Trash2,
  Play,
  Check,
  FolderHeart,
  Share2,
  Plus,
  Minus,
} from 'lucide-react';
import { toast } from '@/lib/toast';
import { MediaRecommendation } from '@/types/media';
import { PLATFORM_CONFIG } from './platformConfig';
import { cn } from '@/lib/utils';
import { haptics } from '@/lib/haptics';
import { FullScreenSheet, Card, Chip } from '@/components/ui/m';

export interface MediaDetailModalProps {
  item: MediaRecommendation | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (item: MediaRecommendation) => void;
  onDelete: (item: MediaRecommendation) => void;
  onTogglePin: (item: MediaRecommendation) => void;
  onStartWatching: (item: MediaRecommendation) => void;
  onRate: (item: MediaRecommendation) => void;
  onManageLists?: (item: MediaRecommendation) => void;
  onUpdateProgress?: (
    item: MediaRecommendation,
    patch: { currentSeason?: number; currentEpisode?: number; totalEpisodes?: number }
  ) => void;
  contactName?: string;
}

export function MediaDetailModal({
  item,
  open,
  onOpenChange,
  onEdit,
  onDelete,
  onTogglePin,
  onStartWatching,
  onRate,
  onManageLists,
  onUpdateProgress,
  contactName = 'Self',
}: MediaDetailModalProps) {
  if (!item) return null;

  const platformInfo = item.platform ? PLATFORM_CONFIG[item.platform] : null;
  const isMovie = item.type === 'movie';

  const handleShare = async () => {
    haptics.selection();
    const epPart =
      !isMovie && (item.currentSeason || item.currentEpisode)
        ? ` (S${item.currentSeason || 1}·Ep${item.currentEpisode || 1})`
        : '';
    const ratingPart = item.rating ? ` · ${item.rating}/5★` : item.imdbRating ? ` · IMDb ${item.imdbRating}` : '';
    const text = `🎬 ${item.title}${item.releaseYear ? ` (${item.releaseYear})` : ''}${epPart}${ratingPart}${item.notes ? `\n"${item.notes}"` : ''}\n\nShared from Buxman Watchlist`;
    try {
      if (navigator.share) {
        await navigator.share({ title: item.title, text });
        return;
      }
    } catch {
      // Fallback to clipboard if user cancels or share unsupported
    }
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Recommendation copied to share');
    } catch {
      toast.error('Could not copy recommendation');
    }
  };

  return (
    <FullScreenSheet
      open={open}
      onOpenChange={onOpenChange}
      navigationStyle="back"
      title={item.title}
      headerRight={
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Share recommendation"
            onClick={() => void handleShare()}
            className="h-11 w-11 rounded-full flex items-center justify-center bg-surface-2 text-muted-foreground active:scale-95 transition-transform"
          >
            <Share2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={item.pinned ? 'Unpin' : 'Pin'}
            onClick={() => {
              haptics.selection();
              onTogglePin(item);
            }}
            className={cn(
              'h-11 w-11 rounded-full flex items-center justify-center',
              item.pinned
                ? 'bg-primary-container text-primary-on-container'
                : 'bg-surface-2 text-muted-foreground'
            )}
          >
            <Pin className="h-4 w-4" />
          </button>
          {onManageLists && (
            <button
              type="button"
              aria-label="Manage lists"
              onClick={() => {
                haptics.selection();
                onManageLists(item);
              }}
              className="h-11 w-11 rounded-full bg-surface-2 text-muted-foreground flex items-center justify-center"
            >
              <FolderHeart className="h-4 w-4" />
            </button>
          )}
        </div>
      }
      footer={
        <div className="flex items-center gap-2.5">
          {item.status === 'to_watch' && (
            <button
              type="button"
              onClick={() => {
                onStartWatching(item);
                onOpenChange(false);
              }}
              className="flex-1 min-h-[48px] rounded-tile bg-primary text-primary-foreground type-label font-semibold flex items-center justify-center gap-2"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Start watching</span>
            </button>
          )}
          {item.status === 'watching' && (
            <button
              type="button"
              onClick={() => {
                onRate(item);
                onOpenChange(false);
              }}
              className="flex-1 min-h-[48px] rounded-tile bg-success text-white type-label font-semibold flex items-center justify-center gap-2"
            >
              <Check className="h-4 w-4" />
              <span>Mark watched</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
              onEdit(item);
            }}
            className="min-h-[48px] px-4 rounded-tile bg-surface-2 text-foreground type-label font-semibold flex items-center justify-center gap-1.5"
          >
            <Edit2 className="h-4 w-4" />
            <span>Edit</span>
          </button>
          <button
            type="button"
            aria-label="Delete"
            onClick={() => {
              haptics.heavy();
              onDelete(item);
              onOpenChange(false);
            }}
            className="h-12 w-12 shrink-0 rounded-tile bg-destructive/15 text-destructive flex items-center justify-center"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      }
    >
      <div className="space-y-5 pb-4">
        {/* Blurred Poster Header */}
        <div className="relative rounded-card overflow-hidden bg-surface-2 min-h-[210px] flex items-end p-4">
          {item.posterUrl && (
            <>
              <img
                src={item.posterUrl}
                alt={item.title}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover blur-md scale-110 opacity-45"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
            </>
          )}

          <div className="relative z-10 flex items-end gap-4 w-full">
            {item.posterUrl ? (
              <img
                src={item.posterUrl}
                alt={item.title}
                referrerPolicy="no-referrer"
                className="h-36 w-24 rounded-tile object-cover shadow-lg shrink-0"
              />
            ) : (
              <div className="h-36 w-24 rounded-tile bg-primary-container text-primary-on-container flex items-center justify-center shrink-0">
                {isMovie ? <Film className="h-8 w-8" /> : <Tv className="h-8 w-8" />}
              </div>
            )}

            <div className={cn('min-w-0 flex-1', item.posterUrl ? 'text-white' : 'text-foreground')}>
              <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                <span
                  className={cn(
                    'px-2 py-0.5 rounded-full type-micro font-semibold uppercase',
                    item.posterUrl ? 'bg-white/20 text-white' : 'bg-surface-3 text-foreground'
                  )}
                >
                  {item.type}
                </span>
                {item.releaseYear && (
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded-full type-micro font-mono',
                      item.posterUrl ? 'bg-white/15 text-white' : 'bg-surface-3 text-muted-foreground'
                    )}
                  >
                    {item.releaseYear}
                  </span>
                )}
                {item.imdbRating && (
                  <span className="px-2 py-0.5 rounded-full bg-warning/25 text-warning type-micro font-mono flex items-center gap-1">
                    <Star className="h-3 w-3 fill-current" />
                    {item.imdbRating}
                  </span>
                )}
              </div>

              <h2 className={cn('type-title-m line-clamp-2', item.posterUrl ? 'text-white' : 'text-foreground')}>
                {item.title}
              </h2>
              {item.runtime && (
                <p
                  className={cn(
                    'type-micro flex items-center gap-1 mt-1',
                    item.posterUrl ? 'text-white/75' : 'text-muted-foreground'
                  )}
                >
                  <Clock className="h-3 w-3" /> {item.runtime}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Season & Episode Progress (Series / Anime) */}
        {!isMovie && onUpdateProgress && (
          <Card tonal="surface-2" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="type-label font-semibold text-foreground">
                Season &amp; Episode Progress
              </span>
              <span className="type-micro font-mono tabular-nums text-muted-foreground">
                S{item.currentSeason || 1} · Ep {item.currentEpisode || 0}
                {item.totalEpisodes ? ` / ${item.totalEpisodes}` : ''}
              </span>
            </div>
            {item.totalEpisodes && item.totalEpisodes > 0 && (
              <div className="h-1.5 w-full rounded-full bg-surface-3 overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{
                    width: `${Math.min(100, Math.round(((item.currentEpisode || 0) / item.totalEpisodes) * 100))}%`,
                  }}
                />
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    haptics.light();
                    onUpdateProgress(item, {
                      currentSeason: Math.max(1, (item.currentSeason || 1) - 1),
                    });
                  }}
                  className="h-9 px-2.5 rounded-tile bg-surface-1 border border-border type-micro font-semibold"
                >
                  -S
                </button>
                <span className="type-label font-mono px-1">S{item.currentSeason || 1}</span>
                <button
                  type="button"
                  onClick={() => {
                    haptics.light();
                    onUpdateProgress(item, {
                      currentSeason: (item.currentSeason || 1) + 1,
                      currentEpisode: 1,
                    });
                  }}
                  className="h-9 px-2.5 rounded-tile bg-surface-1 border border-border type-micro font-semibold"
                >
                  +S
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Previous episode"
                  onClick={() => {
                    haptics.light();
                    onUpdateProgress(item, {
                      currentEpisode: Math.max(0, (item.currentEpisode || 0) - 1),
                    });
                  }}
                  className="h-9 w-9 rounded-tile bg-surface-1 border border-border flex items-center justify-center"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    haptics.selection();
                    onUpdateProgress(item, {
                      currentEpisode: (item.currentEpisode || 0) + 1,
                    });
                  }}
                  className="h-9 px-3 rounded-tile bg-primary-container text-primary-on-container type-micro font-semibold flex items-center gap-1"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>+1 Ep</span>
                </button>
              </div>
            </div>
          </Card>
        )}

        {/* Status & Meta Chips */}
        <div className="flex flex-wrap gap-2">
          <Chip
            label={
              item.status === 'to_watch'
                ? 'Planned'
                : item.status === 'watching'
                ? 'Watching'
                : 'Completed'
            }
            tintColor={
              item.status === 'watched'
                ? '#36A66B'
                : item.status === 'watching'
                ? '#5659E8'
                : '#777783'
            }
            selected
          />
          {platformInfo && <Chip label={platformInfo.label} />}
          {contactName && contactName !== 'Self' && (
            <Chip label={`From ${contactName}`} />
          )}
          {item.rating && item.status === 'watched' && (
            <Chip
              label={`${item.rating}/5 ★`}
              tintColor="#E3A440"
              selected
            />
          )}
        </div>

        {item.plot && (
          <Card className="space-y-1.5">
            <p className="type-micro text-muted-foreground">Synopsis</p>
            <p className="type-body text-foreground">{item.plot}</p>
          </Card>
        )}

        {(item.director || item.actors) && (
          <Card className="space-y-2.5">
            {item.director && (
              <div>
                <p className="type-micro text-muted-foreground">Director</p>
                <p className="type-label font-medium text-foreground mt-0.5">{item.director}</p>
              </div>
            )}
            {item.actors && (
              <div>
                <p className="type-micro text-muted-foreground">Cast</p>
                <p className="type-label text-foreground mt-0.5">{item.actors}</p>
              </div>
            )}
          </Card>
        )}

        {item.genres?.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {item.genres.map((g) => (
              <Chip key={g} label={g} />
            ))}
          </div>
        )}

        {item.notes && (
          <Card className="space-y-1.5">
            <p className="type-micro text-muted-foreground">Your notes</p>
            <p className="type-body text-foreground">{item.notes}</p>
          </Card>
        )}
      </div>
    </FullScreenSheet>
  );
}
