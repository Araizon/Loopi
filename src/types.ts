export type LoopMode = 'none' | 'video' | 'playlist';

export type PlaylistLoopOption = 'playlist' | 'video' | 'none';

export interface VideoItem {
  id: string; // 11-char YouTube video ID
  title: string;
  author: string;
  thumbnailUrl: string;
  duration?: number;
  savedAt: number;
  loopCount: number;
  completedOnce: boolean;
}

export interface Playlist {
  id: string;
  name: string;
  videos: VideoItem[];
  loopMode: PlaylistLoopOption;
  createdAt: number;
  updatedAt: number;
}

export interface PlayerSession {
  activeVideo: VideoItem | null;
  activePlaylistId: string | null;
  activePlaylistIndex: number;
  loopMode: LoopMode;
  volume: number;
  playbackRate: number;
}

export interface ABSegment {
  start: number | null;
  end: number | null;
}

export type ActiveNavSection = 'player' | 'saved' | 'playlists';

export interface PooledVideoStatus {
  loadedFraction: number;
  isReady: boolean;
  completedInSession: boolean;
}

