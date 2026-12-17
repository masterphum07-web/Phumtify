'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  FolderPlus,
  Heart,
  ListPlus,
  Moon,
  Pause,
  Play,
  Repeat,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { usePlayerStore } from '../../lib/player-store';
import { supabase } from '../../lib/supabase';
import { LyricLine, parseLrc } from '../../lib/lyrics';
import { extractAccentColor } from '../../lib/color';
import { LrcLibResult, searchLrcLib } from '../../lib/lrclib';
import { formatCountdown } from '../../components/global-player';

const SLEEP_OPTIONS = [15, 30, 45, 60];

export default function PlayerPage() {
  const router = useRouter();
  const track = usePlayerStore((s) => s.currentTrack);
  const playing = usePlayerStore((s) => s.isPlaying);
  const shuffle = usePlayerStore((s) => s.isShuffle);
  const repeat = usePlayerStore((s) => s.repeatMode);
  const current = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const playlists = usePlayerStore((s) => s.playlists);
  const sleepEndAt = usePlayerStore((s) => s.sleepEndAt);

  const [fresh, setFresh] = useState(track);
  const [lines, setLines] = useState<LyricLine[]>([]);
  const [accentColor, setAccentColor] = useState('#a78bfa');
  const [timerOpen, setTimerOpen] = useState(false);
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [lrcLoading, setLrcLoading] = useState(false);
  const [lrcError, setLrcError] = useState<string | null>(null);
  const [lrcMatches, setLrcMatches] = useState<LrcLibResult[]>([]);
  const [lrcSourceLabel, setLrcSourceLabel] = useState<string | null>(null);
  const [plainLyricsFallback, setPlainLyricsFallback] = useState<string | null>(null);
  const lyricRef = useRef<HTMLDivElement>(null);

  const toggle = usePlayerStore((s) => s.togglePlay);
  const next = usePlayerStore((s) => s.next);
  const prev = usePlayerStore((s) => s.previous);
  const seek = usePlayerStore((s) => s.seek);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);
  const like = usePlayerStore((s) => s.toggleLike);
  const add = usePlayerStore((s) => s.addToQueue);
  const setSleepTimer = usePlayerStore((s) => s.setSleepTimer);
  const createPlaylist = usePlayerStore((s) => s.createPlaylist);
  const addTrackToPlaylist = usePlayerStore((s) => s.addTrackToPlaylist);
  const removeTrackFromPlaylist = usePlayerStore((s) => s.removeTrackFromPlaylist);
  const liked = usePlayerStore((s) =>
    Boolean(track && s.likedIds.includes(track.id)),
  );
  const activeIndex = lines.reduce(
    (index, line, i) => (line.time <= current ? i : index),
    -1,
  );

  useEffect(() => {
    let active = true;
    extractAccentColor(fresh?.coverUrl).then((color) => {
      if (active) setAccentColor(color);
    });
    return () => {
      active = false;
    };
  }, [fresh?.coverUrl]);

  useEffect(() => {
    if (!sleepEndAt) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [sleepEndAt]);

  useEffect(() => {
    let ok = true;
    if (!track) return;
    setFresh(track);
    setLines([]);
    setLrcLoading(false);
    setLrcError(null);
    setLrcMatches([]);
    setLrcSourceLabel(null);
    setPlainLyricsFallback(null);
    if (!supabase) return;
    supabase
      .from('tracks')
      .select('id,title,artist,cover_url,lrc_url')
      .eq('id', track.id)
      .maybeSingle()
      .then(async ({ data }) => {
        if (!ok || !data) return;
        const item = {
          ...track,
          title: data.title,
          artist: data.artist,
          coverUrl: data.cover_url ?? track.coverUrl,
          lrcUrl: data.lrc_url ?? track.lrcUrl,
        };
        setFresh(item);
        if (item.lrcUrl) {
          try {
            const res = await fetch(`${item.lrcUrl}?v=${item.id}`);
            if (res.ok && ok) {
              setLines(parseLrc(await res.text()));
            }
          } catch {
            // Ignore lyric fetch failure
          }
        }
      });
    return () => {
      ok = false;
    };
  }, [track]);

  useEffect(() => {
    const container = lyricRef.current;
    if (!container || activeIndex < 0) return;
    const el = container.querySelector<HTMLElement>('[data-active="true"]');
    if (!el) return;
    const elTop =
      el.getBoundingClientRect().top -
      container.getBoundingClientRect().top +
      container.scrollTop;
    const targetTop = elTop - container.clientHeight / 2 + el.clientHeight / 2;
    container.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
  }, [activeIndex]);

  const handleAutoFetchLyrics = async () => {
    const activeTrack = fresh ?? track;
    if (!activeTrack) return;
    setLrcLoading(true);
    setLrcError(null);
    setLrcMatches([]);
    setPlainLyricsFallback(null);
    try {
      const results = await searchLrcLib(activeTrack.title, activeTrack.artist);
      if (!results.length) {
        setLrcError('ไม่พบเนื้อเพลงใน LRCLIB สำหรับเพลงนี้');
        return;
      }
      const synced = results.filter((r) => Boolean(r.syncedLyrics?.trim()));
      if (synced.length > 0) {
        const first = synced[0];
        setLines(parseLrc(first.syncedLyrics || ''));
        setLrcSourceLabel(`LRCLIB: ${first.trackName} — ${first.artistName}`);
        setLrcMatches(synced.slice(0, 4));
      } else if (results[0].plainLyrics) {
        setPlainLyricsFallback(results[0].plainLyrics);
        setLrcError('พบเฉพาะเนื้อเพลงแบบไม่มีเวลาซิงค์');
      } else {
        setLrcError('ไม่พบเนื้อเพลงที่ซิงค์เวลาได้');
      }
    } catch (err) {
      setLrcError(err instanceof Error ? err.message : 'ค้นหาเนื้อเพลงไม่สำเร็จ');
    } finally {
      setLrcLoading(false);
    }
  };

  const handleCreatePlaylist = (e: FormEvent) => {
    e.preventDefault();
    if (!track || !newPlaylistName.trim()) return;
    createPlaylist(newPlaylistName, track.id);
    setNewPlaylistName('');
  };

  const fmt = (v: number) =>
    `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;

  if (!track) {
    return (
      <main className="full-player">
        <section className="player-empty">
          <h1>ยังไม่ได้เลือกเพลง</h1>
          <Link href="/">กลับไปเลือกเพลง</Link>
        </section>
      </main>
    );
  }

  return (
    <main
      className="full-player"
      style={{ '--player-accent': accentColor } as React.CSSProperties}
    >
      <div
        className="player-backdrop"
        style={
          fresh?.coverUrl
            ? {
                backgroundImage: `radial-gradient(circle at 50% 25%, ${accentColor}44, #08090dee), url(${fresh.coverUrl})`,
              }
            : {
                backgroundImage: `radial-gradient(circle at 50% 20%, ${accentColor}55, #08090d 72%)`,
              }
        }
      />
      <header className="full-player-header">
        <div className="full-player-header-inner">
          <button
            type="button"
            className="player-back-btn"
            aria-label="ย้อนกลับ"
            onClick={() =>
              window.history.length > 1 ? router.back() : router.push('/')
            }
          >
            <ArrowLeft size={22} />
          </button>
          <span>กำลังเล่น</span>
          <span className="player-header-spacer" aria-hidden="true" />
        </div>
      </header>
      <section className="player-main">
        <div className={`large-cover ${fresh?.coverUrl ? 'has-image' : 'no-cover'}`}>
          {fresh?.coverUrl ? (
            <img src={fresh.coverUrl} alt={`ปก ${fresh.title}`} />
          ) : (
            <span>ยังไม่มีปก</span>
          )}
        </div>
        <div
          className={`player-visualizer ${playing ? 'is-playing' : ''}`}
          aria-hidden="true"
        >
          {Array.from({ length: 16 }, (_, i) => (
            <span
              key={i}
              style={{
                animationDuration: `${0.55 + ((i * 7) % 5) * 0.14}s`,
                animationDelay: `${((i * 3) % 7) * -0.11}s`,
              }}
            />
          ))}
        </div>
        <div className="full-track-meta">
          <div>
            <h1>{fresh?.title ?? track.title}</h1>
            <p>{fresh?.artist ?? track.artist}</p>
          </div>
          <button
            type="button"
            onClick={() => like(track.id)}
            className={liked ? 'liked' : ''}
            aria-label={liked ? 'นำออกจากเพลงที่ชอบ' : 'เพิ่มในเพลงที่ชอบ'}
          >
            <Heart fill={liked ? 'currentColor' : 'none'} />
          </button>
        </div>
        <input
          className="full-progress"
          type="range"
          min="0"
          max={duration || 0.1}
          value={Math.min(current, duration || 0.1)}
          step="0.1"
          onChange={(e) => seek(Number(e.target.value))}
          aria-label="ตำแหน่งเพลง"
        />
        <div className="time-row">
          <span>{fmt(current)}</span>
          <span>{fmt(duration)}</span>
        </div>
        <div className="full-controls">
          <button
            type="button"
            onClick={toggleShuffle}
            className={shuffle ? 'active-control' : ''}
            aria-label="สุ่มเพลง"
          >
            <Shuffle />
          </button>
          <button type="button" onClick={prev} aria-label="เพลงก่อนหน้า">
            <SkipBack />
          </button>
          <button
            type="button"
            className="full-play"
            onClick={toggle}
            aria-label={playing ? 'หยุดชั่วคราว' : 'เล่นเพลง'}
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <button type="button" onClick={next} aria-label="เพลงถัดไป">
            <SkipForward />
          </button>
          <button
            type="button"
            onClick={cycleRepeat}
            className={repeat !== 'off' ? 'active-control' : ''}
            aria-label="วนซ้ำ"
          >
            <Repeat />
          </button>
        </div>
        <div className="player-extra">
          <button type="button" onClick={() => add(track)}>
            <ListPlus size={16} />
            เพิ่มเข้าคิว
          </button>
          <div className="player-popover-wrap">
            <button
              type="button"
              className={sleepEndAt ? 'active-pill' : ''}
              onClick={() => {
                setTimerOpen((v) => !v);
                setPlaylistOpen(false);
              }}
            >
              <Moon size={16} />
              {sleepEndAt ? formatCountdown(sleepEndAt, now) : 'ตั้งเวลาปิด'}
            </button>
            {timerOpen && (
              <div className="player-popover">
                <p className="eyebrow">SLEEP TIMER</p>
                {SLEEP_OPTIONS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => {
                      setSleepTimer(mins);
                      setTimerOpen(false);
                    }}
                  >
                    {mins} นาที
                  </button>
                ))}
                {sleepEndAt && (
                  <button
                    type="button"
                    className="timer-cancel"
                    onClick={() => {
                      setSleepTimer(null);
                      setTimerOpen(false);
                    }}
                  >
                    ปิดตั้งเวลา
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="player-popover-wrap">
            <button
              type="button"
              onClick={() => {
                setPlaylistOpen((v) => !v);
                setTimerOpen(false);
              }}
            >
              <FolderPlus size={16} />
              เพิ่มลงเพลย์ลิสต์
            </button>
            {playlistOpen && (
              <div className="player-popover playlist-popover">
                <p className="eyebrow">PLAYLISTS</p>
                {playlists.length ? (
                  playlists.map((pl) => {
                    const hasTrack = pl.trackIds.includes(track.id);
                    return (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() =>
                          hasTrack
                            ? removeTrackFromPlaylist(pl.id, track.id)
                            : addTrackToPlaylist(pl.id, track.id)
                        }
                      >
                        <span>{pl.name}</span>
                        {hasTrack && <Check size={14} />}
                      </button>
                    );
                  })
                ) : (
                  <small className="popover-empty">ยังไม่มีเพลย์ลิสต์</small>
                )}
                <form className="popover-create" onSubmit={handleCreatePlaylist}>
                  <input
                    value={newPlaylistName}
                    onChange={(e) => setNewPlaylistName(e.target.value)}
                    placeholder="สร้างเพลย์ลิสต์ใหม่..."
                  />
                  <button type="submit">+</button>
                </form>
              </div>
            )}
          </div>
          <Link href="/library">เปิดคลังเพลง</Link>
        </div>
        <div className="lyrics-panel" ref={lyricRef}>
          <div className="lyrics-header">
            <h2>เนื้อเพลง</h2>
            {lrcSourceLabel && <small>{lrcSourceLabel}</small>}
          </div>
          {lines.length ? (
            <>
              {lines.map((line, i) => (
                <p
                  key={`${line.time}-${i}`}
                  data-active={i === activeIndex}
                  className={i === activeIndex ? 'lyrics-active' : ''}
                  onClick={() => seek(line.time)}
                  style={{ cursor: 'pointer' }}
                >
                  {line.text}
                </p>
              ))}
              {lrcMatches.length > 1 && (
                <div className="lyrics-alts">
                  <span>เวอร์ชันอื่น:</span>
                  {lrcMatches.map((match) => (
                    <button
                      key={match.id}
                      type="button"
                      onClick={() => {
                        setLines(parseLrc(match.syncedLyrics || ''));
                        setLrcSourceLabel(
                          `LRCLIB: ${match.trackName} — ${match.artistName}`,
                        );
                      }}
                    >
                      {match.trackName} ({match.artistName})
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="lyrics-empty">
              <p>
                {plainLyricsFallback
                  ? plainLyricsFallback
                  : 'ยังไม่มีเนื้อเพลงสำหรับเพลงนี้'}
              </p>
              {lrcError && <small className="lyrics-error">{lrcError}</small>}
              <button
                type="button"
                className="lyrics-fetch-btn"
                disabled={lrcLoading}
                onClick={handleAutoFetchLyrics}
              >
                <Search size={14} />
                {lrcLoading
                  ? 'กำลังค้นหาเนื้อเพลง...'
                  : 'ค้นหาเนื้อเพลงอัตโนมัติ (LRCLIB)'}
              </button>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}




