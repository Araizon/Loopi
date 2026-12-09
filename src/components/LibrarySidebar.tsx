import { useState } from 'react';
import {
  Plus,
  Play,
  Trash2,
  ListMusic,
  Bookmark,
  Repeat1,
  ChevronLeft,
  ArrowUp,
  ArrowDown,
  Search,
  Pencil,
  Check,
  X,
} from 'lucide-react';
import { LoopMode, Playlist, PlaylistLoopOption, PooledVideoStatus, VideoItem } from '../types';
import { formatTime } from '../utils/youtube';
import { VideoThumbnail } from './VideoThumbnail';

interface LibrarySidebarProps {
  activeTab: 'playlists' | 'saved';
  onTabChange: (tab: 'playlists' | 'saved') => void;
  savedVideos: VideoItem[];
  playlists: Playlist[];
  activeVideoId: string | null;
  activePlaylistId: string | null;
  activePlaylistIndex: number;
  currentLoopMode: LoopMode;
  selectedPlaylistId: string | null;
  showCreatePlaylistForm: boolean;
  onToggleCreatePlaylistForm: (open: boolean) => void;
  onSelectPlaylistId: (id: string | null) => void;
  onCreatePlaylist: (name: string) => void;
  onRenamePlaylist: (id: string, name: string) => void;
  onDeletePlaylist: (id: string) => void;
  onPlaySavedVideo: (video: VideoItem) => void;
  onRemoveSavedVideo: (id: string) => void;
  onAddSavedVideoToPlaylist: (video: VideoItem, playlistId: string) => void;
  onPlayPlaylistTrack: (playlistId: string, index: number) => void;
  onRemoveFromPlaylist: (playlistId: string, index: number) => void;
  onMovePlaylistTrack: (playlistId: string, fromIndex: number, toIndex: number) => void;
  onSetPlaylistLoopOption: (playlistId: string, option: PlaylistLoopOption) => void;
  onAddCurrentVideoToPlaylist: (playlistId: string) => void;
  canAddCurrentVideo: boolean;
  poolStatusById?: Record<string, PooledVideoStatus>;
}

export function LibrarySidebar({
  activeTab,
  onTabChange,
  savedVideos,
  playlists,
  activeVideoId,
  activePlaylistId,
  activePlaylistIndex,
  currentLoopMode,
  selectedPlaylistId,
  showCreatePlaylistForm,
  onToggleCreatePlaylistForm,
  onSelectPlaylistId,
  onCreatePlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
  onPlaySavedVideo,
  onRemoveSavedVideo,
  onAddSavedVideoToPlaylist,
  onPlayPlaylistTrack,
  onRemoveFromPlaylist,
  onMovePlaylistTrack,
  onSetPlaylistLoopOption,
  onAddCurrentVideoToPlaylist,
  canAddCurrentVideo,
  poolStatusById = {},
}: LibrarySidebarProps) {
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingPlaylistId, setEditingPlaylistId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [assignMenuVideoId, setAssignMenuVideoId] = useState<string | null>(null);

  const selectedPlaylist = playlists.find((p) => p.id === selectedPlaylistId) ?? null;

  const filteredSavedVideos = savedVideos.filter((v) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return v.title.toLowerCase().includes(q) || v.author.toLowerCase().includes(q);
  });

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPlaylistName.trim();
    if (!trimmed) return;
    onCreatePlaylist(trimmed);
    setNewPlaylistName('');
    onToggleCreatePlaylistForm(false);
  };

  const handleRenameSubmit = (playlistId: string) => {
    const trimmed = editingName.trim();
    if (trimmed) {
      onRenamePlaylist(playlistId, trimmed);
    }
    setEditingPlaylistId(null);
  };

  const getEffectivePlaylistOption = (playlist: Playlist): PlaylistLoopOption => {
    if (activePlaylistId === playlist.id) {
      if (currentLoopMode === 'playlist') return 'playlist';
      if (currentLoopMode === 'video') return 'video';
      return 'none';
    }
    return playlist.loopMode;
  };

  return (
    <aside className="rounded-2xl border border-white/[0.08] studio-surface flex flex-col overflow-hidden h-full min-h-[560px] max-h-[840px]">
      {/* Segmented Studio Switcher */}
      <div className="p-3 border-b border-white/[0.07]">
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#08090C] border border-white/[0.05]">
          <button
            type="button"
            onClick={() => onTabChange('playlists')}
            className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'playlists'
                ? 'btn-liquid btn-liquid-glass text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <ListMusic className="w-3.5 h-3.5" />
            <span>Playlists ({playlists.length})</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('saved')}
            className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'saved'
                ? 'btn-liquid btn-liquid-glass text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Saved Videos ({savedVideos.length})</span>
          </button>
        </div>
      </div>

      {/* Playlists Panel */}
      {activeTab === 'playlists' && (
        <div className="flex-1 flex flex-col min-h-0">
          {selectedPlaylist ? (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="px-4 py-4 border-b border-white/[0.07] space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectPlaylistId(null)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>All Playlists</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    {canAddCurrentVideo && (
                      <button
                        type="button"
                        onClick={() => onAddCurrentVideoToPlaylist(selectedPlaylist.id)}
                        className="btn-liquid btn-liquid-glass inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-100 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Current</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPlaylistId(selectedPlaylist.id);
                        setEditingName(selectedPlaylist.name);
                      }}
                      title="Rename playlist"
                      className="btn-liquid btn-liquid-glass p-1.5 rounded-lg text-zinc-300 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePlaylist(selectedPlaylist.id)}
                      title="Delete playlist"
                      className="btn-liquid btn-liquid-glass p-1.5 rounded-lg text-zinc-300 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {editingPlaylistId === selectedPlaylist.id ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleRenameSubmit(selectedPlaylist.id);
                        if (e.key === 'Escape') setEditingPlaylistId(null);
                      }}
                      autoFocus
                      className="flex-1 px-3 py-1.5 rounded-lg bg-[#08090C] border border-white/[0.15] text-sm text-white focus:outline-none focus:border-[#FF4D3D]"
                    />
                    <button
                      type="button"
                      onClick={() => handleRenameSubmit(selectedPlaylist.id)}
                      className="btn-liquid btn-liquid-primary p-2 rounded-lg text-white cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingPlaylistId(null)}
                      className="btn-liquid btn-liquid-glass p-2 rounded-lg text-zinc-300 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div>
                    <h3 className="font-display text-lg font-semibold tracking-tight text-white truncate">
                      {selectedPlaylist.name}
                    </h3>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      <span className="font-mono-tabular">{selectedPlaylist.videos.length}</span>{' '}
                      {selectedPlaylist.videos.length === 1 ? 'video' : 'videos'}
                      {(() => {
                        const uniqueIds = Array.from(
                          new Set(selectedPlaylist.videos.map((v) => v.id))
                        );
                        const loadedCount = uniqueIds.filter((id) => {
                          const st = poolStatusById[id];
                          return st && (st.completedInSession || st.loadedFraction >= 0.02);
                        }).length;
                        if (loadedCount === 0) return null;
                        return (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="text-emerald-400 font-mono-tabular">
                              {loadedCount}/{uniqueIds.length} loaded in session
                            </span>
                          </>
                        );
                      })()}
                    </p>
                  </div>
                )}

                {/* Tactile 2-Option Playlist Repeat Switch */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>Playlist Repeat Mode</span>
                    {getEffectivePlaylistOption(selectedPlaylist) === 'none' && (
                      <span className="text-zinc-500">Off</span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#08090C] border border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => {
                        const cur = getEffectivePlaylistOption(selectedPlaylist);
                        onSetPlaylistLoopOption(
                          selectedPlaylist.id,
                          cur === 'playlist' ? 'none' : 'playlist'
                        );
                      }}
                      className={`btn-liquid flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                        getEffectivePlaylistOption(selectedPlaylist) === 'playlist'
                          ? 'btn-liquid-primary'
                          : 'btn-liquid-glass text-zinc-300'
                      }`}
                    >
                      <ListMusic className="w-3.5 h-3.5" />
                      <span>Playlist Loop</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const cur = getEffectivePlaylistOption(selectedPlaylist);
                        onSetPlaylistLoopOption(
                          selectedPlaylist.id,
                          cur === 'video' ? 'none' : 'video'
                        );
                      }}
                      className={`btn-liquid flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                        getEffectivePlaylistOption(selectedPlaylist) === 'video'
                          ? 'btn-liquid-primary'
                          : 'btn-liquid-glass text-zinc-300'
                      }`}
                    >
                      <Repeat1 className="w-3.5 h-3.5" />
                      <span>Loop This Video</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Playlist Queue Rows */}
              <div className="flex-1 overflow-y-auto divide-y divide-white/[0.05]">
                {selectedPlaylist.videos.length === 0 ? (
                  <div className="px-6 py-12 text-center">
                    <p className="text-sm font-medium text-zinc-200 mb-1">
                      This playlist is empty
                    </p>
                    <p className="text-xs text-zinc-500 mb-4 leading-relaxed">
                      Load any YouTube link and click Add Current, or add tracks from Saved Videos.
                    </p>
                    {canAddCurrentVideo && (
                      <button
                        type="button"
                        onClick={() => onAddCurrentVideoToPlaylist(selectedPlaylist.id)}
                        className="btn-liquid btn-liquid-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Playing Video</span>
                      </button>
                    )}
                  </div>
                ) : (
                  selectedPlaylist.videos.map((video, idx) => {
                    const isPlayingHere =
                      activePlaylistId === selectedPlaylist.id && activePlaylistIndex === idx;

                    return (
                      <div
                        key={`${video.id}-${idx}`}
                        className={`group flex items-center gap-2.5 px-3.5 py-3 transition-colors ${
                          isPlayingHere ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <span
                          className={`w-5 text-[11px] font-mono-tabular text-center shrink-0 ${
                            isPlayingHere ? 'text-[#FF4D3D] font-semibold' : 'text-zinc-500'
                          }`}
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>

                        <button
                          type="button"
                          onClick={() => onPlayPlaylistTrack(selectedPlaylist.id, idx)}
                          className="relative w-20 h-12 rounded-lg overflow-hidden shrink-0 ring-1 ring-white/10 cursor-pointer"
                        >
                          <VideoThumbnail
                            src={video.thumbnailUrl}
                            alt={video.title}
                            className="w-full h-full"
                          />
                          {isPlayingHere && (
                            <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
                              <Play className="w-4 h-4 text-[#FF4D3D] fill-current" />
                            </div>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onPlayPlaylistTrack(selectedPlaylist.id, idx)}
                          className="flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <p
                            className={`text-xs font-medium line-clamp-2 leading-snug ${
                              isPlayingHere ? 'text-[#FF6B5D]' : 'text-zinc-100'
                            }`}
                          >
                            {video.title}
                          </p>
                          <p className="text-[11px] text-zinc-400 truncate mt-0.5 flex items-center gap-1.5">
                            <span className="truncate">
                              {video.author}
                              {video.duration ? ` · ${formatTime(video.duration)}` : ''}
                            </span>
                            {(() => {
                              const st = poolStatusById[video.id];
                              if (!st) return null;
                              if (st.completedInSession || st.loadedFraction >= 0.96) {
                                return (
                                  <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400 shrink-0 font-medium">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                    Loaded
                                  </span>
                                );
                              }
                              if (st.loadedFraction >= 0.02) {
                                return (
                                  <span className="text-[10px] text-emerald-400/80 font-mono-tabular shrink-0">
                                    {Math.round(st.loadedFraction * 100)}%
                                  </span>
                                );
                              }
                              if (st.isReady) {
                                return (
                                  <span className="text-[10px] text-zinc-500 shrink-0">Ready</span>
                                );
                              }
                              return null;
                            })()}
                          </p>
                        </button>

                        <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onMovePlaylistTrack(selectedPlaylist.id, idx, idx - 1)}
                            title="Move up"
                            className="p-1 rounded-md text-zinc-400 hover:text-white disabled:opacity-25 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === selectedPlaylist.videos.length - 1}
                            onClick={() => onMovePlaylistTrack(selectedPlaylist.id, idx, idx + 1)}
                            title="Move down"
                            className="p-1 rounded-md text-zinc-400 hover:text-white disabled:opacity-25 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveFromPlaylist(selectedPlaylist.id, idx)}
                            title="Remove from playlist"
                            className="p-1 rounded-md text-zinc-400 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            /* All Playlists Index View */
            <div className="flex-1 flex flex-col min-h-0">
              <div className="px-4 py-3 border-b border-white/[0.07] flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-zinc-400">Your Local Playlists</span>
                <button
                  type="button"
                  onClick={() => onToggleCreatePlaylistForm(!showCreatePlaylistForm)}
                  className="btn-liquid btn-liquid-glass inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Playlist</span>
                </button>
              </div>

              {showCreatePlaylistForm && (
                <form
                  onSubmit={handleCreateSubmit}
                  className="p-3 border-b border-white/[0.07] bg-[#08090C]/70 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={newPlaylistName}
                    onChange={(e) => setNewPlaylistName(e.target.value)}
                    placeholder="Playlist name (e.g. Focus Beats)"
                    autoFocus
                    className="flex-1 px-3 py-2 rounded-lg bg-[#0B0D12] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#FF4D3D]"
                  />
                  <button
                    type="submit"
                    className="btn-liquid btn-liquid-primary px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Create
                  </button>
                </form>
              )}

              <div className="flex-1 overflow-y-auto divide-y divide-white/[0.05]">
                {playlists.length === 0 ? (
                  <div className="px-6 py-12 text-center">
                    <p className="text-sm font-medium text-zinc-200 mb-1">No playlists yet</p>
                    <p className="text-xs text-zinc-500 mb-4 leading-relaxed">
                      Create a playlist to save multiple YouTube videos and switch between Playlist Loop or Loop This Video.
                    </p>
                    <button
                      type="button"
                      onClick={() => onToggleCreatePlaylistForm(true)}
                      className="btn-liquid btn-liquid-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Create First Playlist</span>
                    </button>
                  </div>
                ) : (
                  playlists.map((playlist) => {
                    const isCurrent = activePlaylistId === playlist.id;
                    const firstThumb = playlist.videos[0]?.thumbnailUrl ?? '';
                    const loopLabel =
                      playlist.loopMode === 'playlist'
                        ? 'Playlist Loop'
                        : playlist.loopMode === 'video'
                        ? 'Loop This Video'
                        : 'Loop Off';

                    return (
                      <div
                        key={playlist.id}
                        className={`flex items-center gap-3 px-4 py-3.5 transition-colors ${
                          isCurrent ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectPlaylistId(playlist.id)}
                          className="w-16 h-11 rounded-lg overflow-hidden shrink-0 ring-1 ring-white/10 cursor-pointer"
                        >
                          <VideoThumbnail
                            src={firstThumb}
                            alt={playlist.name}
                            className="w-full h-full"
                          />
                        </button>

                        <button
                          type="button"
                          onClick={() => onSelectPlaylistId(playlist.id)}
                          className="flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <p
                            className={`text-sm font-medium truncate ${
                              isCurrent ? 'text-[#FF6B5D]' : 'text-zinc-100'
                            }`}
                          >
                            {playlist.name}
                          </p>
                          <p className="text-xs text-zinc-400 truncate mt-0.5">
                            <span className="font-mono-tabular">{playlist.videos.length}</span>{' '}
                            {playlist.videos.length === 1 ? 'video' : 'videos'}
                            <span aria-hidden="true"> · </span>
                            <span>{loopLabel}</span>
                          </p>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {playlist.videos.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectPlaylistId(playlist.id);
                                onPlayPlaylistTrack(playlist.id, 0);
                              }}
                              title="Play playlist"
                              className="btn-liquid btn-liquid-glass p-2 rounded-lg text-zinc-200 cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeletePlaylist(playlist.id)}
                            title="Delete playlist"
                            className="btn-liquid btn-liquid-glass p-2 rounded-lg text-zinc-400 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Saved Videos Panel */}
      {activeTab === 'saved' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="p-3 border-b border-white/[0.07]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter saved videos..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#08090C] border border-white/[0.08] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#FF4D3D]"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.05]">
            {filteredSavedVideos.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-medium text-zinc-200 mb-1">
                  {savedVideos.length === 0 ? 'No saved videos yet' : 'No matching videos'}
                </p>
                <p className="text-xs text-zinc-500 leading-relaxed">
                  {savedVideos.length === 0
                    ? 'Load any YouTube link and click Save Video to keep it ready in your browser storage.'
                    : 'Try a different keyword to search your saved library.'}
                </p>
              </div>
            ) : (
              filteredSavedVideos.map((video) => {
                const isPlayingStandalone = !activePlaylistId && activeVideoId === video.id;
                const isMenuOpen = assignMenuVideoId === video.id;

                return (
                  <div
                    key={video.id}
                    className={`px-4 py-3.5 transition-colors ${
                      isPlayingStandalone ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onPlaySavedVideo(video)}
                        className="relative w-20 h-12 rounded-lg overflow-hidden shrink-0 ring-1 ring-white/10 cursor-pointer"
                      >
                        <VideoThumbnail
                          src={video.thumbnailUrl}
                          alt={video.title}
                          className="w-full h-full"
                        />
                        {isPlayingStandalone && (
                          <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
                            <Play className="w-4 h-4 text-[#FF4D3D] fill-current" />
                          </div>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onPlaySavedVideo(video)}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <p
                          className={`text-xs font-medium line-clamp-2 leading-snug ${
                            isPlayingStandalone ? 'text-[#FF6B5D]' : 'text-zinc-100'
                          }`}
                        >
                          {video.title}
                        </p>
                        <p className="text-[11px] text-zinc-400 truncate mt-0.5 flex items-center gap-1.5">
                          <span className="truncate">
                            {video.author}
                            {video.loopCount > 0
                              ? ` · ${video.loopCount} ${video.loopCount === 1 ? 'loop' : 'loops'}`
                              : ''}
                          </span>
                          {(() => {
                            const st = poolStatusById[video.id];
                            if (!st) return null;
                            if (st.completedInSession || st.loadedFraction >= 0.96) {
                              return (
                                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400 shrink-0 font-medium">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                  Loaded
                                </span>
                              );
                            }
                            if (st.loadedFraction >= 0.02) {
                              return (
                                <span className="text-[10px] text-emerald-400/80 font-mono-tabular shrink-0">
                                  {Math.round(st.loadedFraction * 100)}%
                                </span>
                              );
                            }
                            return null;
                          })()}
                        </p>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {playlists.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setAssignMenuVideoId(isMenuOpen ? null : video.id)}
                            title="Add to playlist"
                            className="btn-liquid btn-liquid-glass p-1.5 rounded-lg text-zinc-300 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRemoveSavedVideo(video.id)}
                          title="Remove saved video"
                          className="btn-liquid btn-liquid-glass p-1.5 rounded-lg text-zinc-400 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {isMenuOpen && playlists.length > 0 && (
                      <div className="mt-2.5 pt-2.5 border-t border-white/[0.06] flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-zinc-400 mr-1">Add to:</span>
                        {playlists.map((pl) => (
                          <button
                            key={pl.id}
                            type="button"
                            onClick={() => {
                              onAddSavedVideoToPlaylist(video, pl.id);
                              setAssignMenuVideoId(null);
                            }}
                            className="btn-liquid btn-liquid-glass px-2.5 py-1 rounded-md text-[11px] text-zinc-200 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {pl.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
