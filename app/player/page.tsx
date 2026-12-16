'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Heart,
  ListPlus,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { usePlayerStore } from '../../lib/player-store';
import { supabase } from '../../lib/supabase';
import { LyricLine, parseLrc } from '../../lib/lyrics';

export default function PlayerPage() {
  const track = usePlayerStore((s) => s.currentTrack);
  const playing = usePlayerStore((s) => s.isPlaying);
  const shuffle = usePlayerStore((s) => s.isShuffle);
  const repeat = usePlayerStore((s) => s.repeatMode);
  const current = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const [fresh, setFresh] = useState(track);
  const [lines, setLines] = useState<LyricLine[]>([]);
  const lyricRef = useRef<HTMLDivElement>(null);
  const toggle = usePlayerStore((s) => s.togglePlay);
  const next = usePlayerStore((s) => s.next);
  const prev = usePlayerStore((s) => s.previous);
  const seek = usePlayerStore((s) => s.seek);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);
  const like = usePlayerStore((s) => s.toggleLike);
  const add = usePlayerStore((s) => s.addToQueue);
  const liked = usePlayerStore((s) =>
    Boolean(track && s.likedIds.includes(track.id)),
  );
  const activeIndex = lines.reduce(
    (index, line, i) => (line.time <= current ? i : index),
    -1,
  );

  useEffect(() => {
    let ok = true;
    if (!track) return;
    setFresh(track);
    setLines([]);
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
    const el = lyricRef.current?.querySelector<HTMLElement>('[data-active="true"]');
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeIndex]);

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
    <main className="full-player">
      <div
        className="player-backdrop"
        style={
          fresh?.coverUrl
            ? {
                backgroundImage: `linear-gradient(#08090d99,#08090dec), url(${fresh.coverUrl})`,
              }
            : undefined
        }
      />
      <header className="full-player-header">
        <Link href="/">
          <ArrowLeft size={25} />
        </Link>
        <span>กำลังเล่น</span>
        <span />
      </header>
      <section className="player-main">
        <div className={`large-cover ${fresh?.coverUrl ? 'has-image' : 'no-cover'}`}>
          {fresh?.coverUrl ? (
            <img src={fresh.coverUrl} alt={`ปก ${fresh.title}`} />
          ) : (
            <span>ยังไม่มีปก</span>
          )}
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
            <ListPlus />
            เพิ่มเข้าคิว
          </button>
          <Link href="/library">เปิดคลังเพลง</Link>
        </div>
        <div className="lyrics-panel" ref={lyricRef}>
          <h2>เนื้อเพลง</h2>
          {lines.length ? (
            lines.map((line, i) => (
              <p
                key={`${line.time}-${i}`}
                data-active={i === activeIndex}
                className={i === activeIndex ? 'lyrics-active' : ''}
                onClick={() => seek(line.time)}
                style={{ cursor: 'pointer' }}
              >
                {line.text}
              </p>
            ))
          ) : (
            <p>ยังไม่มีเนื้อเพลงสำหรับเพลงนี้</p>
          )}
        </div>
      </section>
    </main>
  );
}




