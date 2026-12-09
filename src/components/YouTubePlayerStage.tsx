import { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Repeat,
  Repeat1,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Scissors,
  ListMusic,
  CheckCircle2,
  ArrowUpRight,
} from 'lucide-react';
import { ABSegment, LoopMode, VideoItem } from '../types';
import { formatTime, getYouTubeThumbnail } from '../utils/youtube';
import { LoopiLogo } from './LoopiLogo';
import { VideoThumbnail } from './VideoThumbnail';

interface YTPlayerInstance {
  destroy: () => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  loadVideoById: (videoId: string) => void;
  cueVideoById: (videoId: string) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getVideoLoadedFraction: () => number;
  getPlayerState: () => number;
  getVolume: () => number;
  setVolume: (volume: number) => void;
  isMuted: () => boolean;
  mute: () => void;
  unMute: () => void;
  setPlaybackRate: (rate: number) => void;
  getVideoData: () => { video_id?: string; title?: string; author?: string };
}

interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      videoId?: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { target: YTPlayerInstance; data: number }) => void;
        onError?: (event: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeIframeAPI(): Promise<YTNamespace> {
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) {
    return ytApiPromise;
  }

  ytApiPromise = new Promise<YTNamespace>((resolve) => {
    const existingReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (existingReady) existingReady();
      if (window.YT) resolve(window.YT);
    };

    const existingScript = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existingScript) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    }
  });

  return ytApiPromise;
}

interface YouTubePlayerStageProps {
  activeVideo: VideoItem | null;
  loopMode: LoopMode;
  isPlaylistContext: boolean;
  hasPrevTrack: boolean;
  hasNextTrack: boolean;
  volume: number;
  playbackRate: number;
  onChangeLoopMode: (mode: LoopMode) => void;
  onVolumeChange: (vol: number) => void;
  onPlaybackRateChange: (rate: number) => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onTrackEndedInPlaylist: () => void;
  onVideoCompletedPass: (videoId: string, duration: number) => void;
  onSyncVideoMeta: (videoId: string, title: string, author: string, duration: number) => void;
  onLoadSampleVideo: (url: string) => void;
}

const SAMPLE_VIDEOS = [
  {
    id: 'jfKfPfyJRdk',
    label: 'Lofi Study Beats',
    channel: 'Lofi Girl',
    url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
  },
  {
    id: '4xDzrJKXOOY',
    label: 'Synthwave Focus',
    channel: 'Lofi Girl Synthwave',
    url: 'https://www.youtube.com/watch?v=4xDzrJKXOOY',
  },
  {
    id: 'lTRiuFIWV54',
    label: '1 A.M Study Session',
    channel: 'Ambient Mix',
    url: 'https://www.youtube.com/watch?v=lTRiuFIWV54',
  },
];

const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];

export function YouTubePlayerStage({
  activeVideo,
  loopMode,
  isPlaylistContext,
  hasPrevTrack,
  hasNextTrack,
  volume,
  playbackRate,
  onChangeLoopMode,
  onVolumeChange,
  onPlaybackRateChange,
  onPrevTrack,
  onNextTrack,
  onTrackEndedInPlaylist,
  onVideoCompletedPass,
  onSyncVideoMeta,
  onLoadSampleVideo,
}: YouTubePlayerStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const loadedVideoIdRef = useRef<string | null>(null);
  const lastLoopAtRef = useRef<number>(0);

  const [isPlayerReady, setIsPlayerReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loadedFraction, setLoadedFraction] = useState(0);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [abSegment, setAbSegment] = useState<ABSegment>({ start: null, end: null });
  const [showABControls, setShowABControls] = useState(false);
  const [hoverScrub, setHoverScrub] = useState<{ pct: number; time: number } | null>(null);

  const loopModeRef = useRef(loopMode);
  const abSegmentRef = useRef(abSegment);
  const activeVideoRef = useRef(activeVideo);
  const callbacksRef = useRef({
    onTrackEndedInPlaylist,
    onVideoCompletedPass,
    onSyncVideoMeta,
    onChangeLoopMode,
  });

  loopModeRef.current = loopMode;
  abSegmentRef.current = abSegment;
  activeVideoRef.current = activeVideo;
  callbacksRef.current = {
    onTrackEndedInPlaylist,
    onVideoCompletedPass,
    onSyncVideoMeta,
    onChangeLoopMode,
  };

  useEffect(() => {
    setAbSegment({ start: null, end: null });
    setCurrentTime(0);
    setDuration(activeVideo?.duration ?? 0);
    setLoadedFraction(0);
    setPlayerError(null);
  }, [activeVideo?.id]);

  // Mount or reuse single persistent YT.Player instance
  useEffect(() => {
    if (!activeVideo?.id) return;

    let cancelled = false;

    const initOrLoad = async () => {
      const YT = await loadYouTubeIframeAPI();
      if (cancelled || !containerRef.current) return;

      if (!playerRef.current) {
        const mountNode = document.createElement('div');
        mountNode.className = 'w-full h-full';
        containerRef.current.innerHTML = '';
        containerRef.current.appendChild(mountNode);

        loadedVideoIdRef.current = activeVideo.id;
        playerRef.current = new YT.Player(mountNode, {
          videoId: activeVideo.id,
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: 1,
            controls: 1,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            enablejsapi: 1,
          },
          events: {
            onReady: (event) => {
              if (cancelled) return;
              const p = event.target;
              setIsPlayerReady(true);
              p.setVolume(volume);
              p.setPlaybackRate(playbackRate);
              setIsMuted(p.isMuted());

              const dur = p.getDuration();
              const data = p.getVideoData();
              if (data?.video_id && data?.title) {
                callbacksRef.current.onSyncVideoMeta(
                  data.video_id,
                  data.title,
                  data.author || 'YouTube',
                  dur || 0
                );
              }
            },
            onStateChange: (event) => {
              if (cancelled) return;
              const state = event.data;
              const p = event.target;

              setIsPlaying(state === YT.PlayerState.PLAYING);
              setIsBuffering(state === YT.PlayerState.BUFFERING);

              if (state === YT.PlayerState.PLAYING) {
                const dur = p.getDuration();
                if (dur > 0) setDuration(dur);
                const data = p.getVideoData();
                if (data?.video_id && data?.title) {
                  callbacksRef.current.onSyncVideoMeta(
                    data.video_id,
                    data.title,
                    data.author || 'YouTube',
                    dur || 0
                  );
                }
              }

              if (state === YT.PlayerState.ENDED) {
                const now = Date.now();
                const currentId = activeVideoRef.current?.id;
                const dur = p.getDuration() || 0;

                if (loopModeRef.current === 'video') {
                  if (now - lastLoopAtRef.current > 700) {
                    lastLoopAtRef.current = now;
                    if (currentId) {
                      callbacksRef.current.onVideoCompletedPass(currentId, dur);
                    }
                  }
                  const startPoint = abSegmentRef.current.start ?? 0;
                  p.seekTo(startPoint, true);
                  p.playVideo();
                } else if (loopModeRef.current === 'playlist') {
                  if (currentId && now - lastLoopAtRef.current > 700) {
                    lastLoopAtRef.current = now;
                    callbacksRef.current.onVideoCompletedPass(currentId, dur);
                  }
                  callbacksRef.current.onTrackEndedInPlaylist();
                } else {
                  if (currentId) {
                    callbacksRef.current.onVideoCompletedPass(currentId, dur);
                  }
                  callbacksRef.current.onTrackEndedInPlaylist();
                }
              }
            },
            onError: (event) => {
              if (cancelled) return;
              const code = event.data;
              if (code === 101 || code === 150) {
                setPlayerError('This video owner disabled embedded playback on external sites.');
              } else if (code === 100) {
                setPlayerError('Video not found or removed from YouTube.');
              } else {
                setPlayerError('Unable to load this YouTube video. Check the link and try again.');
              }
            },
          },
        });
      } else if (loadedVideoIdRef.current !== activeVideo.id) {
        loadedVideoIdRef.current = activeVideo.id;
        setPlayerError(null);
        playerRef.current.loadVideoById(activeVideo.id);
      }
    };

    initOrLoad();

    return () => {
      cancelled = true;
    };
  }, [activeVideo?.id]);

  useEffect(() => {
    if (!activeVideo && playerRef.current) {
      playerRef.current.destroy();
      playerRef.current = null;
      loadedVideoIdRef.current = null;
      setIsPlayerReady(false);
    }
  }, [activeVideo]);

  useEffect(() => {
    return () => {
      if (playerRef.current) {
        playerRef.current.destroy();
        playerRef.current = null;
      }
    };
  }, []);

  // Poll live playback progress, loaded buffer fraction, and A-B / seamless end loop
  useEffect(() => {
    if (!isPlayerReady || !activeVideo?.id) return;

    const interval = window.setInterval(() => {
      const p = playerRef.current;
      if (!p) return;

      const cur = p.getCurrentTime() || 0;
      const dur = p.getDuration() || 0;
      const frac = Math.min(1, Math.max(0, p.getVideoLoadedFraction() || 0));

      setCurrentTime(cur);
      if (dur > 0) setDuration(dur);
      setLoadedFraction(frac);

      const state = p.getPlayerState();
      const YT = window.YT;
      if (!YT) return;

      const { start, end } = abSegmentRef.current;
      if (
        loopModeRef.current === 'video' &&
        state === YT.PlayerState.PLAYING &&
        end !== null &&
        end > (start ?? 0) + 0.5 &&
        cur >= end
      ) {
        const now = Date.now();
        if (now - lastLoopAtRef.current > 700) {
          lastLoopAtRef.current = now;
          callbacksRef.current.onVideoCompletedPass(activeVideo.id, dur);
        }
        p.seekTo(start ?? 0, true);
        return;
      }

      if (
        loopModeRef.current === 'video' &&
        state === YT.PlayerState.PLAYING &&
        dur > 3 &&
        cur >= dur - 0.18
      ) {
        const now = Date.now();
        if (now - lastLoopAtRef.current > 900) {
          lastLoopAtRef.current = now;
          callbacksRef.current.onVideoCompletedPass(activeVideo.id, dur);
          p.seekTo(start ?? 0, true);
          p.playVideo();
        }
      }
    }, 200);

    return () => window.clearInterval(interval);
  }, [isPlayerReady, activeVideo?.id]);

  // Keyboard shortcuts for studio workflow
  useEffect(() => {
    if (!activeVideo || !isPlayerReady) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const p = playerRef.current;
      if (!p) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (isPlaying) p.pauseVideo();
        else p.playVideo();
      } else if (e.key.toLowerCase() === 'l') {
        e.preventDefault();
        callbacksRef.current.onChangeLoopMode(loopModeRef.current === 'video' ? 'none' : 'video');
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        p.seekTo(abSegmentRef.current.start ?? 0, true);
        p.playVideo();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const next = Math.max(0, (p.getCurrentTime() || 0) - 5);
        p.seekTo(next, true);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const dur = p.getDuration() || 0;
        const next = Math.min(dur, (p.getCurrentTime() || 0) + 5);
        p.seekTo(next, true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeVideo, isPlayerReady, isPlaying]);

  useEffect(() => {
    if (playerRef.current && isPlayerReady) {
      playerRef.current.setVolume(volume);
      if (volume > 0 && playerRef.current.isMuted()) {
        playerRef.current.unMute();
        setIsMuted(false);
      }
    }
  }, [volume, isPlayerReady]);

  useEffect(() => {
    if (playerRef.current && isPlayerReady) {
      playerRef.current.setPlaybackRate(playbackRate);
    }
  }, [playbackRate, isPlayerReady]);

  const togglePlay = () => {
    const p = playerRef.current;
    if (!p || !isPlayerReady) return;
    if (isPlaying) {
      p.pauseVideo();
    } else {
      p.playVideo();
    }
  };

  const handleRestart = () => {
    const p = playerRef.current;
    if (!p || !isPlayerReady) return;
    p.seekTo(abSegment.start ?? 0, true);
    p.playVideo();
  };

  const toggleMute = () => {
    const p = playerRef.current;
    if (!p || !isPlayerReady) return;
    if (p.isMuted()) {
      p.unMute();
      setIsMuted(false);
    } else {
      p.mute();
      setIsMuted(true);
    }
  };

  const handleSeekBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const p = playerRef.current;
    if (!p || !isPlayerReady || duration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const targetSec = ratio * duration;
    p.seekTo(targetSec, true);
    setCurrentTime(targetSec);
  };

  const handleSeekBarMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (duration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    setHoverScrub({ pct: ratio * 100, time: ratio * duration });
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const bufferedPct = Math.min(100, Math.max(progressPct, loadedFraction * 100));
  const bufferedAheadSeconds = Math.max(0, loadedFraction * duration - currentTime);
  const isFullyBuffered = activeVideo?.completedOnce || loadedFraction >= 0.96;

  if (!activeVideo) {
    return (
      <div className="rounded-2xl border border-white/[0.08] studio-surface overflow-hidden">
        <div className="cinema-grid-bg aspect-video flex flex-col items-center justify-center px-6 py-10 text-center">
          <div className="mb-4 p-2 rounded-2xl bg-white/[0.03] border border-white/[0.08] shadow-lg">
            <LoopiLogo className="w-10 h-10" />
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white max-w-lg text-balance mb-2.5">
            Seamless YouTube looping, built for deep focus
          </h2>
          <p className="text-sm text-zinc-400 max-w-md mb-7 leading-relaxed">
            Paste any YouTube link above to watch without interruption, monitor real-time ahead-buffering, and save tracks or full playlists locally.
          </p>

          <div className="w-full max-w-2xl grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left">
            {SAMPLE_VIDEOS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => onLoadSampleVideo(sample.url)}
                className="group flex items-center gap-3 p-2.5 rounded-xl bg-[#12151E]/90 hover:bg-[#181C28] border border-white/[0.07] hover:border-white/[0.15] transition-all duration-150 cursor-pointer"
              >
                <div className="relative w-14 h-10 rounded-lg overflow-hidden shrink-0 ring-1 ring-white/10">
                  <VideoThumbnail
                    src={getYouTubeThumbnail(sample.id)}
                    alt={sample.label}
                    className="w-full h-full"
                  />
                  <div className="absolute inset-0 bg-black/35 group-hover:bg-black/15 flex items-center justify-center transition-colors">
                    <Play className="w-3.5 h-3.5 text-white fill-current" />
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-zinc-100 truncate group-hover:text-white">
                    {sample.label}
                  </p>
                  <p className="text-[11px] text-zinc-500 truncate flex items-center gap-1 mt-0.5">
                    <span>{sample.channel}</span>
                    <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity text-[#FF4D3D]" />
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Subtle theater ambient halo behind active player */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-3 rounded-3xl bg-gradient-to-b from-[#FF4D3D]/[0.07] via-transparent to-transparent blur-2xl opacity-80"
      />

      <div className="relative rounded-2xl border border-white/[0.09] studio-surface overflow-hidden">
        {/* 16:9 Cinema Frame */}
        <div className="relative aspect-video bg-black">
          <div ref={containerRef} className="w-full h-full" />
          {playerError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#08090C]/95 px-6 text-center">
              <p className="text-sm font-medium text-rose-400 mb-2">{playerError}</p>
              <p className="text-xs text-zinc-400 max-w-sm">
                Try loading another YouTube URL or check if the video allows embedded playback.
              </p>
            </div>
          )}
        </div>

        {/* Precision Studio Transport & Buffer Deck */}
        <div className="px-4 sm:px-5 pt-4 pb-4 space-y-4 border-t border-white/[0.07]">
          {/* Interactive Scrubber with Hover Time Preview & Ahead-Buffer Layer */}
          <div className="space-y-2">
            <div
              role="slider"
              tabIndex={0}
              aria-label="Seek video timeline"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
              onClick={handleSeekBarClick}
              onMouseMove={handleSeekBarMove}
              onMouseLeave={() => setHoverScrub(null)}
              className="group relative py-1.5 cursor-pointer"
            >
              {hoverScrub && (
                <div
                  className="pointer-events-none absolute -top-6 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#1C202B] border border-white/10 text-[11px] font-mono-tabular text-zinc-100 shadow-md"
                  style={{ left: `${hoverScrub.pct}%` }}
                >
                  {formatTime(hoverScrub.time)}
                </div>
              )}

              <div className="relative h-1.5 group-hover:h-2.5 w-full rounded-full bg-white/[0.08] transition-all duration-150 overflow-hidden">
                {/* Ahead Buffered Segment */}
                <div
                  className="absolute inset-y-0 left-0 bg-white/25 transition-all duration-150"
                  style={{ width: `${bufferedPct}%` }}
                />

                {/* A-B Segment Range */}
                {abSegment.start !== null && abSegment.end !== null && duration > 0 && (
                  <div
                    className="absolute inset-y-0 bg-amber-400/40"
                    style={{
                      left: `${(abSegment.start / duration) * 100}%`,
                      width: `${Math.max(1, ((abSegment.end - abSegment.start) / duration) * 100)}%`,
                    }}
                  />
                )}

                {/* Played Progress */}
                <div
                  className="absolute inset-y-0 left-0 bg-[#FF4D3D] transition-all duration-150"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              {/* Hover Playhead Dot */}
              <div
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-white border-2 border-[#FF4D3D] shadow-sm opacity-0 group-hover:opacity-100 transition-opacity duration-150"
                style={{ left: `${progressPct}%` }}
              />
            </div>

            {/* Timecode & Real-Time Buffer Insight */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
              <div className="flex items-center gap-2 font-mono-tabular">
                <span className="text-zinc-100 font-medium">{formatTime(currentTime)}</span>
                <span aria-hidden="true" className="text-zinc-600">/</span>
                <span>{formatTime(duration)}</span>
              </div>

              <div className="flex items-center gap-2 text-xs">
                {isBuffering ? (
                  <span className="text-amber-400">Buffering stream...</span>
                ) : isFullyBuffered ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Loaded in player · Instant loop ready</span>
                  </span>
                ) : (
                  <span>
                    Loaded ahead:{' '}
                    <span className="font-mono-tabular text-zinc-200">
                      {Math.round(loadedFraction * 100)}%
                    </span>
                    {bufferedAheadSeconds > 1 && (
                      <span className="text-zinc-500">
                        {' '}
                        · {formatTime(bufferedAheadSeconds)} ahead
                      </span>
                    )}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Transport Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Left: Playback Controls */}
            <div className="flex items-center gap-1.5">
              {isPlaylistContext && (
                <button
                  type="button"
                  onClick={onPrevTrack}
                  disabled={!hasPrevTrack}
                  title="Previous video"
                  className="p-2 rounded-lg text-zinc-300 hover:text-white hover:bg-white/[0.06] disabled:opacity-35 disabled:pointer-events-none active:scale-[0.97] transition-all duration-150 cursor-pointer"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={togglePlay}
                title="Play / Pause (Space)"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 active:scale-[0.98] text-xs font-semibold shadow-sm transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" />
                )}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>

              <button
                type="button"
                onClick={handleRestart}
                title="Restart from start (R)"
                className="p-2 rounded-lg text-zinc-300 hover:text-white hover:bg-white/[0.06] active:scale-[0.97] transition-all duration-150 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              {isPlaylistContext && (
                <button
                  type="button"
                  onClick={onNextTrack}
                  disabled={!hasNextTrack}
                  title="Next video"
                  className="p-2 rounded-lg text-zinc-300 hover:text-white hover:bg-white/[0.06] disabled:opacity-35 disabled:pointer-events-none active:scale-[0.97] transition-all duration-150 cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              )}

              {/* Volume Control */}
              <div className="hidden sm:flex items-center gap-2 ml-1.5 pl-2.5 border-l border-white/[0.08]">
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={isMuted ? 'Unmute' : 'Mute'}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => onVolumeChange(Number(e.target.value))}
                  aria-label="Volume"
                  className="studio-range w-16 cursor-pointer"
                />
              </div>

              {/* Speed Selector */}
              <select
                value={playbackRate}
                onChange={(e) => onPlaybackRateChange(Number(e.target.value))}
                aria-label="Playback speed"
                className="ml-1 px-2.5 py-1.5 rounded-lg bg-[#0B0D12] border border-white/[0.08] hover:border-white/[0.15] text-xs font-mono-tabular text-zinc-200 focus:outline-none focus:border-[#FF4D3D] transition-colors cursor-pointer"
              >
                {PLAYBACK_RATES.map((rate) => (
                  <option key={rate} value={rate} className="bg-[#12151C] text-zinc-100">
                    {rate}x
                  </option>
                ))}
              </select>
            </div>

            {/* Right: Tactile Loop Mode Deck */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#08090C] border border-white/[0.07]">
                <button
                  type="button"
                  title="Loop This Video (L)"
                  onClick={() => onChangeLoopMode(loopMode === 'video' ? 'none' : 'video')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    loopMode === 'video'
                      ? 'bg-[#FF4D3D] text-white shadow-[0_1px_8px_rgba(255,77,61,0.35)]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Repeat1 className="w-3.5 h-3.5" />
                  <span>Loop This Video</span>
                </button>

                {isPlaylistContext && (
                  <button
                    type="button"
                    onClick={() => onChangeLoopMode(loopMode === 'playlist' ? 'none' : 'playlist')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                      loopMode === 'playlist'
                        ? 'bg-[#FF4D3D] text-white shadow-[0_1px_8px_rgba(255,77,61,0.35)]'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <ListMusic className="w-3.5 h-3.5" />
                    <span>Playlist Loop</span>
                  </button>
                )}

                {loopMode === 'none' && (
                  <span className="px-2.5 py-1.5 text-xs text-zinc-500 whitespace-nowrap shrink-0">
                    Loop Off
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowABControls((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  showABControls || abSegment.start !== null || abSegment.end !== null
                    ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                    : 'bg-[#08090C] border-white/[0.08] text-zinc-400 hover:text-white hover:border-white/[0.15]'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>A–B</span>
              </button>
            </div>
          </div>

          {/* Optional A-B Segment Loop Strip */}
          {showABControls && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.06] text-xs">
              <div className="flex items-center gap-2 text-zinc-400">
                <Repeat className="w-3.5 h-3.5 text-amber-400" />
                <span>Segment loop range:</span>
                <span className="font-mono-tabular text-zinc-100">
                  {abSegment.start !== null ? formatTime(abSegment.start) : '0:00'} –{' '}
                  {abSegment.end !== null ? formatTime(abSegment.end) : formatTime(duration)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAbSegment((prev) => ({ ...prev, start: currentTime }));
                    if (loopMode !== 'video') onChangeLoopMode('video');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-100 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Set Start (A)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAbSegment((prev) => ({
                      start: prev.start ?? 0,
                      end: currentTime,
                    }));
                    if (loopMode !== 'video') onChangeLoopMode('video');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-100 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Set End (B)
                </button>
                {(abSegment.start !== null || abSegment.end !== null) && (
                  <button
                    type="button"
                    onClick={() => setAbSegment({ start: null, end: null })}
                    className="px-2.5 py-1.5 rounded-lg text-zinc-400 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
