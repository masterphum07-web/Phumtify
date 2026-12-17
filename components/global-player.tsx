'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  Heart,
  Moon,
  MoreHorizontal,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react';
import { usePlayerStore } from '@/lib/player-store';

const formatTime = (value: number) =>
  `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}`;

export function formatCountdown(endAt: number, now: number): string {
  const remainingSeconds = Math.max(0, Math.ceil((endAt - now) / 1000));
  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

const SLEEP_OPTIONS = [15, 30, 45, 60];

export function GlobalPlayer() {
  const pathname = usePathname();
  const router = useRouter();

  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isShuffle = usePlayerStore((s) => s.isShuffle);
  const repeatMode = usePlayerStore((s) => s.repeatMode);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const volume = usePlayerStore((s) => s.volume);
  const queue = usePlayerStore((s) => s.queue);
  const queueOpen = usePlayerStore((s) => s.queueOpen);
  const likedIds = usePlayerStore((s) => s.likedIds);
  const sleepEndAt = usePlayerStore((s) => s.sleepEndAt);

  const playTrack = usePlayerStore((s) => s.playTrack);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const next = usePlayerStore((s) => s.next);
  const previous = usePlayerStore((s) => s.previous);
  const seek = usePlayerStore((s) => s.seek);
  const setVolume = usePlayerStore((s) => s.setVolume);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);
  const toggleLike = usePlayerStore((s) => s.toggleLike);
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue);
  const setQueueOpen = usePlayerStore((s) => s.setQueueOpen);
  const setSleepTimer = usePlayerStore((s) => s.setSleepTimer);

  const [timerMenuOpen, setTimerMenuOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!sleepEndAt) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [sleepEndAt]);

  const progress = useMemo(
    () => (duration > 0 ? (currentTime / duration) * 100 : 0),
    [currentTime, duration],
  );

  if (pathname?.startsWith('/player') || pathname?.startsWith('/admin')) {
    return null;
  }

  return (
    <>
      {queueOpen && (
        <div className="queue-panel">
          <div className="queue-panel-header">
            <div>
              <p className="eyebrow">UP NEXT</p>
              <h2>คิวเพลง</h2>
            </div>
            <button
              type="button"
              onClick={() => setQueueOpen(false)}
              aria-label="ปิดคิวเพลง"
            >
              ×
            </button>
          </div>
          <p className="queue-caption">
            {queue.length
              ? `${queue.length} เพลงในคิว • เพลงที่เลือกจะเล่นต่อจากเพลงปัจจุบัน`
              : 'ยังไม่มีเพลงในคิว'}
          </p>
          <div className="queue-items">
            {queue.map((item, index) => (
              <div
                className={`queue-item ${currentTrack?.id === item.id ? 'current' : ''}`}
                key={item.id}
              >
                <button
                  type="button"
                  className="queue-play"
                  onClick={() => playTrack(item, queue)}
                >
                  <span>{index + 1}</span>
                  <span>
                    <strong>{item.title}</strong>
                    <small>{item.artist}</small>
                  </span>
                </button>
                {currentTrack?.id !== item.id && (
                  <button
                    type="button"
                    className="queue-remove"
                    onClick={() => removeFromQueue(item.id)}
                    aria-label={`ลบ ${item.title} ออกจากคิว`}
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <footer className="player">
        <div
          className="now-playing"
          role="link"
          tabIndex={0}
          aria-label="เปิดหน้าเพลงที่กำลังเล่น"
          onClick={() => router.push('/player')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              router.push('/player');
            }
          }}
        >
          {currentTrack ? (
            <div className={`mini-cover ${currentTrack.coverUrl ? '' : 'no-cover'}`}>
              {currentTrack.coverUrl ? (
                <img src={currentTrack.coverUrl} alt="" />
              ) : (
                '♪'
              )}
            </div>
          ) : (
            <div className="mini-cover">♪</div>
          )}
          <div>
            <strong>{currentTrack?.title ?? 'ยังไม่มีเพลงที่เล่น'}</strong>
            <span>{currentTrack?.artist ?? 'เลือกเพลงเพื่อเริ่มฟัง'}</span>
          </div>
          <button
            type="button"
            className={
              currentTrack && likedIds.includes(currentTrack.id) ? 'liked' : ''
            }
            aria-label="เพลงที่ชอบ"
            onClick={(e) => {
              e.stopPropagation();
              if (currentTrack) toggleLike(currentTrack.id);
            }}
          >
            <Heart
              size={16}
              fill={
                currentTrack && likedIds.includes(currentTrack.id)
                  ? 'currentColor'
                  : 'none'
              }
            />
          </button>
        </div>

        <div className="player-controls">
          <div className="control-row">
            <button
              type="button"
              aria-label="สุ่มเพลง"
              className={isShuffle ? 'active-control' : ''}
              onClick={toggleShuffle}
            >
              <Shuffle size={16} />
            </button>
            <button
              type="button"
              aria-label="เพลงก่อนหน้า"
              onClick={previous}
              disabled={!currentTrack}
            >
              <SkipBack size={18} />
            </button>
            <button
              type="button"
              className="play-button"
              aria-label={isPlaying ? 'หยุดชั่วคราว' : 'เล่นเพลง'}
              onClick={togglePlay}
              disabled={!currentTrack}
            >
              {isPlaying ? (
                <Pause size={18} fill="currentColor" />
              ) : (
                <Play size={18} fill="currentColor" />
              )}
            </button>
            <button
              type="button"
              aria-label="เพลงถัดไป"
              onClick={next}
              disabled={!currentTrack}
            >
              <SkipForward size={18} />
            </button>
            <button
              type="button"
              aria-label="วนซ้ำ"
              className={repeatMode !== 'off' ? 'active-control' : ''}
              onClick={cycleRepeat}
            >
              <Repeat size={16} />
            </button>
          </div>
          <div className="progress">
            <span>{formatTime(currentTime)}</span>
            <input
              className="progress-range"
              type="range"
              min="0"
              max={duration || 0.1}
              step="0.1"
              value={Math.min(currentTime, duration || 0.1)}
              onChange={(e) => seek(Number(e.target.value))}
              style={{ '--progress': `${progress}%` } as React.CSSProperties}
              aria-label="ตำแหน่งเพลง"
            />
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        <div className="volume">
          <div className="timer-anchor">
            <button
              type="button"
              className={sleepEndAt ? 'queue-open active-control' : 'queue-open'}
              onClick={() => setTimerMenuOpen((v) => !v)}
              aria-label="ตั้งเวลาปิดเพลง"
              title="ตั้งเวลาปิดเพลง (Sleep Timer)"
            >
              <Moon size={16} />
              {sleepEndAt && (
                <span className="timer-badge">
                  {formatCountdown(sleepEndAt, now)}
                </span>
              )}
            </button>
            {timerMenuOpen && (
              <div className="timer-popover">
                <p className="eyebrow">SLEEP TIMER</p>
                {SLEEP_OPTIONS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => {
                      setSleepTimer(mins);
                      setTimerMenuOpen(false);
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
                      setTimerMenuOpen(false);
                    }}
                  >
                    ปิดตั้งเวลา
                  </button>
                )}
              </div>
            )}
          </div>
          <Volume2 size={16} />
          <input
            className="volume-range"
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            aria-label="ระดับเสียง"
          />
          <button
            type="button"
            className="queue-open"
            onClick={() => setQueueOpen(!queueOpen)}
            aria-label="เปิดคิวเพลง"
            title="เปิดคิวเพลง"
          >
            <MoreHorizontal size={18} />
          </button>
        </div>
        <div className="mini-progress-bar" aria-hidden="true">
          <i style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
        </div>
      </footer>
    </>
  );
}
