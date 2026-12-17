'use client';

import Link from 'next/link';
import {
  Heart,
  Home,
  Library,
  ListMusic,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
  Youtube,
} from 'lucide-react';
import type { Track } from '../../lib/player-store';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { usePlayerStore } from '../../lib/player-store';
import { supabase } from '../../lib/supabase';
import './library.css';

const coverColors = [
  'from-violet-500 to-fuchsia-500',
  'from-amber-400 to-orange-600',
  'from-cyan-400 to-blue-700',
  'from-emerald-400 to-teal-700',
];

type CollectionKey = 'all' | 'liked' | 'recent' | 'focus';

const collectionTitles: Record<CollectionKey, string> = {
  all: 'เพลงทั้งหมด',
  liked: 'เพลงที่ชอบ',
  recent: 'เพลงที่เล่นล่าสุด',
  focus: 'เพลงฟังตอนทำงาน',
};

export default function LibraryPage() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCollection, setActiveCollection] = useState<CollectionKey>('all');
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [playlistName, setPlaylistName] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) {
        if (active) {
          setError('ยังไม่ได้ตั้งค่า Supabase');
          setLoading(false);
        }
        return;
      }
      if (active) {
        setLoading(true);
        setError(null);
      }
      const { data, error: fetchError } = await supabase
        .from('tracks')
        .select('*')
        .order('created_at', { ascending: false });
      if (!active) return;
      if (fetchError) {
        setError(fetchError.message);
        setLoading(false);
        return;
      }
      setTracks(
        (data ?? []).map((track, index) => ({
          id: track.id,
          title: track.title,
          artist: track.artist,
          album: track.album ?? undefined,
          url: track.url,
          coverUrl: track.cover_url ?? undefined,
          lrcUrl: track.lrc_url ?? undefined,
          color: coverColors[index % coverColors.length],
        })),
      );
      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, [reloadTick]);

  const loadTracks = () => setReloadTick((n) => n + 1);

  const playTrack = usePlayerStore((s) => s.playTrack);
  const current = usePlayerStore((s) => s.currentTrack);
  const likedIds = usePlayerStore((s) => s.likedIds);
  const recentIds = usePlayerStore((s) => s.recentIds);
  const playlists = usePlayerStore((s) => s.playlists);
  const toggleLike = usePlayerStore((s) => s.toggleLike);
  const createPlaylist = usePlayerStore((s) => s.createPlaylist);
  const deletePlaylist = usePlayerStore((s) => s.deletePlaylist);
  const removeTrackFromPlaylist = usePlayerStore((s) => s.removeTrackFromPlaylist);

  const byId = useMemo(
    () => Object.fromEntries(tracks.map((track) => [track.id, track])),
    [tracks],
  );

  const likedTracks = useMemo(
    () => tracks.filter((track) => likedIds.includes(track.id)),
    [tracks, likedIds],
  );

  const recentTracks = useMemo(
    () =>
      recentIds
        .map((id) => byId[id])
        .filter((track): track is Track => Boolean(track)),
    [recentIds, byId],
  );

  const focusTracks = useMemo(
    () =>
      tracks.filter((track) =>
        /work|focus|study|chill|lofi|sleep|ทำงาน|เรียน|พัก|นอน/i.test(
          `${track.title} ${track.artist}`,
        ),
      ),
    [tracks],
  );

  const activePlaylist = useMemo(
    () => playlists.find((pl) => pl.id === activePlaylistId) ?? null,
    [playlists, activePlaylistId],
  );

  const playlistTracks = useMemo(() => {
    if (!activePlaylist) return [];
    return activePlaylist.trackIds
      .map((id) => byId[id])
      .filter((track): track is Track => Boolean(track));
  }, [activePlaylist, byId]);

  const cards = [
    {
      id: 'liked' as const,
      title: 'เพลงที่ชอบ',
      subtitle: 'เพลงที่คุณกดถูกใจ',
      icon: '♥',
      color: 'from-pink-500 to-rose-700',
      tracks: likedTracks,
    },
    {
      id: 'recent' as const,
      title: 'เพลงที่เล่นล่าสุด',
      subtitle: 'กลับไปฟังต่อได้ทันที',
      icon: '◷',
      color: 'from-blue-500 to-indigo-700',
      tracks: recentTracks,
    },
    {
      id: 'focus' as const,
      title: 'เพลงฟังตอนทำงาน',
      subtitle: 'เพลย์ลิสต์ของคุณ',
      icon: '♫',
      color: 'from-amber-400 to-orange-700',
      tracks: focusTracks,
    },
  ];

  const collectionTracks = activePlaylist
    ? playlistTracks
    : activeCollection === 'liked'
      ? likedTracks
      : activeCollection === 'recent'
        ? recentTracks
        : activeCollection === 'focus'
          ? focusTracks
          : tracks;

  const displayedTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return collectionTracks;
    return collectionTracks.filter((track) =>
      `${track.title} ${track.artist} ${track.album ?? ''}`.toLowerCase().includes(q),
    );
  }, [collectionTracks, searchQuery]);

  const handleCreatePlaylist = (e: FormEvent) => {
    e.preventDefault();
    if (!playlistName.trim()) return;
    const id = createPlaylist(playlistName);
    setPlaylistName('');
    if (id) {
      setActiveCollection('all');
      setActivePlaylistId(id);
    }
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">
            <img src="/Phumtify/phumtify-logo.png" alt="" />
          </span>
          <span>Phumtify</span>
        </div>
        <nav className="nav-group">
          <Link className="nav-link" href="/">
            <Home size={20} />
            <span>หน้าหลัก</span>
          </Link>
          <button
            className="nav-link"
            type="button"
            onClick={() => document.getElementById('library-search')?.focus()}
          >
            <Search size={20} />
            <span>ค้นหา</span>
          </button>
          <Link className="nav-link" href="/youtube">
            <Youtube size={20} />
            <span>YouTube</span>
          </Link>
          <Link className="nav-link active" href="/library">
            <Library size={20} />
            <span>คลังเพลง</span>
          </Link>
          <Link className="nav-link" href="/player">
            <Play size={20} />
            <span>กำลังเล่น</span>
          </Link>
        </nav>
        <div className="nav-section">
          <div className="section-label">
            <span>เพลย์ลิสต์</span>
            <ListMusic size={15} />
          </div>
          <button
            className="playlist-link"
            type="button"
            disabled={!likedTracks.length}
            onClick={() => likedTracks[0] && playTrack(likedTracks[0], likedTracks)}
          >
            <Play size={14} />
            เพลงที่ชอบ
          </button>
          <button
            className="playlist-link"
            type="button"
            disabled={!focusTracks.length}
            onClick={() => focusTracks[0] && playTrack(focusTracks[0], focusTracks)}
          >
            เพลงฟังตอนทำงาน
          </button>
          {playlists.slice(0, 5).map((pl) => {
            const list = pl.trackIds
              .map((id) => byId[id])
              .filter((t): t is Track => Boolean(t));
            return (
              <button
                key={pl.id}
                className="playlist-link"
                type="button"
                onClick={() => {
                  setActivePlaylistId(pl.id);
                  setActiveCollection('all');
                  if (list[0]) playTrack(list[0], list);
                }}
              >
                <ListMusic size={14} />
                {pl.name}
              </button>
            );
          })}
        </div>
        <Link className="nav-link" href="/admin">
          <Upload size={20} />
          <span>จัดการเพลง</span>
        </Link>
      </aside>
      <main className="content-area">
        <header className="topbar">
          <input
            id="library-search"
            className="search-input"
            placeholder="ค้นหาเพลงในคลัง..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <div className="profile">
            คลังเพลงของฉัน <span className="avatar">P</span>
          </div>
        </header>
        <section className="content-scroll">
          <p className="eyebrow">YOUR LIBRARY</p>
          <h1 className="page-title">คลังเพลง</h1>
          <p className="hero-copy">รวมเพลงและเพลย์ลิสต์ทั้งหมดของคุณไว้ในที่เดียว</p>
          <div className="library-cards">
            {cards.map((card) => (
              <button
                type="button"
                className={`library-card ${!activePlaylist && activeCollection === card.id ? 'active-card' : ''}`}
                key={card.title}
                onClick={() => {
                  const nextCollection =
                    !activePlaylist && activeCollection === card.id ? 'all' : card.id;
                  setActivePlaylistId(null);
                  setActiveCollection(nextCollection);
                  if (nextCollection !== 'all' && card.tracks.length > 0) {
                    playTrack(card.tracks[0], card.tracks);
                  }
                }}
              >
                <div className={`library-card-icon bg-gradient-to-br ${card.color}`}>
                  {card.icon}
                </div>
                <div>
                  <h2>{card.title}</h2>
                  <p>{card.subtitle}</p>
                  <span>{card.tracks.length} เพลง</span>
                </div>
                <Play size={20} />
              </button>
            ))}
          </div>

          <section className="user-playlists-section">
            <div className="section-heading">
              <div>
                <p className="eyebrow">CUSTOM PLAYLISTS</p>
                <h2>เพลย์ลิสต์ของคุณ</h2>
              </div>
              <form className="playlist-create-form" onSubmit={handleCreatePlaylist}>
                <input
                  value={playlistName}
                  onChange={(e) => setPlaylistName(e.target.value)}
                  placeholder="ชื่อเพลย์ลิสต์ใหม่..."
                />
                <button type="submit" className="primary-button">
                  <Plus size={15} />
                  สร้างเพลย์ลิสต์
                </button>
              </form>
            </div>
            {playlists.length ? (
              <div className="user-playlists-grid">
                {playlists.map((pl) => {
                  const list = pl.trackIds
                    .map((id) => byId[id])
                    .filter((t): t is Track => Boolean(t));
                  const isActive = activePlaylistId === pl.id;
                  return (
                    <div
                      key={pl.id}
                      role="button"
                      tabIndex={0}
                      className={`user-playlist-card ${isActive ? 'active-card' : ''}`}
                      onClick={() => {
                        setActiveCollection('all');
                        setActivePlaylistId(isActive ? null : pl.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveCollection('all');
                          setActivePlaylistId(isActive ? null : pl.id);
                        }
                      }}
                    >
                      <div className="user-playlist-meta">
                        <strong>{pl.name}</strong>
                        <small>{list.length} เพลง</small>
                      </div>
                      <div className="user-playlist-actions">
                        <button
                          type="button"
                          aria-label={`เล่นเพลย์ลิสต์ ${pl.name}`}
                          disabled={!list.length}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (list[0]) playTrack(list[0], list);
                          }}
                        >
                          <Play size={15} fill="currentColor" />
                        </button>
                        <button
                          type="button"
                          aria-label={`ลบเพลย์ลิสต์ ${pl.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (activePlaylistId === pl.id) setActivePlaylistId(null);
                            deletePlaylist(pl.id);
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="playlist-hint">
                ยังไม่มีเพลย์ลิสต์ที่สร้างเอง — สร้างด้านบนหรือเพิ่มเพลงจากหน้า Player ได้เลย
              </p>
            )}
          </section>

          <div className="section-heading">
            <div>
              <p className="eyebrow">ALL TRACKS</p>
              <h2>
                {activePlaylist
                  ? activePlaylist.name
                  : collectionTitles[activeCollection]}
              </h2>
            </div>
            <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
              {(activeCollection !== 'all' || activePlaylist) && (
                <button
                  className="text-button"
                  type="button"
                  onClick={() => {
                    setActiveCollection('all');
                    setActivePlaylistId(null);
                  }}
                >
                  ดูทั้งหมด
                </button>
              )}
              <button
                className="text-button"
                type="button"
                disabled={!displayedTracks.length}
                onClick={() =>
                  displayedTracks[0] &&
                  playTrack(displayedTracks[0], displayedTracks)
                }
              >
                เล่นทั้งหมด
              </button>
            </div>
          </div>
          <div className="library-list">
            {loading ? (
              <p className="empty-state">กำลังโหลดคลังเพลง...</p>
            ) : error ? (
              <div className="empty-state">
                <p>โหลดคลังเพลงไม่สำเร็จ: {error}</p>
                <button
                  type="button"
                  className="primary-button"
                  onClick={loadTracks}
                >
                  ลองโหลดใหม่
                </button>
              </div>
            ) : displayedTracks.length ? (
              displayedTracks.map((track, index) => {
                const isLiked = likedIds.includes(track.id);
                return (
                  <div
                    role="button"
                    tabIndex={0}
                    className={`library-row ${current?.id === track.id ? 'selected' : ''} ${activePlaylist ? 'has-remove' : ''}`}
                    key={track.id}
                    onClick={() => playTrack(track, displayedTracks)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        playTrack(track, displayedTracks);
                      }
                    }}
                  >
                    <span>{index + 1}</span>
                    <span className={`mini-cover ${track.coverUrl ? '' : 'no-cover'}`}>
                      {track.coverUrl ? (
                        <img src={track.coverUrl} alt="" loading="lazy" />
                      ) : (
                        'ยังไม่มีปก'
                      )}
                    </span>
                    <span className="library-row-info">
                      <strong>{track.title}</strong>
                      <small>{track.artist}</small>
                    </span>
                    <button
                      type="button"
                      className={isLiked ? 'library-like liked' : 'library-like'}
                      aria-label={isLiked ? 'นำออกจากเพลงที่ชอบ' : 'เพิ่มในเพลงที่ชอบ'}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleLike(track.id);
                      }}
                    >
                      <Heart size={16} fill={isLiked ? 'currentColor' : 'none'} />
                    </button>
                    {activePlaylist && (
                      <button
                        type="button"
                        className="library-remove"
                        aria-label={`ลบ ${track.title} ออกจากเพลย์ลิสต์`}
                        onClick={(e) => {
                          e.stopPropagation();
                          removeTrackFromPlaylist(activePlaylist.id, track.id);
                        }}
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                );
              })
            ) : searchQuery.trim() ? (
              <div className="empty-state">
                <p>ไม่พบเพลงที่ตรงกับ “{searchQuery}”</p>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setSearchQuery('')}
                >
                  ล้างคำค้นหา
                </button>
              </div>
            ) : (
              <p className="empty-state">ยังไม่มีเพลงในหมวดนี้</p>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}






















