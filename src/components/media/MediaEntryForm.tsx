import { useState, useEffect, useRef, useCallback } from 'react';
import { Film, Tv, Check, Search, FolderHeart, Plus } from 'lucide-react';
import { BuxLoading } from '@/components/brand/BuxLoading';
import { Textarea } from '@/components/ui/textarea';
import { mediaService } from '@/lib/media-service';
import { MediaRecommendation, MediaPlatform, CustomMediaList } from '@/types/media';
import { FriendSearchSelector } from '@/components/split/FriendSearchSelector';
import { haptics } from '@/lib/haptics';
import { toast } from '@/lib/toast';
import { omdbService, MediaSearchSuggestion } from '@/lib/omdb-service';
import { PLATFORM_LIST } from './platformConfig';
import {
  FullScreenSheet,
  SegmentedControl,
  ChipRow,
  Chip,
  RatingInput,
  FormField,
  MobileInput,
  Card,
} from '@/components/ui/m';

const PRESET_GENRES = [
  'Action', 'Comedy', 'Drama', 'Sci-Fi', 'Fantasy',
  'Horror', 'Thriller', 'Romance', 'Mystery', 'Animation', 'Documentary', 'Anime',
];

export interface MediaEntryFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (item: Omit<MediaRecommendation, 'id' | 'createdAt' | 'updatedAt'>) => void;
  initialData?: MediaRecommendation;
  isEdit?: boolean;
}

export function MediaEntryForm({
  open,
  onOpenChange,
  onSubmit,
  initialData,
  isEdit = false,
}: MediaEntryFormProps) {
  const [title, setTitle] = useState(initialData?.title || '');
  const [type, setType] = useState<'movie' | 'series'>(initialData?.type || 'movie');
  const [selectedFriendId, setSelectedFriendId] = useState(initialData?.recommendedBy || '');
  const [genres, setGenres] = useState<string[]>(initialData?.genres || []);
  const [status, setStatus] = useState<'to_watch' | 'watching' | 'watched'>(
    initialData?.status || 'to_watch'
  );
  const [rating, setRating] = useState<number>(initialData?.rating || 5);
  const [notes, setNotes] = useState(initialData?.notes || '');
  const [platform, setPlatform] = useState<MediaPlatform | ''>(initialData?.platform || '');
  const [posterUrl, setPosterUrl] = useState(initialData?.posterUrl || '');
  const [releaseYear, setReleaseYear] = useState(initialData?.releaseYear || '');
  const [imdbId, setImdbId] = useState(initialData?.imdbId || '');
  const [imdbRating, setImdbRating] = useState(initialData?.imdbRating || '');
  const [plot, setPlot] = useState(initialData?.plot || '');
  const [director, setDirector] = useState(initialData?.director || '');
  const [actors, setActors] = useState(initialData?.actors || '');
  const [runtime, setRuntime] = useState(initialData?.runtime || '');
  const [rated, setRated] = useState(initialData?.rated || '');
  const [awards, setAwards] = useState(initialData?.awards || '');

  const [suggestions, setSuggestions] = useState<MediaSearchSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const searchDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const omdbConfigured = omdbService.isConfigured();

  const [customLists, setCustomLists] = useState<CustomMediaList[]>(() =>
    mediaService.getCustomLists()
  );
  const [selectedListIds, setSelectedListIds] = useState<string[]>(
    initialData?.listIds || []
  );
  const [newListName, setNewListName] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (open && initialData) {
      setTitle(initialData.title || '');
      setType(initialData.type || 'movie');
      setSelectedFriendId(initialData.recommendedBy || '');
      setGenres(initialData.genres || []);
      setStatus(initialData.status || 'to_watch');
      setRating(initialData.rating || 5);
      setNotes(initialData.notes || '');
      setPlatform(initialData.platform || '');
      setPosterUrl(initialData.posterUrl || '');
      setReleaseYear(initialData.releaseYear || '');
      setImdbId(initialData.imdbId || '');
      setImdbRating(initialData.imdbRating || '');
      setPlot(initialData.plot || '');
      setDirector(initialData.director || '');
      setActors(initialData.actors || '');
      setRuntime(initialData.runtime || '');
      setRated(initialData.rated || '');
      setAwards(initialData.awards || '');
      setSelectedListIds(initialData.listIds || []);
    } else if (open && !initialData) {
      setTitle('');
      setType('movie');
      setSelectedFriendId('');
      setSuggestions([]);
      setGenres([]);
      setStatus('to_watch');
      setRating(5);
      setNotes('');
      setPlatform('');
      setPosterUrl('');
      setReleaseYear('');
      setImdbId('');
      setImdbRating('');
      setPlot('');
      setDirector('');
      setActors('');
      setRuntime('');
      setRated('');
      setAwards('');
      setSelectedListIds([]);
      setNewListName('');
    }
  }, [open, initialData]);

  useEffect(() => {
    const syncLists = () => setCustomLists(mediaService.getCustomLists());
    window.addEventListener('media-lists-updated', syncLists);
    return () => window.removeEventListener('media-lists-updated', syncLists);
  }, []);

  const triggerSearch = useCallback(
    (query: string) => {
      if (searchDebounce.current) clearTimeout(searchDebounce.current);
      if (!omdbConfigured || !query.trim() || query.trim().length < 2) {
        setSuggestions([]);
        return;
      }
      searchDebounce.current = setTimeout(async () => {
        setIsSearching(true);
        try {
          const results = await omdbService.search(query, undefined);
          setSuggestions(results);
        } finally {
          setIsSearching(false);
        }
      }, 420);
    },
    [omdbConfigured]
  );

  const handlePickSuggestion = async (s: MediaSearchSuggestion) => {
    haptics.medium();
    setTitle(s.title);
    setType(s.type);
    setPosterUrl(s.posterUrl || '');
    setReleaseYear(s.year || '');
    setImdbId(s.imdbId);
    setSuggestions([]);

    const detail = await omdbService.getDetail(s.imdbId);
    if (detail) {
      if (detail.genres?.length) setGenres(detail.genres);
      if (detail.posterUrl) setPosterUrl(detail.posterUrl);
      if (detail.year) setReleaseYear(detail.year);
      if (detail.imdbRating) setImdbRating(detail.imdbRating);
      if (detail.plot) setPlot(detail.plot);
      if (detail.director) setDirector(detail.director);
      if (detail.actors) setActors(detail.actors);
      if (detail.runtime) setRuntime(detail.runtime);
      if (detail.rated) setRated(detail.rated);
      if (detail.awards) setAwards(detail.awards);
      if (detail.platform) setPlatform(detail.platform);
    }
  };

  const handleCreateListInline = () => {
    const trimmed = newListName.trim();
    if (!trimmed) return;
    const created = mediaService.createCustomList({ name: trimmed });
    setCustomLists(mediaService.getCustomLists());
    setSelectedListIds((prev) => [...prev, created.id]);
    setNewListName('');
    haptics.success();
  };

  const handleSave = () => {
    if (!title.trim()) {
      toast.error('Title is required');
      return;
    }
    if (isProcessing) return;
    setIsProcessing(true);

    onSubmit({
      title: title.trim(),
      type,
      recommendedBy: selectedFriendId || undefined,
      genres,
      status,
      rating: status === 'watched' ? rating : undefined,
      notes: notes.trim() || undefined,
      platform: platform || undefined,
      posterUrl: posterUrl || undefined,
      releaseYear: releaseYear || undefined,
      imdbId: imdbId || undefined,
      imdbRating: imdbRating || undefined,
      plot: plot || undefined,
      director: director || undefined,
      actors: actors || undefined,
      runtime: runtime || undefined,
      rated: rated || undefined,
      awards: awards || undefined,
      listIds: selectedListIds,
      pinned: initialData?.pinned,
    });

    haptics.success();
    toast.success(isEdit ? 'Updated watchlist' : 'Added to watchlist');
    setIsProcessing(false);
    onOpenChange(false);
  };

  return (
    <FullScreenSheet
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? 'Edit title' : 'Add to Watchlist'}
      footer={
        <button
          type="button"
          disabled={isProcessing}
          onClick={handleSave}
          className="w-full min-h-[52px] rounded-tile bg-primary text-primary-foreground type-title-s font-semibold flex items-center justify-center gap-2 shadow-glow active:scale-[0.98] transition-transform"
        >
          <Check className="h-5 w-5" />
          <span>{isEdit ? 'Save changes' : 'Add to Watchlist'}</span>
        </button>
      }
    >
      <div className="space-y-5 pt-1">
        {/* Search-first Title Input */}
        <FormField
          label={omdbConfigured ? 'Search or enter title' : 'Title'}
          htmlFor="media-title"
          required
        >
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <MobileInput
              id="media-title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                triggerSearch(e.target.value);
              }}
              placeholder="Search movies, series, anime…"
              className="pl-10 pr-4"
            />
          </div>
          {isSearching && (
            <BuxLoading variant="inline" status="Searching movies & shows…" className="mt-2" />
          )}
        </FormField>

        {/* OMDb Poster Suggestions */}
        {suggestions.length > 0 && (
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar -mx-5 px-5 py-1">
            {suggestions.map((s) => (
              <button
                key={s.imdbId}
                type="button"
                onClick={() => handlePickSuggestion(s)}
                className="w-28 shrink-0 rounded-tile bg-surface-2 overflow-hidden text-left active:scale-95 transition-transform"
              >
                {s.posterUrl ? (
                  <img
                    src={s.posterUrl}
                    alt={s.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-36 object-cover"
                  />
                ) : (
                  <div className="w-full h-36 bg-surface-3 flex items-center justify-center text-muted-foreground">
                    {s.type === 'movie' ? <Film className="h-6 w-6" /> : <Tv className="h-6 w-6" />}
                  </div>
                )}
                <div className="p-2">
                  <p className="type-micro font-semibold text-foreground line-clamp-1">
                    {s.title}
                  </p>
                  <p className="type-micro text-subtle-foreground">{s.year}</p>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Selected Poster Preview */}
        {posterUrl && (
          <Card tonal="surface-2" className="flex items-center gap-3">
            <img
              src={posterUrl}
              alt={title}
              referrerPolicy="no-referrer"
              className="h-16 w-12 rounded-lg object-cover shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="type-title-s text-foreground truncate">{title}</p>
              <p className="type-micro text-muted-foreground">
                {[releaseYear, runtime, imdbRating ? `IMDb ${imdbRating}` : '']
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
          </Card>
        )}

        {/* Type */}
        <SegmentedControl<'movie' | 'series'>
          size="sm"
          value={type}
          onChange={setType}
          options={[
            { value: 'movie', label: 'Movie' },
            { value: 'series', label: 'TV / Series' },
          ]}
        />

        {/* Status Chips */}
        <div className="space-y-1.5">
          <span className="type-label text-muted-foreground px-1">Status</span>
          <ChipRow<'to_watch' | 'watching' | 'watched'>
            value={status}
            onChange={setStatus}
            options={[
              { value: 'to_watch', label: 'Planned' },
              { value: 'watching', label: 'Watching', tintColor: '#5659E8' },
              { value: 'watched', label: 'Completed', tintColor: '#36A66B' },
            ]}
          />
        </div>

        {status === 'watched' && (
          <RatingInput label="Your rating" value={rating} onChange={setRating} />
        )}

        {/* Platform Chips */}
        <div className="space-y-1.5">
          <span className="type-label text-muted-foreground px-1">Platform</span>
          <ChipRow
            value={platform || 'none'}
            onChange={(v) => setPlatform(v === 'none' ? '' : (v as MediaPlatform))}
            options={[
              { value: 'none', label: 'Any' },
              ...PLATFORM_LIST.map((p) => ({ value: p.key, label: p.label })),
            ]}
          />
        </div>

        {/* Genres */}
        <div className="space-y-1.5">
          <span className="type-label text-muted-foreground px-1">Genres</span>
          <ChipRow
            multiple
            value={genres}
            onChange={setGenres}
            options={PRESET_GENRES.map((g) => ({ value: g, label: g }))}
          />
        </div>

        {/* Custom Lists */}
        <div className="space-y-2">
          <span className="type-label text-muted-foreground px-1 flex items-center gap-1.5">
            <FolderHeart className="h-3.5 w-3.5" /> Lists
          </span>
          <div className="flex flex-wrap gap-2">
            {customLists.map((l) => (
              <Chip
                key={l.id}
                label={l.name}
                selected={selectedListIds.includes(l.id)}
                onClick={() =>
                  setSelectedListIds((prev) =>
                    prev.includes(l.id) ? prev.filter((x) => x !== l.id) : [...prev, l.id]
                  )
                }
              />
            ))}
          </div>
          <div className="flex gap-2">
            <MobileInput
              placeholder="New list name…"
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
            />
            <button
              type="button"
              onClick={handleCreateListInline}
              aria-label="Create list"
              className="h-12 w-12 shrink-0 rounded-input bg-surface-2 flex items-center justify-center text-foreground"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Recommended By */}
        <div className="space-y-1.5">
          <span className="type-label text-muted-foreground px-1">Recommended by</span>
          <FriendSearchSelector
            value={selectedFriendId}
            onChange={setSelectedFriendId}
            allowSelf
          />
        </div>

        {/* Notes */}
        <FormField label="Notes" htmlFor="media-notes">
          <Textarea
            id="media-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Why you want to watch or review…"
            className="min-h-[80px] rounded-input bg-surface-2 border-transparent"
          />
        </FormField>
      </div>
    </FullScreenSheet>
  );
}
