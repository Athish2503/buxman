export type MediaPlatform =
  | 'netflix'
  | 'prime'
  | 'disney'
  | 'hbo'
  | 'hotstar'
  | 'appletv'
  | 'peacock'
  | 'theatre'
  | 'youtube'
  | 'other';

export interface CustomMediaList {
  id: string;
  name: string;
  description?: string;
  color?: string; // 'purple' | 'cyan' | 'amber' | 'emerald' | 'rose' | 'indigo'
  emoji?: string; // e.g. "🍿", "🚀", "🔥", "⭐", "🎬"
  itemIds: string[]; // List of MediaRecommendation IDs in this list
  createdAt: string;
  updatedAt: string;
}

export interface MediaRecommendation {
  id: string;
  title: string;
  type: 'movie' | 'series';
  genres: string[];
  recommendedBy?: string; // Contact ID
  status: 'to_watch' | 'watching' | 'watched';
  rating?: number; // 1 to 5 stars (optional)
  notes?: string;
  // Series / Season & Episode tracking
  currentSeason?: number;
  currentEpisode?: number;
  totalEpisodes?: number;
  // New fields
  platform?: MediaPlatform;
  pinned?: boolean;
  listIds?: string[]; // IDs of CustomMediaLists this item belongs to
  // OMDb rich details
  posterUrl?: string;   // Image poster URL from OMDb or user input
  releaseYear?: string; // Release year e.g. "2023" or "2010"
  imdbId?: string;
  imdbRating?: string;  // e.g. "8.6/10"
  plot?: string;        // Synopsis from OMDb
  director?: string;    // e.g. "Christopher Nolan"
  actors?: string;      // e.g. "Leonardo DiCaprio, Joseph Gordon-Levitt"
  runtime?: string;     // e.g. "148 min"
  rated?: string;       // e.g. "PG-13"
  awards?: string;      // e.g. "Won 4 Oscars"
  createdAt: string;
  updatedAt: string;
}
