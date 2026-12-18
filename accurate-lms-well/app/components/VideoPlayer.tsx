'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Globe,
  Loader2,
  Lock,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { LanguageVideoSources, VideoLanguage } from '../lib/data';

/* ═══════════════════════════════════════════════════════════════
   Accurate Academy Video Player
   - Pure HTML5 <video> with src directly on element (not <source>)
   - NO crossOrigin attr so Azure Blob range requests work
   - Routed via /api/video/?url=... for Accept-Ranges: bytes seeking
   - Forward-seek guardrail (blocks skipping past maxWatchedTime while permitting rewind)
   - Built-in English / Kannada / Marathi language switcher preserving timestamp
   ═══════════════════════════════════════════════════════════════ */

interface VideoPlayerProps {
  videoUrl: string;
  lessonKey?: string;
  title: string;
  unitLabel: string;
  courseTitle?: string;
  initialMaxWatched?: number;
  restrictForwardSeek?: boolean;
  languageSources?: LanguageVideoSources;
  activeLanguage?: VideoLanguage;
  onLanguageChange?: (lang: VideoLanguage) => void;
  onProgressMilestone?: (currentTime: number, duration: number, completed: boolean) => void;
  onPlaybackTimeChange?: (currentTime: number, duration: number) => void;
  seekRequest?: { time: number; language?: VideoLanguage | null; nonce: number } | null;
  onSeekFeedback?: (feedback: { status: 'seeked' | 'clamped' | 'unavailable'; message: string }) => void;
  onEnded?: () => void;
  nextLessonHref?: string;
  className?: string;
  edgeToEdgeMobile?: boolean;
}

interface WebkitHTMLVideoElement extends HTMLVideoElement {
  webkitEnterFullscreen?: () => void;
  webkitExitFullscreen?: () => void;
  webkitDisplayingFullscreen?: boolean;
}

interface WebkitHTMLDivElement extends HTMLDivElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5];

const LANGUAGE_LABELS: { id: VideoLanguage; short: string; label: string }[] = [
  { id: 'en', short: 'EN', label: 'English' },
  { id: 'kn', short: 'KN', label: 'Kannada' },
  { id: 'mr', short: 'MR', label: 'Marathi' },
];

function formatTime(seconds: number): string {
  if (!isFinite(seconds) || isNaN(seconds) || seconds < 0) return '0:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function isAzureBlobUrl(url: string): boolean {
  return Boolean(url) && url.includes('.blob.core.windows.net/');
}

function getStreamableUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('/api/video') || url.startsWith('/azure-video') || url.startsWith('/videos/')) {
    return url;
  }
  if (isAzureBlobUrl(url)) {
    return `/api/video/?url=${encodeURIComponent(url)}`;
  }
  return url;
}

export default function VideoPlayer({
  videoUrl,
  lessonKey,
  title,
  unitLabel,
  courseTitle = 'ACCURATE ACADEMY',
  initialMaxWatched = 0,
  restrictForwardSeek = true,
  languageSources,
  activeLanguage = 'en',
  onLanguageChange,
  onProgressMilestone,
  onPlaybackTimeChange,
  seekRequest = null,
  onSeekFeedback,
  onEnded,
  className = '',
  edgeToEdgeMobile = false,
}: VideoPlayerProps) {
  const resolvedVideoUrl =
    languageSources?.[activeLanguage] || languageSources?.en || videoUrl;
  const resolvedLessonKey = lessonKey ?? languageSources?.en ?? videoUrl;

  /* ── Refs ────────────────────────────────────────────────── */
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noticeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seekingRef = useRef(false);
  const isDraggingRef = useRef(false);
  const seekTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSeekTimeRef = useRef(0);
  const lastPointerTypeRef = useRef<'mouse' | 'touch' | 'pen'>('mouse');
  const showSpeedMenuRef = useRef(false);
  const showLangMenuRef = useRef(false);
  const videoUrlRef = useRef(resolvedVideoUrl);
  const hasStartedRef = useRef(false);
  const autoplayPendingRef = useRef(false);
  const proxyRetryCountRef = useRef(0);
  const pendingResumeTimeRef = useRef<number | null>(null);
  const deepLinkTargetRef = useRef<{ time: number; language: VideoLanguage | null; nonce: number } | null>(null);
  const languageSwitchRef = useRef<{ resumeTime: number; shouldPlay: boolean } | null>(null);
  const pendingLangToastRef = useRef<VideoLanguage | null>(null);
  const playbackRateRef = useRef(1);
  const maxWatchedTimeRef = useRef(initialMaxWatched);
  const lastMilestoneSentRef = useRef(0);

  const restrictForwardSeekRef = useRef(restrictForwardSeek);
  restrictForwardSeekRef.current = restrictForwardSeek;

  const activeLanguageRef = useRef(activeLanguage);
  activeLanguageRef.current = activeLanguage;

  const languageSourcesRef = useRef(languageSources);
  languageSourcesRef.current = languageSources;

  const onLanguageChangeRef = useRef(onLanguageChange);
  onLanguageChangeRef.current = onLanguageChange;

  const onProgressMilestoneRef = useRef(onProgressMilestone);
  onProgressMilestoneRef.current = onProgressMilestone;

  const onPlaybackTimeChangeRef = useRef(onPlaybackTimeChange);
  onPlaybackTimeChangeRef.current = onPlaybackTimeChange;

  const onSeekFeedbackRef = useRef(onSeekFeedback);
  onSeekFeedbackRef.current = onSeekFeedback;

  const onEndedRef = useRef(onEnded);
  onEndedRef.current = onEnded;

  /* ── State ───────────────────────────────────────────────── */
  const [retryNonce, setRetryNonce] = useState(0);
  const [hasError, setHasError] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [maxWatchedTime, setMaxWatchedTime] = useState(initialMaxWatched);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverX, setHoverX] = useState(0);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [showLangMenu, setShowLangMenu] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [hasStarted, setHasStarted] = useState(false);
  const [isTouchInteraction, setIsTouchInteraction] = useState(false);
  const [pipSupported, setPipSupported] = useState(false);
  const [playerNotice, setPlayerNotice] = useState<string | null>(null);

  const effectiveSrc = getStreamableUrl(resolvedVideoUrl);

  const showToastNotice = useCallback((message: string) => {
    setPlayerNotice(message);
    if (noticeTimeoutRef.current) clearTimeout(noticeTimeoutRef.current);
    noticeTimeoutRef.current = setTimeout(() => {
      setPlayerNotice(null);
    }, 2400);
  }, []);

  const updateSpeedMenu = useCallback((next: boolean | ((prev: boolean) => boolean)) => {
    setShowSpeedMenu((prev) => {
      const value = typeof next === 'function' ? next(prev) : next;
      showSpeedMenuRef.current = value;
      if (value) {
        showLangMenuRef.current = false;
        setShowLangMenu(false);
      }
      return value;
    });
  }, []);

  const updateLangMenu = useCallback((next: boolean | ((prev: boolean) => boolean)) => {
    setShowLangMenu((prev) => {
      const value = typeof next === 'function' ? next(prev) : next;
      showLangMenuRef.current = value;
      if (value) {
        showSpeedMenuRef.current = false;
        setShowSpeedMenu(false);
      }
      return value;
    });
  }, []);

  // Hydrate initialMaxWatched if parent finishes loading persisted progress after mount
  useEffect(() => {
    if (initialMaxWatched > maxWatchedTimeRef.current) {
      maxWatchedTimeRef.current = initialMaxWatched;
      setMaxWatchedTime(initialMaxWatched);
    }
  }, [initialMaxWatched]);

  const prevLessonKeyRef = useRef(resolvedLessonKey);
  const prevVideoUrlRef = useRef(resolvedVideoUrl);

  useEffect(() => {
    const lessonChanged = prevLessonKeyRef.current !== resolvedLessonKey;
    const urlChanged = prevVideoUrlRef.current !== resolvedVideoUrl;

    if (!lessonChanged && !urlChanged) {
      maxWatchedTimeRef.current = Math.max(maxWatchedTimeRef.current, initialMaxWatched);
      setMaxWatchedTime((prev) => Math.max(prev, initialMaxWatched));
      return;
    }

    prevLessonKeyRef.current = resolvedLessonKey;
    prevVideoUrlRef.current = resolvedVideoUrl;
    videoUrlRef.current = resolvedVideoUrl;
    proxyRetryCountRef.current = 0;
    seekingRef.current = false;
    setHasError(false);

    const activeDeepLink = deepLinkTargetRef.current;

    if (lessonChanged) {
      languageSwitchRef.current = null;
      pendingLangToastRef.current = null;
      autoplayPendingRef.current = false;
      maxWatchedTimeRef.current = initialMaxWatched;
      setMaxWatchedTime(initialMaxWatched);
      setIsPlaying(false);
      setDuration(0);
      setBuffered(0);
      setPlayerNotice(null);

      if (activeDeepLink) {
        pendingResumeTimeRef.current = activeDeepLink.time;
        hasStartedRef.current = true;
        setHasStarted(true);
        setCurrentTime(activeDeepLink.time);
        setIsLoading(true);
      } else {
        pendingResumeTimeRef.current = null;
        hasStartedRef.current = false;
        setHasStarted(false);
        setCurrentTime(0);
        setIsLoading(false);
        onPlaybackTimeChangeRef.current?.(0, 0);
      }
      return;
    }

    // Same chapter, language switched: preserve exact playback timestamp & play state
    // unless a deep-link seek target is active.
    const pendingSwitch = languageSwitchRef.current;
    languageSwitchRef.current = null;
    if (activeDeepLink) {
      pendingResumeTimeRef.current = activeDeepLink.time;
      autoplayPendingRef.current = false;
      hasStartedRef.current = true;
      setHasStarted(true);
      setCurrentTime(activeDeepLink.time);
      setIsLoading(true);
      return;
    }

    const resumeAt = pendingSwitch?.resumeTime ?? videoRef.current?.currentTime ?? 0;
    const shouldPlay = pendingSwitch?.shouldPlay ?? !Boolean(videoRef.current?.paused ?? true);

    pendingResumeTimeRef.current = resumeAt > 0.05 ? resumeAt : null;
    autoplayPendingRef.current = shouldPlay;
    const started = shouldPlay || resumeAt > 0.05;
    hasStartedRef.current = started;
    setHasStarted(started);
    setCurrentTime(resumeAt);
    setIsLoading(true);
  }, [resolvedVideoUrl, resolvedLessonKey, initialMaxWatched]);

  const prevRetryNonceRef = useRef(0);
  const prevSrcRef = useRef(effectiveSrc);

  useEffect(() => {
    const srcChanged = prevSrcRef.current !== effectiveSrc;
    const retried = retryNonce !== prevRetryNonceRef.current;
    if (srcChanged || retried) {
      prevSrcRef.current = effectiveSrc;
      prevRetryNonceRef.current = retryNonce;
      if (videoRef.current) {
        videoRef.current.load();
      }
    }
  }, [effectiveSrc, retryNonce]);

  useEffect(() => {
    if (typeof document !== 'undefined' && 'pictureInPictureEnabled' in document && document.pictureInPictureEnabled) {
      setPipSupported(true);
    }
    return () => {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
      if (seekTimeoutRef.current) clearTimeout(seekTimeoutRef.current);
      if (noticeTimeoutRef.current) clearTimeout(noticeTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (!seekRequest) return;
    const video = videoRef.current;
    if (!video || hasError) {
      const msg = 'Video is currently unavailable. Retry playback before jumping to a timestamp.';
      showToastNotice(msg);
      onSeekFeedbackRef.current?.({ status: 'unavailable', message: msg });
      return;
    }

    let target = Math.max(0, seekRequest.time);
    let clampedForSeek = false;
    if (restrictForwardSeekRef.current && target > maxWatchedTimeRef.current + 1.25) {
      target = Math.max(0, maxWatchedTimeRef.current);
      clampedForSeek = true;
    }

    const reqLang = seekRequest.language;
    deepLinkTargetRef.current = {
      time: target,
      language: reqLang ?? null,
      nonce: seekRequest.nonce,
    };
    hasStartedRef.current = true;
    setHasStarted(true);
    console.info('[VideoPlayer] Seek requested:', {
      time: target,
      language: reqLang ?? activeLanguageRef.current,
    });

    if (reqLang && reqLang !== activeLanguageRef.current) {
      const targetUrl = languageSourcesRef.current?.[reqLang];
      if (!targetUrl) {
        const langLabel = LANGUAGE_LABELS.find((l) => l.id === reqLang)?.label ?? reqLang.toUpperCase();
        const msg = `${langLabel} video track is not available for this lesson.`;
        showToastNotice(msg);
        onSeekFeedbackRef.current?.({ status: 'unavailable', message: msg });
        return;
      }
      languageSwitchRef.current = {
        resumeTime: target,
        shouldPlay: !video.paused,
      };
      pendingLangToastRef.current = reqLang;
      onLanguageChangeRef.current?.(reqLang);
      if (clampedForSeek) {
        const msg = 'Watch up to this point before skipping ahead';
        showToastNotice(msg);
        onSeekFeedbackRef.current?.({ status: 'clamped', message: msg });
      } else {
        onSeekFeedbackRef.current?.({
          status: 'seeked',
          message: `Switched to ${reqLang.toUpperCase()} at ${formatTime(target)}`,
        });
      }
      return;
    }

    if (!isFinite(video.duration) || video.duration <= 0) {
      pendingResumeTimeRef.current = target;
      const msg = clampedForSeek
        ? 'Watch up to this point before skipping ahead'
        : `Seeking to ${formatTime(target)} once video loads...`;
      showToastNotice(msg);
      onSeekFeedbackRef.current?.({
        status: clampedForSeek ? 'clamped' : 'seeked',
        message: msg,
      });
      return;
    }

    let clampedForDuration = false;
    if (target > video.duration) {
      target = video.duration;
      clampedForDuration = true;
    }

    hasStartedRef.current = true;
    setHasStarted(true);
    seekingRef.current = true;
    video.currentTime = target;
    setCurrentTime(target);
    onPlaybackTimeChangeRef.current?.(target, video.duration);

    if (clampedForSeek) {
      const msg = 'Watch up to this point before skipping ahead';
      showToastNotice(msg);
      onSeekFeedbackRef.current?.({ status: 'clamped', message: msg });
    } else if (clampedForDuration) {
      const msg = 'Timestamp exceeds video duration; jumped to the end.';
      showToastNotice(msg);
      onSeekFeedbackRef.current?.({ status: 'clamped', message: msg });
    } else {
      onSeekFeedbackRef.current?.({
        status: 'seeked',
        message: `Jumped to ${formatTime(target)}`,
      });
    }
  }, [seekRequest, hasError, showToastNotice]);

  /* ── Controls visibility ─────────────────────────────────── */
  const showControlsTemporarily = useCallback(() => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = setTimeout(() => {
      if (
        videoRef.current &&
        !videoRef.current.paused &&
        !isDraggingRef.current &&
        !showSpeedMenuRef.current &&
        !showLangMenuRef.current
      ) {
        setShowControls(false);
        updateSpeedMenu(false);
        updateLangMenu(false);
      }
    }, 3200);
  }, [updateSpeedMenu, updateLangMenu]);

  /* ── Video event handlers ────────────────────────────────── */
  useEffect(() => {
    const video = videoRef.current as WebkitHTMLVideoElement | null;
    if (!video) return;

    const onPlay = () => {
      setIsPlaying(true);
      showControlsTemporarily();
    };
    const onPause = () => {
      setIsPlaying(false);
      setShowControls(true);
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
      if (isFinite(video.duration) && video.duration > 0) {
        onProgressMilestoneRef.current?.(maxWatchedTimeRef.current, video.duration, false);
      }
    };
    const onTimeUpdate = () => {
      if (!seekingRef.current && !isDraggingRef.current && !video.seeking) {
        const nowTime = video.currentTime;
        setCurrentTime(nowTime);
        onPlaybackTimeChangeRef.current?.(nowTime, isFinite(video.duration) ? video.duration : 0);

        const delta = nowTime - maxWatchedTimeRef.current;
        if (delta > 0 && delta <= 3.0) {
          maxWatchedTimeRef.current = nowTime;
          setMaxWatchedTime(nowTime);
        }

        const nowMs = Date.now();
        if (isFinite(video.duration) && video.duration > 0 && nowMs - lastMilestoneSentRef.current >= 2000) {
          lastMilestoneSentRef.current = nowMs;
          onProgressMilestoneRef.current?.(maxWatchedTimeRef.current, video.duration, false);
        }
      }
    };
    const onLoadedMetadata = () => {
      setDuration(video.duration);
      setIsLoading(false);
      if (playbackRateRef.current !== 1) {
        video.playbackRate = playbackRateRef.current;
      }
      if (pendingLangToastRef.current) {
        const switchedLang =
          LANGUAGE_LABELS.find((l) => l.id === pendingLangToastRef.current)?.label ?? 'Selected language';
        pendingLangToastRef.current = null;
        showToastNotice(`Audio switched to ${switchedLang}`);
      }
      if (pendingResumeTimeRef.current !== null && isFinite(video.duration) && video.duration > 0) {
        const resumeAt = Math.max(0, Math.min(video.duration, pendingResumeTimeRef.current));
        pendingResumeTimeRef.current = null;
        seekingRef.current = true;
        setCurrentTime(resumeAt);
        video.currentTime = resumeAt;
        console.info('[VideoPlayer] Seek applied on loadedmetadata:', {
          requested: resumeAt,
          duration: video.duration,
        });
      }
    };
    const onDurationChange = () => {
      if (isFinite(video.duration) && video.duration > 0) {
        setDuration(video.duration);
      }
    };
    const onWaiting = () => setIsLoading(true);
    const onCanPlay = () => {
      setIsLoading(false);
      setHasError(false);
      if (pendingResumeTimeRef.current !== null && isFinite(video.duration) && video.duration > 0) {
        const resumeAt = Math.max(0, Math.min(video.duration, pendingResumeTimeRef.current));
        pendingResumeTimeRef.current = null;
        seekingRef.current = true;
        setCurrentTime(resumeAt);
        video.currentTime = resumeAt;
        console.info('[VideoPlayer] Seek applied on canplay:', { requested: resumeAt });
      }
      if (autoplayPendingRef.current) {
        autoplayPendingRef.current = false;
        video.play().catch(() => {
          setIsLoading(false);
        });
      }
    };
    const onPlaying = () => {
      proxyRetryCountRef.current = 0;
      setIsLoading(false);
      setHasError(false);
    };
    const onSeeking = () => {
      // Guardrail against native/PiP forward seeks past maxWatchedTime
      if (restrictForwardSeekRef.current && video.currentTime > maxWatchedTimeRef.current + 1.25) {
        const safeTime = Math.max(0, maxWatchedTimeRef.current);
        video.currentTime = safeTime;
        setCurrentTime(safeTime);
        seekingRef.current = false;
        setIsLoading(false);
        showToastNotice('Watch up to this point before skipping ahead');
        return;
      }
      setIsLoading(true);
      seekingRef.current = true;
    };
    const onSeeked = () => {
      setIsLoading(false);
      seekingRef.current = false;
      pendingResumeTimeRef.current = null;
      deepLinkTargetRef.current = null;
      setCurrentTime(video.currentTime);
      console.info('[VideoPlayer] Seek completed:', { currentTime: video.currentTime });
      onPlaybackTimeChangeRef.current?.(
        video.currentTime,
        isFinite(video.duration) ? video.duration : 0,
      );
      if (seekTimeoutRef.current) {
        clearTimeout(seekTimeoutRef.current);
        seekTimeoutRef.current = null;
      }
    };
    const onProgress = () => {
      if (video.buffered.length > 0) {
        setBuffered(video.buffered.end(video.buffered.length - 1));
      }
    };
    const onEnding = () => {
      setIsPlaying(false);
      setShowControls(true);
      if (isFinite(video.duration) && video.duration > 0) {
        maxWatchedTimeRef.current = video.duration;
        setMaxWatchedTime(video.duration);
        onProgressMilestoneRef.current?.(video.duration, video.duration, true);
      }
      onEndedRef.current?.();
    };
    const onVolumeChange = () => {
      setVolume(video.volume);
      setIsMuted(video.muted);
    };
    const onError = () => {
      console.error('[VideoPlayer] Video error:', video.error);
      const resumeAt = pendingResumeTimeRef.current ?? (video.currentTime > 0 ? video.currentTime : null);

      // 1 automatic proxy retry preserving timestamp
      if (isAzureBlobUrl(videoUrlRef.current) && proxyRetryCountRef.current < 1) {
        proxyRetryCountRef.current += 1;
        pendingResumeTimeRef.current = resumeAt;
        seekingRef.current = false;
        setHasError(false);
        setIsLoading(true);
        if (hasStartedRef.current) {
          autoplayPendingRef.current = true;
        }
        setRetryNonce((n) => n + 1);
        return;
      }

      // If a non-English language track failed (e.g. folder not uploaded yet), fall back cleanly to English
      if (activeLanguageRef.current !== 'en' && languageSourcesRef.current?.en) {
        const failedLangLabel =
          LANGUAGE_LABELS.find((l) => l.id === activeLanguageRef.current)?.label ?? 'Selected language';
        pendingLangToastRef.current = null;
        languageSwitchRef.current = {
          resumeTime: resumeAt ?? 0,
          shouldPlay: hasStartedRef.current,
        };
        seekingRef.current = false;
        setHasError(false);
        setIsLoading(true);
        showToastNotice(`${failedLangLabel} video track pending upload. Resumed in English.`);
        onLanguageChangeRef.current?.('en');
        return;
      }

      pendingResumeTimeRef.current = resumeAt;
      autoplayPendingRef.current = false;
      setHasError(true);
      setIsLoading(false);
      setShowControls(true);
      seekingRef.current = false;
    };
    const onWebkitBeginFs = () => setIsFullscreen(true);
    const onWebkitEndFs = () => setIsFullscreen(false);

    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('durationchange', onDurationChange);
    video.addEventListener('loadedmetadata', onLoadedMetadata);
    video.addEventListener('waiting', onWaiting);
    video.addEventListener('canplay', onCanPlay);
    video.addEventListener('playing', onPlaying);
    video.addEventListener('seeking', onSeeking);
    video.addEventListener('seeked', onSeeked);
    video.addEventListener('progress', onProgress);
    video.addEventListener('ended', onEnding);
    video.addEventListener('volumechange', onVolumeChange);
    video.addEventListener('error', onError);
    video.addEventListener('webkitbeginfullscreen', onWebkitBeginFs);
    video.addEventListener('webkitendfullscreen', onWebkitEndFs);

    if (video.readyState >= 1 && isFinite(video.duration) && video.duration > 0) {
      setDuration(video.duration);
      setIsLoading(false);
    }
    if (video.buffered.length > 0) {
      setBuffered(video.buffered.end(video.buffered.length - 1));
    }
    if (video.error) {
      onError();
    }

    return () => {
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('durationchange', onDurationChange);
      video.removeEventListener('loadedmetadata', onLoadedMetadata);
      video.removeEventListener('waiting', onWaiting);
      video.removeEventListener('canplay', onCanPlay);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('seeking', onSeeking);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('progress', onProgress);
      video.removeEventListener('ended', onEnding);
      video.removeEventListener('volumechange', onVolumeChange);
      video.removeEventListener('error', onError);
      video.removeEventListener('webkitbeginfullscreen', onWebkitBeginFs);
      video.removeEventListener('webkitendfullscreen', onWebkitEndFs);
    };
  }, [showControlsTemporarily, showToastNotice]);

  /* ── Fullscreen listener ─────────────────────────────────── */
  useEffect(() => {
    const doc = document as Document & { webkitFullscreenElement?: Element | null };
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  /* ── Seek to a specific time (with forward guardrail) ────── */
  const getMaxAllowedTime = useCallback((dur: number, currentVideoTime: number) => {
    if (!restrictForwardSeekRef.current) return dur;
    return Math.min(dur, Math.max(maxWatchedTimeRef.current, currentVideoTime));
  }, []);

  const seekTo = useCallback(
    (time: number) => {
      const video = videoRef.current;
      if (!video) return;

      const dur = video.duration;
      if (!isFinite(dur) || dur <= 0) {
        seekingRef.current = false;
        return;
      }

      const maxAllowed = getMaxAllowedTime(dur, video.currentTime);
      let clampedTime = Math.max(0, Math.min(dur, time));

      if (restrictForwardSeekRef.current && time > maxAllowed + 0.5) {
        clampedTime = Math.max(0, maxAllowed);
        showToastNotice('Complete watching up to this point before skipping ahead');
      } else if (restrictForwardSeekRef.current) {
        clampedTime = Math.min(clampedTime, maxAllowed);
      }

      setCurrentTime(clampedTime);
      if (Math.abs(video.currentTime - clampedTime) < 0.05 && video.readyState >= 1) {
        seekingRef.current = false;
        setIsLoading(false);
        return;
      }

      pendingResumeTimeRef.current = clampedTime;
      seekingRef.current = true;
      video.currentTime = clampedTime;

      if (seekTimeoutRef.current) clearTimeout(seekTimeoutRef.current);
      seekTimeoutRef.current = setTimeout(() => {
        if (seekingRef.current && !video.seeking) {
          seekingRef.current = false;
          setIsLoading(false);
        }
      }, 1200);
    },
    [getMaxAllowedTime, showToastNotice],
  );

  const toggleFullscreen = useCallback(async () => {
    const doc = document as Document & {
      webkitExitFullscreen?: () => Promise<void> | void;
      webkitFullscreenElement?: Element | null;
    };
    const container = containerRef.current as WebkitHTMLDivElement | null;
    const video = videoRef.current as WebkitHTMLVideoElement | null;
    if (!container && !video) return;

    try {
      if (document.fullscreenElement || doc.webkitFullscreenElement) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } else if (container?.requestFullscreen) {
        await container.requestFullscreen();
      } else if (container?.webkitRequestFullscreen) {
        await container.webkitRequestFullscreen();
      } else if (video?.webkitEnterFullscreen) {
        video.webkitEnterFullscreen();
      }
    } catch {
      try {
        video?.webkitEnterFullscreen?.();
      } catch {}
    }
  }, []);

  /* ── Actions ─────────────────────────────────────────────── */
  const retryStream = useCallback(() => {
    proxyRetryCountRef.current = 0;
    hasStartedRef.current = true;
    autoplayPendingRef.current = true;
    seekingRef.current = false;
    setHasError(false);
    setHasStarted(true);
    setIsLoading(true);
    setRetryNonce((n) => n + 1);
  }, []);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (hasError || video.error) {
      retryStream();
      return;
    }
    if (!hasStarted) {
      hasStartedRef.current = true;
      setHasStarted(true);
    }
    if (video.paused) {
      setIsLoading(video.readyState < 3);
      video.play().catch(() => {
        setIsLoading(false);
      });
    } else {
      video.pause();
    }
  }, [hasError, hasStarted, retryStream]);

  const handleSelectLanguage = (lang: VideoLanguage) => {
    updateLangMenu(false);
    if (lang === activeLanguage) return;

    const video = videoRef.current;
    const resumeTime = video ? video.currentTime : currentTime;
    const shouldPlay = Boolean(video && !video.paused);

    languageSwitchRef.current = { resumeTime, shouldPlay };
    pendingLangToastRef.current = lang;
    onLanguageChange?.(lang);
    showControlsTemporarily();
  };

  /* ── Keyboard shortcuts ──────────────────────────────────── */
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const video = videoRef.current;
      if (!video) return;
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return;

      switch (e.key) {
        case ' ':
        case 'k':
          e.preventDefault();
          togglePlay();
          showControlsTemporarily();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          seekTo(Math.max(0, video.currentTime - 10));
          showControlsTemporarily();
          break;
        case 'ArrowRight': {
          e.preventDefault();
          const dur = video.duration || 0;
          const maxAllowed = getMaxAllowedTime(dur, video.currentTime);
          if (restrictForwardSeekRef.current && video.currentTime >= maxAllowed - 0.15) {
            showToastNotice('Fast-forward is disabled until you watch this section');
          } else {
            seekTo(Math.min(maxAllowed, video.currentTime + 10));
          }
          showControlsTemporarily();
          break;
        }
        case 'ArrowUp':
          e.preventDefault();
          video.volume = Math.min(1, video.volume + 0.1);
          showControlsTemporarily();
          break;
        case 'ArrowDown':
          e.preventDefault();
          video.volume = Math.max(0, video.volume - 0.1);
          showControlsTemporarily();
          break;
        case 'm':
          e.preventDefault();
          video.muted = !video.muted;
          showControlsTemporarily();
          break;
        case 'f':
          e.preventDefault();
          void toggleFullscreen();
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [getMaxAllowedTime, seekTo, showControlsTemporarily, showToastNotice, toggleFullscreen, togglePlay]);

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    showControlsTemporarily();
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video) return;
    const v = parseFloat(e.target.value);
    video.volume = v;
    video.muted = v === 0;
  };

  const togglePiP = async () => {
    const video = videoRef.current;
    if (!video || !pipSupported) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if ('requestPictureInPicture' in video) {
        await video.requestPictureInPicture();
      }
    } catch {}
  };

  const handleSpeedChange = (rate: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = rate;
    playbackRateRef.current = rate;
    setPlaybackRate(rate);
    updateSpeedMenu(false);
    showControlsTemporarily();
  };

  const skip = (seconds: number) => {
    const video = videoRef.current;
    if (!video) return;
    if (seconds > 0 && restrictForwardSeekRef.current) {
      showToastNotice('Fast-forward is disabled until you watch this section');
      return;
    }
    seekTo(video.currentTime + seconds);
    showControlsTemporarily();
  };

  /* ── Progress bar — time calculation ───────────────────── */
  const getTimeFromClientX = useCallback((clientX: number): number => {
    const bar = progressRef.current;
    if (!bar) return 0;
    const rect = bar.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    const fraction = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const video = videoRef.current;
    const dur = video?.duration;
    if (!dur || !isFinite(dur) || dur <= 0) return 0;
    return fraction * dur;
  }, []);

  /* ── Progress bar — pointer handlers (click + scrub) ───── */
  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      e.stopPropagation();

      const video = videoRef.current;
      const dur = video?.duration;
      if (!video || !dur || !isFinite(dur) || dur <= 0) {
        showControlsTemporarily();
        return;
      }

      isDraggingRef.current = true;
      setIsDragging(true);
      seekingRef.current = true;

      const bar = progressRef.current;
      if (bar && 'setPointerCapture' in bar) {
        try {
          bar.setPointerCapture(e.pointerId);
        } catch {}
      }

      const rawT = getTimeFromClientX(e.clientX);
      const maxAllowed = getMaxAllowedTime(dur, video.currentTime);
      const clampedT = restrictForwardSeekRef.current ? Math.min(rawT, maxAllowed) : rawT;
      if (restrictForwardSeekRef.current && rawT > maxAllowed + 0.5) {
        showToastNotice('Complete watching up to this point before skipping ahead');
      }
      setCurrentTime(clampedT);
      showControlsTemporarily();
    },
    [getMaxAllowedTime, getTimeFromClientX, showControlsTemporarily, showToastNotice],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const bar = progressRef.current;
      if (!bar) return;
      const rect = bar.getBoundingClientRect();
      const video = videoRef.current;
      const dur = video?.duration;

      if (rect.width > 0 && (e.pointerType === 'mouse' || isDraggingRef.current)) {
        const fraction = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        if (dur && isFinite(dur) && dur > 0) {
          setHoverTime(fraction * dur);
        }
        setHoverX(Math.max(0, Math.min(rect.width, e.clientX - rect.left)));
      }

      if (isDraggingRef.current && video && dur && isFinite(dur) && dur > 0) {
        const rawT = getTimeFromClientX(e.clientX);
        const maxAllowed = getMaxAllowedTime(dur, video.currentTime);
        setCurrentTime(restrictForwardSeekRef.current ? Math.min(rawT, maxAllowed) : rawT);
      }
    },
    [getMaxAllowedTime, getTimeFromClientX],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isDraggingRef.current) return;
      e.preventDefault();
      e.stopPropagation();

      isDraggingRef.current = false;
      setIsDragging(false);
      setHoverTime(null);

      const bar = progressRef.current;
      if (bar && 'releasePointerCapture' in bar) {
        try {
          bar.releasePointerCapture(e.pointerId);
        } catch {}
      }

      const finalTime = getTimeFromClientX(e.clientX);
      lastSeekTimeRef.current = Date.now();
      seekTo(finalTime);
      showControlsTemporarily();
    },
    [getTimeFromClientX, seekTo, showControlsTemporarily],
  );

  const handleClickSeek = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (Date.now() - lastSeekTimeRef.current < 300) return;
      e.stopPropagation();
      const time = getTimeFromClientX(e.clientX);
      seekTo(time);
      showControlsTemporarily();
    },
    [getTimeFromClientX, seekTo, showControlsTemporarily],
  );

  const handleProgressKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const video = videoRef.current;
      if (!video || !video.duration) return;
      const dur = video.duration;
      const maxAllowed = getMaxAllowedTime(dur, video.currentTime);

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        seekTo(Math.max(0, video.currentTime - 5));
        showControlsTemporarily();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (restrictForwardSeekRef.current && video.currentTime >= maxAllowed - 0.15) {
          showToastNotice('Fast-forward is disabled until you watch this section');
        } else {
          seekTo(Math.min(maxAllowed, video.currentTime + 5));
        }
        showControlsTemporarily();
      } else if (e.key === 'Home') {
        e.preventDefault();
        seekTo(0);
        showControlsTemporarily();
      } else if (e.key === 'End') {
        e.preventDefault();
        seekTo(maxAllowed);
        showControlsTemporarily();
      }
    },
    [getMaxAllowedTime, seekTo, showControlsTemporarily, showToastNotice],
  );

  const handlePointerCancel = useCallback(() => {
    setHoverTime(null);
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setIsDragging(false);
    seekingRef.current = false;
    const video = videoRef.current;
    if (video) setCurrentTime(video.currentTime);
  }, []);

  /* ── Derived values ──────────────────────────────────────── */
  const videoDuration = duration > 0 ? duration : 0;
  const progress = videoDuration > 0 ? (currentTime / videoDuration) * 100 : 0;
  const maxWatchedPct =
    videoDuration > 0
      ? Math.min(100, (Math.max(maxWatchedTime, currentTime) / videoDuration) * 100)
      : 0;
  const bufferProgress = videoDuration > 0 ? (buffered / videoDuration) * 100 : 0;
  const activeLangMeta =
    LANGUAGE_LABELS.find((l) => l.id === activeLanguage) ?? LANGUAGE_LABELS[0];
  const isHoverBeyondLock =
    restrictForwardSeek &&
    hoverTime !== null &&
    hoverTime > Math.max(maxWatchedTime, currentTime) + 0.5;

  return (
    <div
      ref={containerRef}
      className={`group relative overflow-hidden ${
        edgeToEdgeMobile
          ? isFullscreen
            ? 'rounded-none'
            : 'rounded-none sm:rounded-xl [@media(max-height:520px)_and_(orientation:landscape)]:mx-auto [@media(max-height:520px)_and_(orientation:landscape)]:w-full [@media(max-height:520px)_and_(orientation:landscape)]:max-w-[calc((100dvh-7rem)*16/9)] [@media(max-height:520px)_and_(orientation:landscape)]:rounded-xl'
          : 'rounded-xl'
      } bg-[#0D0E11] border border-slate-800 shadow-sm select-none ${className}`}
      onPointerDown={(e) => {
        if (e.pointerType === 'touch' || e.pointerType === 'pen') {
          lastPointerTypeRef.current = e.pointerType;
          setIsTouchInteraction(true);
        } else {
          lastPointerTypeRef.current = 'mouse';
          setIsTouchInteraction(false);
        }
      }}
      onPointerMove={(e) => {
        if (e.pointerType === 'mouse') {
          lastPointerTypeRef.current = 'mouse';
          setIsTouchInteraction(false);
          showControlsTemporarily();
        }
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse' && isPlaying) {
          setShowControls(false);
          updateSpeedMenu(false);
          updateLangMenu(false);
        }
      }}
      onClick={() => {
        updateSpeedMenu(false);
        updateLangMenu(false);
      }}
    >
      {/* ── Video Element ──────────────────────────────────── */}
      <video
        ref={videoRef}
        className={`block w-full cursor-pointer bg-black ${
          isFullscreen
            ? 'h-full max-h-full'
            : `aspect-video ${
                edgeToEdgeMobile
                  ? '[@media(max-height:520px)_and_(orientation:landscape)]:max-h-[calc(100dvh-7rem)]'
                  : ''
              }`
        }`}
        preload="metadata"
        playsInline
        suppressHydrationWarning
        src={effectiveSrc}
        onClick={(e) => {
          e.stopPropagation();
          if (showSpeedMenu || showLangMenu) {
            updateSpeedMenu(false);
            updateLangMenu(false);
            return;
          }
          if (lastPointerTypeRef.current !== 'mouse') {
            if (!hasStarted) {
              togglePlay();
            } else if (showControls) {
              setShowControls(false);
              if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
            } else {
              showControlsTemporarily();
            }
          } else {
            togglePlay();
          }
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (lastPointerTypeRef.current === 'mouse') {
            void toggleFullscreen();
          }
        }}
      />

      {/* ── Initial Metadata / Buffering Shimmer Canvas ────── */}
      {!hasError && (videoDuration === 0 || (isLoading && hasStarted)) && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-[5] shimmer-dark transition-opacity duration-200 ${
            videoDuration === 0 ? 'opacity-90' : 'opacity-45'
          }`}
        />
      )}

      {/* ── Guardrail / Fallback Notice Toast ──────────────── */}
      {playerNotice && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute top-12 left-1/2 z-30 -translate-x-1/2 flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#14161A]/85 px-3 py-1.5 text-[11px] font-medium text-white shadow-sm backdrop-blur-md whitespace-nowrap animate-panel-enter"
        >
          <Lock className="h-3 w-3 text-[#C81E2B]" strokeWidth={1.5} />
          <span>{playerNotice}</span>
        </div>
      )}

      {/* ── Big Play Button (before first play) ────────────── */}
      {!hasStarted && !isPlaying && !hasError && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            togglePlay();
          }}
          className="absolute inset-0 z-20 flex items-center justify-center pb-8 sm:pb-0 bg-black/30 transition-colors hover:bg-black/20"
          aria-label="Play video"
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#C81E2B] text-white transition-transform hover:scale-105 active:scale-95">
            <Play className="h-7 w-7 ml-0.5" fill="white" />
          </div>
        </button>
      )}

      {/* ── Stream Error Overlay with One-Click Retry ──────── */}
      {hasError && (
        <div
          role="alert"
          className="absolute inset-0 z-20 flex items-center justify-center bg-black/80 px-4 pb-10 sm:pb-0"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="max-w-sm rounded-xl border border-white/15 bg-[#14161A] p-5 text-center text-white">
            <AlertCircle className="mx-auto h-6 w-6 text-[#C81E2B]" strokeWidth={1.5} />
            <p className="mt-2 text-xs sm:text-sm font-semibold">Unable to stream lesson video</p>
            <p className="mt-1 text-[11px] text-white/70 leading-relaxed">
              The connection timed out or was interrupted. Check your network access and try again.
            </p>
            <button
              type="button"
              onClick={retryStream}
              className="mt-3 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#C81E2B] px-4 text-xs font-medium text-white transition-colors hover:bg-[#A81824]"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Retry video</span>
            </button>
          </div>
        </div>
      )}

      {/* ── Touch Center Transport Overlay ─────────────────── */}
      {isTouchInteraction && hasStarted && showControls && !showSpeedMenu && !showLangMenu && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center pb-10 sm:pb-0 gap-6">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              skip(-10);
            }}
            className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-white border border-white/15 backdrop-blur-md active:scale-95 transition-transform"
            aria-label="Rewind 10 seconds"
          >
            <SkipBack className="h-5 w-5" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              togglePlay();
              showControlsTemporarily();
            }}
            className="pointer-events-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#C81E2B] text-white active:scale-95 transition-transform"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isLoading ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : isPlaying ? (
              <Pause className="h-6 w-6" fill="currentColor" />
            ) : (
              <Play className="h-6 w-6 ml-0.5" fill="currentColor" />
            )}
          </button>

          {!restrictForwardSeek && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                skip(10);
              }}
              className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-white border border-white/15 backdrop-blur-md active:scale-95 transition-transform"
              aria-label="Skip forward 10 seconds"
            >
              <SkipForward className="h-5 w-5" strokeWidth={1.5} />
            </button>
          )}
        </div>
      )}

      {/* ── Loading Buffering Pill ─────────────────────────── */}
      {isLoading && hasStarted && !(isTouchInteraction && showControls) && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div className="flex items-center gap-2 rounded-full border border-white/15 bg-[#14161A]/80 px-3.5 py-2 text-xs font-medium text-white/90 backdrop-blur-md shadow-sm animate-panel-enter">
            <Loader2 className="h-4 w-4 text-[#C81E2B] animate-spin" />
            <span>Buffering stream</span>
          </div>
        </div>
      )}

      {/* ── Top Gradient + Title ───────────────────────────── */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 z-10 transition-opacity duration-200 ${
          showControls ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="bg-gradient-to-b from-black/75 via-black/30 to-transparent px-3 pb-6 pt-2.5 sm:px-4 sm:pb-10 sm:pt-3.5">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <img
                src="/acqe-logo.png"
                alt="Accurate Academy"
                width={24}
                height={24}
                className="h-6 w-6 shrink-0 object-contain"
              />
              <div className="min-w-0">
                <div className="truncate text-[10px] font-medium text-white/65">{courseTitle}</div>
                <div className="truncate text-xs font-medium text-white/95 leading-tight">
                  {unitLabel} · {title}
                </div>
              </div>
            </div>
            {restrictForwardSeek && (
              <span className="hidden sm:inline-flex items-center gap-1 rounded-md border border-white/15 bg-black/45 px-2 py-0.5 text-[10px] font-medium text-white/85 backdrop-blur-md shrink-0">
                <Lock className="h-2.5 w-2.5" strokeWidth={1.5} /> Sequential mode
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── Bottom Controls ────────────────────────────────── */}
      <div
        data-controls
        className={`pointer-events-none absolute inset-x-0 bottom-0 z-30 transition-opacity duration-200 ${
          showControls ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="pointer-events-none bg-gradient-to-t from-black/95 via-black/65 to-transparent px-2.5 pb-2 pt-5 sm:px-4 sm:pb-3 sm:pt-8">
          {/* Progress Bar */}
          <div
            ref={progressRef}
            role="slider"
            aria-label="Video timeline"
            aria-valuemin={0}
            aria-valuemax={videoDuration}
            aria-valuenow={currentTime}
            tabIndex={0}
            className={`group/progress relative mb-1 sm:mb-2.5 cursor-pointer py-2 touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 rounded ${
              showControls ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            onLostPointerCapture={handlePointerCancel}
            onClick={handleClickSeek}
            onKeyDown={handleProgressKeyDown}
            onMouseLeave={() => {
              if (!isDraggingRef.current) setHoverTime(null);
            }}
          >
            {/* Visual track */}
            <div className="relative h-[5px] rounded-full bg-white/15 transition-[height] group-hover/progress:h-[7px]">
              {/* Buffer */}
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-white/15"
                style={{ width: `${Math.min(bufferProgress, 100)}%` }}
              />
              {/* Unlocked / Watched Range */}
              {restrictForwardSeek && (
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-white/35"
                  style={{ width: `${Math.min(maxWatchedPct, 100)}%` }}
                />
              )}
              {/* Played */}
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-[#C81E2B]"
                style={{
                  width: `${Math.min(progress, 100)}%`,
                  transition: isDragging ? 'none' : 'width 100ms linear',
                }}
              >
                <div
                  className={`absolute -right-[6px] top-1/2 -translate-y-1/2 h-[12px] w-[12px] rounded-full bg-[#C81E2B] ring-2 ring-white transition-transform ${
                    isDragging
                      ? 'scale-110'
                      : isTouchInteraction
                      ? 'scale-100'
                      : 'scale-100 sm:scale-0 sm:group-hover/progress:scale-100'
                  }`}
                />
              </div>
            </div>

            {hoverTime !== null && (
              <div
                className="absolute -top-6 -translate-x-1/2 rounded-md border border-white/10 bg-[#14161A]/90 px-2 py-0.5 text-[10px] font-mono font-medium text-white backdrop-blur-md pointer-events-none flex items-center gap-1 whitespace-nowrap"
                style={{ left: `${hoverX}px` }}
              >
                {isHoverBeyondLock && <Lock className="h-2.5 w-2.5 text-[#C81E2B]" />}
                <span>{formatTime(hoverTime)}</span>
              </div>
            )}
          </div>

          {/* Control Row */}
          <div className={`flex items-center justify-between gap-1 sm:gap-2 ${showControls ? 'pointer-events-auto' : 'pointer-events-none'}`}>
            {/* Left: Play, Rewind, Volume, Time */}
            <div className="flex min-w-0 items-center gap-0.5 sm:gap-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  togglePlay();
                }}
                className="flex min-h-[40px] min-w-[38px] sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-white/95 hover:text-white hover:bg-white/10 transition-colors"
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4" fill="currentColor" />
                ) : (
                  <Play className="h-4 w-4 ml-0.5" fill="currentColor" />
                )}
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  skip(-10);
                }}
                className="flex min-h-[40px] min-w-[36px] sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Rewind 10 seconds"
                title="Rewind 10s"
              >
                <SkipBack className="h-4 w-4" strokeWidth={1.5} />
              </button>

              {!restrictForwardSeek && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    skip(10);
                  }}
                  className="flex min-h-[40px] min-w-[36px] sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                  aria-label="Skip forward 10 seconds"
                >
                  <SkipForward className="h-4 w-4" strokeWidth={1.5} />
                </button>
              )}

              {/* Volume */}
              <div className="flex items-center gap-1 group/vol">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleMute();
                  }}
                  className="flex min-h-[40px] min-w-[36px] sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                  aria-label={isMuted ? 'Unmute' : 'Mute'}
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="h-4 w-4" strokeWidth={1.5} />
                  ) : (
                    <Volume2 className="h-4 w-4" strokeWidth={1.5} />
                  )}
                </button>
                <div className="hidden sm:block w-0 overflow-hidden opacity-0 transition-[width,opacity] duration-150 ease-precision group-hover/vol:w-[68px] group-hover/vol:opacity-100">
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={isMuted ? 0 : volume}
                    onChange={handleVolumeChange}
                    onClick={(e) => e.stopPropagation()}
                    aria-label="Volume"
                    className="h-1 w-full cursor-pointer appearance-none rounded-full bg-white/25 accent-[#C81E2B]"
                  />
                </div>
              </div>

              {/* Time */}
              <span className="ml-1 sm:ml-2 shrink-0 whitespace-nowrap text-[10px] sm:text-[11px] font-mono font-medium text-white/80 tabular-nums">
                {formatTime(currentTime)}
                <span className="text-white/35 mx-0.5 sm:mx-1">/</span>
                {formatTime(videoDuration)}
              </span>
            </div>

            {/* Right: Language (EN/KN/MR), Speed, PiP, Fullscreen */}
            <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
              {/* Language Switcher inside player */}
              {languageSources && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      updateLangMenu((prev) => !prev);
                      showControlsTemporarily();
                    }}
                    className={`flex min-h-[40px] sm:min-h-0 sm:h-8 items-center gap-1.5 rounded-lg px-2 sm:px-2.5 text-[11px] font-medium transition-colors ${
                      activeLanguage !== 'en'
                        ? 'bg-[#C81E2B]/25 text-white'
                        : 'text-white/85 hover:text-white hover:bg-white/10'
                    }`}
                    aria-label="Video language"
                    aria-expanded={showLangMenu}
                  >
                    <Globe className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>{activeLangMeta.short}</span>
                  </button>

                  {showLangMenu && (
                    <div className="absolute bottom-full right-0 mb-2 min-w-[144px] rounded-lg border border-white/15 bg-[#14161A]/88 p-1.5 shadow-lg backdrop-blur-md animate-panel-enter">
                      <div className="px-2 py-1 text-[10px] font-medium text-white/50">
                        Audio language
                      </div>
                      {LANGUAGE_LABELS.map((lang) => {
                        const isSelected = activeLanguage === lang.id;
                        return (
                          <button
                            key={lang.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectLanguage(lang.id);
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                              isSelected
                                ? 'bg-[#C81E2B] text-white'
                                : 'text-white/85 hover:bg-white/10'
                            }`}
                          >
                            <span>{lang.label}</span>
                            {isSelected && <Check className="h-3.5 w-3.5" strokeWidth={1.75} />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Playback Speed */}
              <div className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    updateSpeedMenu((prev) => !prev);
                    showControlsTemporarily();
                  }}
                  className={`flex min-h-[40px] sm:min-h-0 sm:h-8 items-center justify-center rounded-lg px-2 text-[11px] font-medium transition-colors tabular-nums ${
                    playbackRate !== 1
                      ? 'bg-[#C81E2B]/25 text-white'
                      : 'text-white/80 hover:text-white hover:bg-white/10'
                  }`}
                  aria-label="Playback speed"
                  aria-expanded={showSpeedMenu}
                >
                  {playbackRate}x
                </button>
                {showSpeedMenu && (
                  <div className="absolute bottom-full right-0 mb-2 min-w-[116px] rounded-lg border border-white/15 bg-[#14161A]/88 p-1.5 shadow-lg backdrop-blur-md animate-panel-enter">
                    {PLAYBACK_RATES.map((rate) => (
                      <button
                        type="button"
                        key={rate}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSpeedChange(rate);
                        }}
                        className={`flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors tabular-nums ${
                          playbackRate === rate
                            ? 'bg-[#C81E2B] text-white'
                            : 'text-white/85 hover:bg-white/10'
                        }`}
                      >
                        <span>{rate}x</span>
                        {rate === 1 && <span className="text-[10px] text-white/50">Normal</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Picture in Picture */}
              {pipSupported && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void togglePiP();
                  }}
                  className="flex min-h-[40px] min-w-[36px] sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                  aria-label="Picture in Picture"
                >
                  <PictureInPicture2 className="h-4 w-4" strokeWidth={1.5} />
                </button>
              )}

              {/* Fullscreen */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void toggleFullscreen();
                }}
                className="flex min-h-[40px] min-w-[38px] sm:min-h-0 sm:min-w-0 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              >
                {isFullscreen ? (
                  <Minimize className="h-4 w-4" strokeWidth={1.5} />
                ) : (
                  <Maximize className="h-4 w-4" strokeWidth={1.5} />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
