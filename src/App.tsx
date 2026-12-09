import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  ClipboardPaste,
  Link2,
  ListPlus,
  Play,
  Plus,
  X,
} from 'lucide-react';
import { LoopiLogo } from './components/LoopiLogo';
import { YouTubePlayerStage } from './components/YouTubePlayerStage';
import { LibrarySidebar } from './components/LibrarySidebar';
import {
  ActiveNavSection,
  LoopMode,
  Playlist,
  PlaylistLoopOption,
  PooledVideoStatus,
  VideoItem,
} from './types';
import {
  extractYouTubeId,
  fetchYouTubeMeta,
  formatTime,
  getYouTubeThumbnail,
} from './utils/youtube';
import {
  loadPlaylists,
  loadSavedVideos,
  loadSession,
  persistPlaylists,
  persistSavedVideos,
  persistSession,
} from './utils/storage';
import { attachWaterRippleListener } from './utils/waterRipple';

export default function App() {
  const initialSession = useRef(loadSession());

  const [savedVideos, setSavedVideos] = useState<VideoItem[]>(() => loadSavedVideos());
  const [playlists, setPlaylists] = useState<Playlist[]>(() => loadPlaylists());

  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(
    initialSession.current.activeVideo
  );
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(
    initialSession.current.activePlaylistId
  );
  const [activePlaylistIndex, setActivePlaylistIndex] = useState<number>(
    initialSession.current.activePlaylistIndex
  );
  const [loopMode, setLoopMode] = useState<LoopMode>(initialSession.current.loopMode);
  const [volume, setVolume] = useState<number>(initialSession.current.volume);
  const [playbackRate, setPlaybackRate] = useState<number>(
    initialSession.current.playbackRate
  );

  const [urlInput, setUrlInput] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [isLoadingMeta, setIsLoadingMeta] = useState(false);

  const [navSection, setNavSection] = useState<ActiveNavSection>('player');
  const [sidebarTab, setSidebarTab] = useState<'playlists' | 'saved'>('playlists');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(
    initialSession.current.activePlaylistId
  );
  const [showCreatePlaylistForm, setShowCreatePlaylistForm] = useState(false);
  const [showPlaylistPicker, setShowPlaylistPicker] = useState(false);
  const [quickPlaylistName, setQuickPlaylistName] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [playNonce, setPlayNonce] = useState(0);
  const [poolStatusById, setPoolStatusById] = useState<Record<string, PooledVideoStatus>>({});

  const urlInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  useEffect(() => {
    const detach = attachWaterRippleListener();
    return () => {
      detach();
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    persistSavedVideos(savedVideos);
  }, [savedVideos]);

  useEffect(() => {
    persistPlaylists(playlists);
  }, [playlists]);

  useEffect(() => {
    persistSession({
      activeVideo,
      activePlaylistId,
      activePlaylistIndex,
      loopMode,
      volume,
      playbackRate,
    });
  }, [activeVideo, activePlaylistId, activePlaylistIndex, loopMode, volume, playbackRate]);

  const activePlaylist = playlists.find((p) => p.id === activePlaylistId) ?? null;

  const isCurrentVideoSaved = Boolean(
    activeVideo && savedVideos.some((v) => v.id === activeVideo.id)
  );

  const loadVideoFromInput = useCallback(
    async (rawUrl: string) => {
      const videoId = extractYouTubeId(rawUrl);
      if (!videoId) {
        setUrlError('Please paste a valid YouTube video link or 11-character video ID.');
        return;
      }

      setUrlError(null);
      setIsLoadingMeta(true);

      const existingSaved = savedVideos.find((v) => v.id === videoId);
      const optimisticVideo: VideoItem = existingSaved ?? {
        id: videoId,
        title: `Loading video (${videoId})...`,
        author: 'YouTube',
        thumbnailUrl: getYouTubeThumbnail(videoId),
        savedAt: Date.now(),
        loopCount: 0,
        completedOnce: false,
      };

      setActivePlaylistId(null);
      setActivePlaylistIndex(0);
      setActiveVideo(optimisticVideo);
      setPlayNonce((n) => n + 1);
      if (loopMode === 'playlist') {
        setLoopMode('video');
      }

      const meta = await fetchYouTubeMeta(videoId);
      setIsLoadingMeta(false);

      setActiveVideo((prev) =>
        prev && prev.id === videoId
          ? {
              ...prev,
              title: meta.title,
              author: meta.author,
              thumbnailUrl: meta.thumbnailUrl,
            }
          : prev
      );

      setSavedVideos((prev) =>
        prev.map((v) =>
          v.id === videoId
            ? { ...v, title: meta.title, author: meta.author, thumbnailUrl: meta.thumbnailUrl }
            : v
        )
      );

      setUrlInput('');
    },
    [loopMode, savedVideos]
  );

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void loadVideoFromInput(urlInput);
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text?.trim()) {
        setUrlInput(text.trim());
        setUrlError(null);
        const maybeId = extractYouTubeId(text.trim());
        if (maybeId) {
          void loadVideoFromInput(text.trim());
        }
      } else {
        showToast('Clipboard is empty');
      }
    } catch {
      urlInputRef.current?.focus();
      showToast('Paste your link directly in the input bar');
    }
  };

  const handleSyncVideoMeta = useCallback(
    (videoId: string, title: string, author: string, duration: number) => {
      setActiveVideo((prev) => {
        if (!prev || prev.id !== videoId) return prev;
        const nextTitle =
          title && !prev.title.startsWith('Loading video') ? prev.title : title || prev.title;
        const nextAuthor = author && prev.author === 'YouTube' ? author : prev.author;
        const nextDuration = duration > 0 ? duration : prev.duration;
        if (
          nextTitle === prev.title &&
          nextAuthor === prev.author &&
          nextDuration === prev.duration
        ) {
          return prev;
        }
        return { ...prev, title: nextTitle, author: nextAuthor, duration: nextDuration };
      });

      if (duration > 0) {
        setSavedVideos((prev) =>
          prev.map((v) =>
            v.id === videoId ? { ...v, duration: v.duration || duration } : v
          )
        );
        setPlaylists((prev) =>
          prev.map((pl) =>
            pl.videos.some((v) => v.id === videoId && !v.duration)
              ? {
                  ...pl,
                  videos: pl.videos.map((v) =>
                    v.id === videoId ? { ...v, duration: v.duration || duration } : v
                  ),
                }
              : pl
          )
        );
      }
    },
    []
  );

  const handleVideoCompletedPass = useCallback((videoId: string, duration: number) => {
    setActiveVideo((prev) =>
      prev && prev.id === videoId
        ? {
            ...prev,
            completedOnce: true,
            loopCount: prev.loopCount + 1,
            duration: duration > 0 ? duration : prev.duration,
          }
        : prev
    );

    setSavedVideos((prev) =>
      prev.map((v) =>
        v.id === videoId
          ? {
              ...v,
              completedOnce: true,
              loopCount: v.loopCount + 1,
              duration: duration > 0 ? duration : v.duration,
            }
          : v
      )
    );

    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.videos.some((v) => v.id === videoId)
          ? {
              ...pl,
              videos: pl.videos.map((v) =>
                v.id === videoId
                  ? {
                      ...v,
                      completedOnce: true,
                      loopCount: v.loopCount + 1,
                      duration: duration > 0 ? duration : v.duration,
                    }
                  : v
              ),
            }
          : pl
      )
    );
  }, []);

  const handleToggleSaveCurrent = () => {
    if (!activeVideo) return;
    if (isCurrentVideoSaved) {
      setSavedVideos((prev) => prev.filter((v) => v.id !== activeVideo.id));
      showToast('Removed from Saved Videos');
    } else {
      const toSave: VideoItem = {
        ...activeVideo,
        savedAt: Date.now(),
      };
      setSavedVideos((prev) => [toSave, ...prev.filter((v) => v.id !== activeVideo.id)]);
      setSidebarTab('saved');
      showToast('Saved to your browser library');
    }
  };

  const handleCreatePlaylist = (name: string, initialVideo?: VideoItem | null) => {
    const now = Date.now();
    const newPlaylist: Playlist = {
      id: `pl_${now}_${Math.random().toString(36).slice(2, 7)}`,
      name,
      videos: initialVideo ? [{ ...initialVideo }] : [],
      loopMode: 'playlist',
      createdAt: now,
      updatedAt: now,
    };
    setPlaylists((prev) => [newPlaylist, ...prev]);
    setSelectedPlaylistId(newPlaylist.id);
    setSidebarTab('playlists');
    showToast(`Playlist "${name}" created`);
  };

  const handleRenamePlaylist = (id: string, name: string) => {
    setPlaylists((prev) =>
      prev.map((p) => (p.id === id ? { ...p, name, updatedAt: Date.now() } : p))
    );
    showToast('Playlist renamed');
  };

  const handleDeletePlaylist = (id: string) => {
    setPlaylists((prev) => prev.filter((p) => p.id !== id));
    if (selectedPlaylistId === id) {
      setSelectedPlaylistId(null);
    }
    if (activePlaylistId === id) {
      setActivePlaylistId(null);
      setActivePlaylistIndex(0);
      if (loopMode === 'playlist') {
        setLoopMode('video');
      }
    }
    showToast('Playlist deleted');
  };

  const handleAddVideoToPlaylist = (video: VideoItem, playlistId: string) => {
    const target = playlists.find((p) => p.id === playlistId);
    if (!target) return;

    setPlaylists((prev) =>
      prev.map((p) =>
        p.id === playlistId
          ? {
              ...p,
              videos: [...p.videos, { ...video }],
              updatedAt: Date.now(),
            }
          : p
      )
    );
    showToast(`Added to "${target.name}"`);
  };

  const handlePlaySavedVideo = (video: VideoItem) => {
    setActivePlaylistId(null);
    setActivePlaylistIndex(0);
    setActiveVideo(video);
    setPlayNonce((n) => n + 1);
    if (loopMode === 'playlist') {
      setLoopMode('video');
    }
  };

  const handlePlayPlaylistTrack = (playlistId: string, index: number) => {
    const pl = playlists.find((p) => p.id === playlistId);
    if (!pl || !pl.videos[index]) return;
    setActivePlaylistId(playlistId);
    setActivePlaylistIndex(index);
    setActiveVideo(pl.videos[index]);
    setPlayNonce((n) => n + 1);
    setLoopMode(pl.loopMode);
  };

  const handleSetPlaylistLoopOption = (playlistId: string, option: PlaylistLoopOption) => {
    setPlaylists((prev) =>
      prev.map((p) => (p.id === playlistId ? { ...p, loopMode: option, updatedAt: Date.now() } : p))
    );
    if (activePlaylistId === playlistId) {
      setLoopMode(option);
    }
    if (option === 'playlist') showToast('Playlist Loop enabled');
    else if (option === 'video') showToast('Loop This Video enabled');
    else showToast('Loop disabled');
  };

  const handleChangePlayerLoopMode = (mode: LoopMode) => {
    setLoopMode(mode);
    if (activePlaylistId) {
      const mapped: PlaylistLoopOption =
        mode === 'playlist' ? 'playlist' : mode === 'video' ? 'video' : 'none';
      setPlaylists((prev) =>
        prev.map((p) =>
          p.id === activePlaylistId ? { ...p, loopMode: mapped, updatedAt: Date.now() } : p
        )
      );
    }
  };

  const handlePrevTrack = () => {
    if (!activePlaylist || activePlaylist.videos.length === 0) return;
    const prevIdx =
      activePlaylistIndex > 0
        ? activePlaylistIndex - 1
        : loopMode === 'playlist'
        ? activePlaylist.videos.length - 1
        : 0;
    setActivePlaylistIndex(prevIdx);
    setActiveVideo(activePlaylist.videos[prevIdx]);
    setPlayNonce((n) => n + 1);
  };

  const handleNextTrack = () => {
    if (!activePlaylist || activePlaylist.videos.length === 0) return;
    const nextIdx =
      activePlaylistIndex < activePlaylist.videos.length - 1
        ? activePlaylistIndex + 1
        : loopMode === 'playlist'
        ? 0
        : activePlaylistIndex;
    setActivePlaylistIndex(nextIdx);
    setActiveVideo(activePlaylist.videos[nextIdx]);
    setPlayNonce((n) => n + 1);
  };

  const handleTrackEndedInPlaylist = useCallback(() => {
    if (!activePlaylist || activePlaylist.videos.length === 0) return;

    const isLastTrack = activePlaylistIndex >= activePlaylist.videos.length - 1;
    if (!isLastTrack) {
      const nextIdx = activePlaylistIndex + 1;
      setActivePlaylistIndex(nextIdx);
      setActiveVideo(activePlaylist.videos[nextIdx]);
      setPlayNonce((n) => n + 1);
      return;
    }

    if (loopMode === 'playlist') {
      setActivePlaylistIndex(0);
      setActiveVideo(activePlaylist.videos[0]);
      setPlayNonce((n) => n + 1);
    }
  }, [activePlaylist, activePlaylistIndex, loopMode]);

  const handleRemoveFromPlaylist = (playlistId: string, index: number) => {
    const target = playlists.find((p) => p.id === playlistId);
    if (!target) return;

    const updatedVideos = target.videos.filter((_, i) => i !== index);
    setPlaylists((prev) =>
      prev.map((p) =>
        p.id === playlistId ? { ...p, videos: updatedVideos, updatedAt: Date.now() } : p
      )
    );

    if (activePlaylistId === playlistId) {
      if (updatedVideos.length === 0) {
        setActivePlaylistId(null);
        setActivePlaylistIndex(0);
      } else if (index === activePlaylistIndex) {
        const nextIdx = Math.min(index, updatedVideos.length - 1);
        setActivePlaylistIndex(nextIdx);
        setActiveVideo(updatedVideos[nextIdx]);
      } else if (index < activePlaylistIndex) {
        setActivePlaylistIndex((i) => Math.max(0, i - 1));
      }
    }
  };

  const handleMovePlaylistTrack = (playlistId: string, fromIndex: number, toIndex: number) => {
    const target = playlists.find((p) => p.id === playlistId);
    if (!target) return;
    if (toIndex < 0 || toIndex >= target.videos.length) return;

    const next = [...target.videos];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);

    setPlaylists((prev) =>
      prev.map((p) => (p.id === playlistId ? { ...p, videos: next, updatedAt: Date.now() } : p))
    );

    if (activePlaylistId === playlistId) {
      if (activePlaylistIndex === fromIndex) {
        setActivePlaylistIndex(toIndex);
      } else if (activePlaylistIndex === toIndex) {
        setActivePlaylistIndex(fromIndex);
      }
    }
  };

  const handleNavClick = (section: ActiveNavSection) => {
    setNavSection(section);
    if (section === 'saved') {
      setSidebarTab('saved');
    } else if (section === 'playlists') {
      setSidebarTab('playlists');
      setSelectedPlaylistId(null);
    } else {
      urlInputRef.current?.focus();
    }
  };

  const hasPrevTrack = Boolean(
    activePlaylist &&
      activePlaylist.videos.length > 1 &&
      (activePlaylistIndex > 0 || loopMode === 'playlist')
  );
  const hasNextTrack = Boolean(
    activePlaylist &&
      activePlaylist.videos.length > 1 &&
      (activePlaylistIndex < activePlaylist.videos.length - 1 || loopMode === 'playlist')
  );

  return (
    <div className="min-h-screen bg-[#08090C] text-[#F3F4F6] flex flex-col">
      {/* Top Bar Contract: 3 zones (Brand — Nav Links — Primary CTA) */}
      <header className="border-b border-white/[0.07] bg-[#08090C]/85 sticky top-0 z-30 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Mark + Single-Line Title */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('player');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <LoopiLogo className="w-7 h-7 shrink-0" />
            <span className="font-display text-lg font-bold tracking-tight text-white">Loopi</span>
          </a>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium">
            <button
              type="button"
              onClick={() => handleNavClick('player')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                navSection === 'player'
                  ? 'text-white border-[#FF4D3D]'
                  : 'text-zinc-400 hover:text-white border-transparent'
              }`}
            >
              Player
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('saved')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                navSection === 'saved'
                  ? 'text-white border-[#FF4D3D]'
                  : 'text-zinc-400 hover:text-white border-transparent'
              }`}
            >
              Saved Videos
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('playlists')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                navSection === 'playlists'
                  ? 'text-white border-[#FF4D3D]'
                  : 'text-zinc-400 hover:text-white border-transparent'
              }`}
            >
              Playlists
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                setSidebarTab('playlists');
                setSelectedPlaylistId(null);
                setShowCreatePlaylistForm(true);
              }}
              className="btn-liquid btn-liquid-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Playlist</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] gap-6 items-start">
          {/* Primary Column: Command URL Bar + Cinema Player + Active Metadata */}
          <section className="space-y-4 min-w-0">
            {/* Precision Studio Command Bar */}
            <form onSubmit={handleUrlSubmit} className="space-y-2">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1 flex items-center rounded-xl bg-[#101219] border border-white/[0.09] focus-within:border-[#FF4D3D]/60 focus-within:ring-2 focus-within:ring-[#FF4D3D]/15 transition-all duration-150">
                  <Link2 className="w-4 h-4 text-zinc-500 ml-3.5 shrink-0 pointer-events-none" />
                  <input
                    ref={urlInputRef}
                    type="text"
                    value={urlInput}
                    onChange={(e) => {
                      setUrlInput(e.target.value);
                      if (urlError) setUrlError(null);
                    }}
                    placeholder="Paste YouTube link (watch, shorts, live, youtu.be) or video ID..."
                    className="flex-1 bg-transparent px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none min-w-0"
                  />
                  {urlInput ? (
                    <button
                      type="button"
                      onClick={() => {
                        setUrlInput('');
                        setUrlError(null);
                        urlInputRef.current?.focus();
                      }}
                      title="Clear input"
                      className="p-1.5 mr-1.5 rounded-md text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handlePasteFromClipboard()}
                      title="Paste link from clipboard"
                      className="btn-liquid btn-liquid-glass inline-flex items-center gap-1 px-2.5 py-1 mr-1.5 rounded-lg text-[11px] font-medium text-zinc-200 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ClipboardPaste className="w-3 h-3" />
                      <span className="hidden sm:inline">Paste</span>
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={isLoadingMeta}
                  className="btn-liquid btn-liquid-light inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl disabled:opacity-60 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{isLoadingMeta ? 'Loading...' : 'Load Video'}</span>
                </button>
              </div>
              {urlError && <p className="text-xs text-rose-400 pl-1">{urlError}</p>}
            </form>

            {/* Cinema Player Stage */}
            <YouTubePlayerStage
              activeVideo={activeVideo}
              playlistVideos={activePlaylist?.videos ?? []}
              playNonce={playNonce}
              loopMode={loopMode}
              isPlaylistContext={Boolean(activePlaylist)}
              hasPrevTrack={hasPrevTrack}
              hasNextTrack={hasNextTrack}
              volume={volume}
              playbackRate={playbackRate}
              onChangeLoopMode={handleChangePlayerLoopMode}
              onVolumeChange={setVolume}
              onPlaybackRateChange={setPlaybackRate}
              onPrevTrack={handlePrevTrack}
              onNextTrack={handleNextTrack}
              onTrackEndedInPlaylist={handleTrackEndedInPlaylist}
              onVideoCompletedPass={handleVideoCompletedPass}
              onSyncVideoMeta={handleSyncVideoMeta}
              onLoadSampleVideo={(sampleUrl) => void loadVideoFromInput(sampleUrl)}
              onPoolStatusChange={setPoolStatusById}
            />

            {/* Active Video Metadata & Save Strip */}
            {activeVideo && (
              <div className="rounded-2xl border border-white/[0.08] studio-surface px-5 py-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1.5">
                    <h1 className="font-display text-lg sm:text-xl font-semibold tracking-tight text-white leading-snug break-words text-balance">
                      {activeVideo.title}
                    </h1>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                      <span className="text-zinc-300 font-medium">{activeVideo.author}</span>
                      {activeVideo.duration ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{formatTime(activeVideo.duration)}</span>
                        </>
                      ) : null}
                      {activePlaylist && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-zinc-300">
                            {activePlaylist.name} ({activePlaylistIndex + 1}/
                            {activePlaylist.videos.length})
                          </span>
                        </>
                      )}
                      {activeVideo.loopCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular text-zinc-300">
                            {activeVideo.loopCount}{' '}
                            {activeVideo.loopCount === 1 ? 'loop' : 'loops'} completed
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Save Video & Add to Playlist Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleToggleSaveCurrent}
                      className={`btn-liquid inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                        isCurrentVideoSaved
                          ? 'btn-liquid-primary'
                          : 'btn-liquid-glass text-zinc-200'
                      }`}
                    >
                      {isCurrentVideoSaved ? (
                        <BookmarkCheck className="w-3.5 h-3.5" />
                      ) : (
                        <Bookmark className="w-3.5 h-3.5" />
                      )}
                      <span>{isCurrentVideoSaved ? 'Saved' : 'Save Video'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowPlaylistPicker((prev) => !prev)}
                      className="btn-liquid btn-liquid-glass inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-zinc-200 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ListPlus className="w-3.5 h-3.5" />
                      <span>Add to Playlist</span>
                    </button>
                  </div>
                </div>

                {/* Inline Playlist Assignment Drawer */}
                {showPlaylistPicker && (
                  <div className="pt-3 border-t border-white/[0.07] space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {playlists.length > 0 ? (
                        playlists.map((pl) => (
                          <button
                            key={pl.id}
                            type="button"
                            onClick={() => {
                              handleAddVideoToPlaylist(activeVideo, pl.id);
                              setShowPlaylistPicker(false);
                            }}
                            className="btn-liquid btn-liquid-glass inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-200 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>{pl.name}</span>
                          </button>
                        ))
                      ) : (
                        <span className="text-xs text-zinc-400">
                          No playlists yet — create one right here:
                        </span>
                      )}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const name = quickPlaylistName.trim();
                        if (!name) return;
                        handleCreatePlaylist(name, activeVideo);
                        setQuickPlaylistName('');
                        setShowPlaylistPicker(false);
                      }}
                      className="flex items-center gap-2 max-w-sm"
                    >
                      <input
                        type="text"
                        value={quickPlaylistName}
                        onChange={(e) => setQuickPlaylistName(e.target.value)}
                        placeholder="Or create new playlist with this video..."
                        className="flex-1 px-3 py-1.5 rounded-lg bg-[#08090C] border border-white/[0.1] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#FF4D3D]"
                      />
                      <button
                        type="submit"
                        className="btn-liquid btn-liquid-primary px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Create &amp; Add
                      </button>
                    </form>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Secondary Column: Playlists & Saved Videos Vault */}
          <LibrarySidebar
            activeTab={sidebarTab}
            onTabChange={setSidebarTab}
            savedVideos={savedVideos}
            playlists={playlists}
            activeVideoId={activeVideo?.id ?? null}
            activePlaylistId={activePlaylistId}
            activePlaylistIndex={activePlaylistIndex}
            currentLoopMode={loopMode}
            selectedPlaylistId={selectedPlaylistId}
            showCreatePlaylistForm={showCreatePlaylistForm}
            onToggleCreatePlaylistForm={setShowCreatePlaylistForm}
            onSelectPlaylistId={setSelectedPlaylistId}
            onCreatePlaylist={(name) => handleCreatePlaylist(name)}
            onRenamePlaylist={handleRenamePlaylist}
            onDeletePlaylist={handleDeletePlaylist}
            onPlaySavedVideo={handlePlaySavedVideo}
            onRemoveSavedVideo={(id) => {
              setSavedVideos((prev) => prev.filter((v) => v.id !== id));
              showToast('Removed from Saved Videos');
            }}
            onAddSavedVideoToPlaylist={handleAddVideoToPlaylist}
            onPlayPlaylistTrack={handlePlayPlaylistTrack}
            onRemoveFromPlaylist={handleRemoveFromPlaylist}
            onMovePlaylistTrack={handleMovePlaylistTrack}
            onSetPlaylistLoopOption={handleSetPlaylistLoopOption}
            onAddCurrentVideoToPlaylist={(playlistId) => {
              if (activeVideo) handleAddVideoToPlaylist(activeVideo, playlistId);
            }}
            canAddCurrentVideo={Boolean(activeVideo)}
            poolStatusById={poolStatusById}
          />
        </div>
      </main>

      {/* Non-blocking Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[#161923] border border-white/[0.12] text-xs font-medium text-white shadow-xl"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
