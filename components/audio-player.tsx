'use client';

import { useEffect, useRef } from 'react';
import { usePlayerStore } from '@/lib/player-store';

export function AudioEngine() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const loadedUrlRef = useRef<string | null>(null);
  const track = usePlayerStore((state) => state.currentTrack);
  const isPlaying = usePlayerStore((state) => state.isPlaying);
  const volume = usePlayerStore((state) => state.volume);
  const currentTime = usePlayerStore((state) => state.currentTime);
  const repeatMode = usePlayerStore((state) => state.repeatMode);
  const sleepEndAt = usePlayerStore((state) => state.sleepEndAt);
  const { setPlaying, next, previous, seek, setProgress, addListen, setSleepTimer } =
    usePlayerStore();

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!track) {
      audio.pause();
      audio.removeAttribute('src');
      loadedUrlRef.current = null;
      return;
    }
    if (loadedUrlRef.current !== track.url) {
      loadedUrlRef.current = track.url;
      audio.src = track.url;
      audio.load();
    }
    if (isPlaying) {
      void audio.play().catch(() => setPlaying(false));
    } else {
      audio.pause();
    }
  }, [track, isPlaying, setPlaying]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !track || !Number.isFinite(currentTime)) return;
    if (Math.abs(audio.currentTime - currentTime) > 0.35) {
      audio.currentTime = currentTime;
    }
  }, [currentTime, track]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
  }, [volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const syncProgress = () =>
      setProgress(audio.currentTime, Number.isFinite(audio.duration) ? audio.duration : 0);
    const onEnded = () => {
      if (repeatMode === 'one') {
        audio.currentTime = 0;
        void audio.play().catch(() => setPlaying(false));
      } else {
        next();
      }
    };
    const onError = () => setPlaying(false);
    audio.addEventListener('timeupdate', syncProgress);
    audio.addEventListener('loadedmetadata', syncProgress);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    return () => {
      audio.removeEventListener('timeupdate', syncProgress);
      audio.removeEventListener('loadedmetadata', syncProgress);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [next, repeatMode, setPlaying, setProgress]);

  useEffect(() => {
    if (!('mediaSession' in navigator) || !track) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: track.album || 'Phumtify',
      artwork: track.coverUrl ? [{ src: track.coverUrl }] : [],
    });
    const setHandler = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null,
    ) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Ignore unsupported MediaSession actions
      }
    };
    setHandler('play', () => setPlaying(true));
    setHandler('pause', () => setPlaying(false));
    setHandler('nexttrack', next);
    setHandler('previoustrack', previous);
    setHandler('seekto', (details) => {
      if (typeof details.seekTime === 'number') {
        seek(details.seekTime);
      }
    });
  }, [track, next, previous, seek, setPlaying]);

  useEffect(() => {
    if (!isPlaying || !track) return;
    const timer = window.setInterval(() => addListen(track.id, 1), 1000);
    return () => window.clearInterval(timer);
  }, [isPlaying, track, addListen]);

  useEffect(() => {
    if (!sleepEndAt) return;
    const check = () => {
      if (Date.now() >= sleepEndAt) {
        setPlaying(false);
        setSleepTimer(null);
      }
    };
    check();
    const timer = window.setInterval(check, 1000);
    return () => window.clearInterval(timer);
  }, [sleepEndAt, setPlaying, setSleepTimer]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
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

      const state = usePlayerStore.getState();
      if (e.code === 'Space') {
        if (!state.currentTrack) return;
        e.preventDefault();
        state.togglePlay();
      } else if (e.key === 'ArrowRight') {
        if (!state.currentTrack) return;
        e.preventDefault();
        state.seek(Math.min(state.duration || 0, state.currentTime + 5));
      } else if (e.key === 'ArrowLeft') {
        if (!state.currentTrack) return;
        e.preventDefault();
        state.seek(Math.max(0, state.currentTime - 5));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        state.setVolume(state.volume + 0.05);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        state.setVolume(state.volume - 0.05);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return <audio ref={audioRef} preload="metadata" aria-hidden="true" />;
}
