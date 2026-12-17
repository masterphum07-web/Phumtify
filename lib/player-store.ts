import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type RepeatMode = 'off' | 'all' | 'one';

export type Track = {
  id: string;
  title: string;
  artist: string;
  album?: string;
  url: string;
  coverUrl?: string;
  lrcUrl?: string;
  duration?: number;
  color?: string;
};

export type Playlist = {
  id: string;
  name: string;
  trackIds: string[];
  createdAt: number;
};

type State = {
  currentTrack: Track | null;
  queue: Track[];
  queueIndex: number;
  isPlaying: boolean;
  volume: number;
  isShuffle: boolean;
  repeatMode: RepeatMode;
  currentTime: number;
  duration: number;
  likedIds: string[];
  playCounts: Record<string, number>;
  listenSeconds: Record<string, number>;
  recentIds: string[];
  playlists: Playlist[];
  sleepEndAt: number | null;
  queueOpen: boolean;
  playTrack: (t: Track, q?: Track[]) => void;
  togglePlay: () => void;
  setPlaying: (v: boolean) => void;
  next: () => void;
  previous: () => void;
  seek: (v: number) => void;
  setVolume: (v: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setProgress: (t: number, d: number) => void;
  addListen: (id: string, seconds: number) => void;
  toggleLike: (id: string) => void;
  playNext: (t: Track) => void;
  addToQueue: (t: Track) => void;
  removeFromQueue: (id: string) => void;
  setSleepTimer: (minutes: number | null) => void;
  setQueueOpen: (open: boolean) => void;
  createPlaylist: (name: string, initialTrackId?: string) => string;
  deletePlaylist: (id: string) => void;
  addTrackToPlaylist: (playlistId: string, trackId: string) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;
};

function recordTrackPlay(s: State, trackId: string) {
  return {
    playCounts: { ...s.playCounts, [trackId]: (s.playCounts[trackId] || 0) + 1 },
    recentIds: [trackId, ...s.recentIds.filter((id) => id !== trackId)].slice(0, 20),
  };
}

export const usePlayerStore = create<State>()(
  persist(
    (set, get) => ({
      currentTrack: null,
      queue: [],
      queueIndex: -1,
      isPlaying: false,
      volume: 0.8,
      isShuffle: false,
      repeatMode: 'off',
      currentTime: 0,
      duration: 0,
      likedIds: [],
      playCounts: {},
      listenSeconds: {},
      recentIds: [],
      playlists: [],
      sleepEndAt: null,
      queueOpen: false,
      playTrack: (track, q = [track]) => {
        const s = get();
        const list = q.length ? q : [track];
        const idx = list.findIndex((item) => item.id === track.id);
        const queueIndex = idx >= 0 ? idx : 0;
        set({
          currentTrack: track,
          queue: list,
          queueIndex,
          isPlaying: true,
          currentTime: 0,
          ...recordTrackPlay(s, track.id),
        });
      },
      togglePlay: () => set((s) => ({ isPlaying: !s.isPlaying })),
      setPlaying: (v) => set({ isPlaying: v }),
      next: () =>
        set((s) => {
          if (!s.queue.length) return s;
          let nextIndex: number;
          if (s.isShuffle && s.queue.length > 1) {
            do {
              nextIndex = Math.floor(Math.random() * s.queue.length);
            } while (nextIndex === s.queueIndex);
          } else {
            const i = s.queueIndex + 1;
            if (i >= s.queue.length && s.repeatMode === 'off') {
              return { ...s, isPlaying: false };
            }
            nextIndex = i >= s.queue.length ? 0 : i;
          }
          const nextTrack = s.queue[nextIndex];
          return {
            ...s,
            currentTrack: nextTrack,
            queueIndex: nextIndex,
            isPlaying: true,
            currentTime: 0,
            ...recordTrackPlay(s, nextTrack.id),
          };
        }),
      previous: () =>
        set((s) => {
          if (!s.queue.length) return s;
          if (s.currentTime > 3) {
            return { ...s, currentTime: 0, isPlaying: true };
          }
          const prevIndex = s.queueIndex <= 0 ? s.queue.length - 1 : s.queueIndex - 1;
          const prevTrack = s.queue[prevIndex];
          return {
            ...s,
            currentTrack: prevTrack,
            queueIndex: prevIndex,
            isPlaying: true,
            currentTime: 0,
            ...recordTrackPlay(s, prevTrack.id),
          };
        }),
      seek: (v) => set({ currentTime: v }),
      setVolume: (v) => set({ volume: Math.max(0, Math.min(1, v)) }),
      toggleShuffle: () => set((s) => ({ isShuffle: !s.isShuffle })),
      cycleRepeat: () =>
        set((s) => ({
          repeatMode: s.repeatMode === 'off' ? 'all' : s.repeatMode === 'all' ? 'one' : 'off',
        })),
      setProgress: (currentTime, duration) => set({ currentTime, duration }),
      addListen: (id, seconds) =>
        set((s) => ({
          listenSeconds: {
            ...s.listenSeconds,
            [id]: (s.listenSeconds[id] || 0) + Math.max(0, seconds),
          },
        })),
      toggleLike: (id) =>
        set((s) => ({
          likedIds: s.likedIds.includes(id)
            ? s.likedIds.filter((x) => x !== id)
            : [...s.likedIds, id],
        })),
      playNext: (t) =>
        set((s) => {
          if (s.currentTrack?.id === t.id) return s;
          if (!s.queue.length) {
            return {
              ...s,
              queue: [t],
              queueIndex: 0,
              currentTrack: s.currentTrack ?? t,
            };
          }
          const filtered = s.queue.filter((x) => x.id !== t.id);
          const currentId = s.currentTrack?.id;
          const foundIndex = currentId ? filtered.findIndex((x) => x.id === currentId) : -1;
          const currentIndex =
            foundIndex >= 0
              ? foundIndex
              : Math.max(-1, Math.min(s.queueIndex, filtered.length - 1));
          const insertAt = Math.max(0, currentIndex + 1);
          return {
            ...s,
            queue: [...filtered.slice(0, insertAt), t, ...filtered.slice(insertAt)],
            queueIndex: currentIndex,
          };
        }),
      addToQueue: (t) =>
        set((s) => ({
          queue: s.queue.some((x) => x.id === t.id) ? s.queue : [...s.queue, t],
        })),
      removeFromQueue: (id) =>
        set((s) => {
          const removedIndex = s.queue.findIndex((x) => x.id === id);
          if (removedIndex < 0) return s;
          const nextQueue = s.queue.filter((x) => x.id !== id);
          const nextIndex =
            removedIndex < s.queueIndex
              ? s.queueIndex - 1
              : Math.min(s.queueIndex, nextQueue.length - 1);
          return {
            ...s,
            queue: nextQueue,
            queueIndex: nextIndex,
          };
        }),
      setSleepTimer: (minutes) =>
        set({
          sleepEndAt: minutes && minutes > 0 ? Date.now() + minutes * 60_000 : null,
        }),
      setQueueOpen: (open) => set({ queueOpen: open }),
      createPlaylist: (name, initialTrackId) => {
        const cleanName = name.trim();
        if (!cleanName) return '';
        const id =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `pl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const newPlaylist: Playlist = {
          id,
          name: cleanName,
          trackIds: initialTrackId ? [initialTrackId] : [],
          createdAt: Date.now(),
        };
        set((s) => ({ playlists: [newPlaylist, ...s.playlists] }));
        return id;
      },
      deletePlaylist: (id) =>
        set((s) => ({
          playlists: s.playlists.filter((pl) => pl.id !== id),
        })),
      addTrackToPlaylist: (playlistId, trackId) =>
        set((s) => ({
          playlists: s.playlists.map((pl) =>
            pl.id === playlistId && !pl.trackIds.includes(trackId)
              ? { ...pl, trackIds: [...pl.trackIds, trackId] }
              : pl,
          ),
        })),
      removeTrackFromPlaylist: (playlistId, trackId) =>
        set((s) => ({
          playlists: s.playlists.map((pl) =>
            pl.id === playlistId
              ? { ...pl, trackIds: pl.trackIds.filter((id) => id !== trackId) }
              : pl,
          ),
        })),
    }),
    {
      name: 'phumtify-player',
      partialize: (state) => ({
        currentTrack: state.currentTrack,
        queue: state.queue,
        queueIndex: state.queueIndex,
        volume: state.volume,
        isShuffle: state.isShuffle,
        repeatMode: state.repeatMode,
        likedIds: state.likedIds,
        playCounts: state.playCounts,
        listenSeconds: state.listenSeconds,
        recentIds: state.recentIds,
        playlists: state.playlists,
      }),
    },
  ),
);
