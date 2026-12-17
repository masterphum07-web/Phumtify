'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Clock3,
  HardDrive,
  Home,
  Library,
  Play,
} from 'lucide-react';
import { Track, usePlayerStore } from '../../lib/player-store';
import { supabase } from '../../lib/supabase';
import './stats.css';

export default function StatsPage() {
  const counts = usePlayerStore((s) => s.playCounts);
  const seconds = usePlayerStore((s) => s.listenSeconds);
  const recent = usePlayerStore((s) => s.recentIds);
  const [tracks, setTracks] = useState<Track[]>([]);

  useEffect(() => {
    if (!supabase) return;
    supabase
      .from('tracks')
      .select('id,title,artist,cover_url,url')
      .then(({ data }) =>
        setTracks(
          (data ?? []).map((t) => ({
            id: t.id,
            title: t.title,
            artist: t.artist,
            url: t.url,
            coverUrl: t.cover_url ?? undefined,
          })),
        ),
      );
  }, []);

  const byId = useMemo(
    () => Object.fromEntries(tracks.map((t) => [t.id, t])),
    [tracks],
  );
  const rows = Object.entries(counts)
    .map(([id, plays]) => ({
      track: byId[id],
      id,
      plays,
      time: seconds[id] || 0,
    }))
    .filter((x) => x.track)
    .sort((a, b) => b.plays - a.plays)
    .slice(0, 7);
  const totalPlays = Object.values(counts).reduce((a, b) => a + b, 0);
  const totalSeconds = Object.values(seconds).reduce((a, b) => a + b, 0);
  const max = Math.max(1, ...rows.map((r) => r.plays));
  const artistPlays = rows.reduce<Record<string, number>>((acc, row) => {
    const name = row.track.artist;
    acc[name] = (acc[name] ?? 0) + row.plays;
    return acc;
  }, {});
  const topArtist = Object.entries(artistPlays).sort((a, b) => b[1] - a[1])[0];
  const fmt = (n: number) =>
    n < 60
      ? `${Math.round(n)} วินาที`
      : `${Math.floor(n / 3600)} ชม. ${Math.floor((n % 3600) / 60)} นาที`;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">♫</span>
          <span>Phumtify</span>
        </div>
        <nav className="nav-group">
          <Link className="nav-link" href="/">
            <Home size={20} />
            <span>หน้าหลัก</span>
          </Link>
          <Link className="nav-link" href="/library">
            <Library size={20} />
            <span>คลังเพลง</span>
          </Link>
          <Link className="nav-link" href="/player">
            <Play size={20} />
            <span>กำลังเล่น</span>
          </Link>
          <Link className="nav-link active" href="/stats">
            <BarChart3 size={20} />
            <span>สถิติ</span>
          </Link>
        </nav>
      </aside>
      <main className="content-area">
        <section
          className="content-scroll"
          style={{ maxWidth: 1180, margin: '0 auto' }}
        >
          <div className="stats-header">
            <div>
              <p className="eyebrow">PHUMTIFY ANALYTICS</p>
              <h1 className="page-title">แดชบอร์ดการฟัง</h1>
              <p className="hero-copy">สรุปพฤติกรรมการฟังเพลงของคุณแบบส่วนตัว</p>
            </div>
            <Link href="/" className="text-button">
              กลับหน้าหลัก
            </Link>
          </div>
          {rows.length > 0 && (
            <section className="analytics-card wrapped-card">
              <p className="eyebrow">PHUMTIFY WRAPPED</p>
              <h2>สรุปไฮไลท์ของคุณ</h2>
              <div className="wrapped-grid">
                <div>
                  <small>เพลงโปรดอันดับ 1</small>
                  <strong>{rows[0].track.title}</strong>
                  <span>{rows[0].plays} ครั้ง</span>
                </div>
                <div>
                  <small>ศิลปินที่ฟังบ่อยสุด</small>
                  <strong>{topArtist?.[0] ?? rows[0].track.artist}</strong>
                  <span>{topArtist?.[1] ?? rows[0].plays} ครั้ง</span>
                </div>
                <div>
                  <small>เวลารวมทั้งหมด</small>
                  <strong>{fmt(totalSeconds)}</strong>
                  <span>จาก {totalPlays} ครั้งที่เปิด</span>
                </div>
              </div>
            </section>
          )}
          <div className="stats-kpi-grid">
            <div className="stat-card">
              <Play size={20} />
              <strong>{totalPlays}</strong>
              <span>เปิดเพลงทั้งหมด</span>
            </div>
            <div className="stat-card">
              <Clock3 size={20} />
              <strong>{fmt(totalSeconds)}</strong>
              <span>เวลาที่ฟังรวม</span>
            </div>
            <div className="stat-card">
              <BarChart3 size={20} />
              <strong>{Object.keys(counts).length}</strong>
              <span>เพลงที่เคยฟัง</span>
            </div>
            <div className="stat-card">
              <HardDrive size={20} />
              <strong>ฟรี</strong>
              <span>พื้นที่ Supabase</span>
            </div>
          </div>
          <div className="stats-panels-grid">
            <section className="analytics-card">
              <div className="analytics-title">
                <div>
                  <p className="eyebrow">TOP TRACKS</p>
                  <h2>เพลงที่ฟังบ่อยที่สุด</h2>
                </div>
                <BarChart3 size={22} />
              </div>
              {rows.length ? (
                rows.map((r, i) => (
                  <div className="bar-row" key={r.id}>
                    <span className="bar-label">
                      {i + 1}. {r.track.title}
                    </span>
                    <div>
                      <i
                        style={{
                          width: `${Math.max(7, (r.plays / max) * 100)}%`,
                        }}
                      />
                    </div>
                    <b>{r.plays} ครั้ง</b>
                  </div>
                ))
              ) : (
                <p className="form-message">เริ่มเปิดเพลงเพื่อสร้างสถิติ</p>
              )}
            </section>
            <section className="analytics-card">
              <div className="analytics-title">
                <div>
                  <p className="eyebrow">RECENTLY PLAYED</p>
                  <h2>เพลงล่าสุด</h2>
                </div>
                <Clock3 size={22} />
              </div>
              {recent.slice(0, 5).map(
                (id) =>
                  byId[id] && (
                    <div className="stats-recent" key={id}>
                      <span className="mini-cover">
                        {byId[id].coverUrl ? (
                          <img src={byId[id].coverUrl} alt="" />
                        ) : (
                          '♫'
                        )}
                      </span>
                      <div>
                        <strong>{byId[id].title}</strong>
                        <small>{byId[id].artist}</small>
                      </div>
                    </div>
                  ),
              )}
              {!recent.length && (
                <p className="form-message">ยังไม่มีประวัติการฟัง</p>
              )}
            </section>
          </div>
          <section className="analytics-card stats-storage-card">
            <div>
              <p className="eyebrow">STORAGE</p>
              <h2>พื้นที่จัดเก็บเพลงและรูปปก</h2>
              <p className="analytics-note">
                สถิติการฟังเก็บในเครื่อง ส่วนไฟล์เพลงอยู่ใน Supabase Storage
              </p>
            </div>
            <a
              className="admin-outline"
              href="https://supabase.com/dashboard"
              target="_blank"
              rel="noreferrer"
            >
              ดูพื้นที่ใน Supabase <ArrowUpRight size={15} />
            </a>
          </section>
        </section>
      </main>
    </div>
  );
}
