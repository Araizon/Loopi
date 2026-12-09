import { PlayerSession, Playlist, VideoItem } from '../types';

const SAVED_VIDEOS_KEY = 'loopi_saved_videos_v1';
const PLAYLISTS_KEY = 'loopi_playlists_v1';
const SESSION_KEY = 'loopi_session_v1';

const DEFAULT_SESSION: PlayerSession = {
  activeVideo: null,
  activePlaylistId: null,
  activePlaylistIndex: 0,
  loopMode: 'video',
  volume: 100,
  playbackRate: 1,
};

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadSavedVideos(): VideoItem[] {
  const items = safeParse<VideoItem[]>(localStorage.getItem(SAVED_VIDEOS_KEY), []);
  return Array.isArray(items) ? items : [];
}

export function persistSavedVideos(videos: VideoItem[]): void {
  try {
    localStorage.setItem(SAVED_VIDEOS_KEY, JSON.stringify(videos));
  } catch {
    // Ignore storage quota errors safely
  }
}

export function loadPlaylists(): Playlist[] {
  const items = safeParse<Playlist[]>(localStorage.getItem(PLAYLISTS_KEY), []);
  return Array.isArray(items) ? items : [];
}

export function persistPlaylists(playlists: Playlist[]): void {
  try {
    localStorage.setItem(PLAYLISTS_KEY, JSON.stringify(playlists));
  } catch {
    // Ignore storage quota errors safely
  }
}

export function loadSession(): PlayerSession {
  const parsed = safeParse<Partial<PlayerSession>>(localStorage.getItem(SESSION_KEY), {});
  return {
    ...DEFAULT_SESSION,
    ...parsed,
  };
}

export function persistSession(session: PlayerSession): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors safely
  }
}
