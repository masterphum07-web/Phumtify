'use client';

import Link from 'next/link';
import { BarChart3 } from 'lucide-react';
import { usePlayerStore } from '../lib/player-store';

export function HomeStats() {
  const plays = usePlayerStore((s) => s.playCounts);
  const seconds = usePlayerStore((s) => s.listenSeconds);
  const totalPlays = Object.values(plays).reduce((a, b) => a + b, 0);
  const totalMinutes = Math.floor(
    Object.values(seconds).reduce((a, b) => a + b, 0) / 60,
  );
  const uniqueTracks = Object.keys(plays).length;

  return (
    <section className="home-stats">
      <div className="home-stats-head">
        <div className="home-stats-title">
          <p className="eyebrow">YOUR LISTENING</p>
          <h2>สถิติการฟัง</h2>
          <span>สรุปการฟังของคุณในเครื่องนี้</span>
        </div>
        <div className="home-stats-actions">
          <BarChart3 size={22} />
          <Link href="/stats" className="text-button">
            ดูทั้งหมด
          </Link>
        </div>
      </div>
      <div className="home-stats-grid">
        <div className="home-stat">
          <strong>{totalPlays}</strong>
          <span>ครั้งที่เปิดเพลง</span>
        </div>
        <div className="home-stat">
          <strong>{totalMinutes} นาที</strong>
          <span>เวลาที่ฟังรวม</span>
        </div>
        <div className="home-stat">
          <strong>{uniqueTracks}</strong>
          <span>เพลงที่เคยฟัง</span>
        </div>
      </div>
    </section>
  );
}
