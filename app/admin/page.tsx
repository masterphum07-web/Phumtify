'use client';

import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BarChart3,
  ExternalLink,
  ListMusic,
  Settings,
  UploadCloud,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import './admin.css';
import './compact.css';

type AdminTrack = {
  id: string;
  title: string;
  artist: string;
  created_at: string;
  url?: string;
  cover_url?: string | null;
  lrc_url?: string | null;
};

const categorize = (track: AdminTrack) => {
  const text = `${track.title} ${track.artist}`.toLowerCase();
  if (/work|focus|study|ทำงาน|เรียน/.test(text)) return 'ทำงาน / โฟกัส';
  if (/chill|sleep|lofi|พัก|นอน/.test(text)) return 'Chill / Relax';
  if (/love|รัก|ใจ|sad|เศร้า/.test(text)) return 'Love / Mood';
  if (/thai|ไทย/.test(text)) return 'เพลงไทย';
  return 'อื่นๆ';
};

export default function AdminPage() {
  const [tracks, setTracks] = useState<AdminTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [siteName, setSiteName] = useState('Phumtify');
  const [savedName, setSavedName] = useState('');
  const [audio, setAudio] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [lrc, setLrc] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [showAllTracks, setShowAllTracks] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem('phumtify-site-name');
    if (saved) {
      setSiteName(saved);
      setSavedName(saved);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) {
        if (active) {
          setLoadError('ยังไม่ได้ตั้งค่า Supabase');
          setLoading(false);
        }
        return;
      }
      if (active) {
        setLoading(true);
        setLoadError(null);
      }
      const { data, error } = await supabase
        .from('tracks')
        .select('id,title,artist,created_at,url,cover_url,lrc_url')
        .order('created_at', { ascending: false });
      if (!active) return;
      if (error) {
        setLoadError(error.message);
        setLoading(false);
        return;
      }
      setTracks(data ?? []);
      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, [reloadTick]);

  const loadTracks = () => setReloadTick((n) => n + 1);

  useEffect(() => {
    return () => {
      if (coverPreview) URL.revokeObjectURL(coverPreview);
    };
  }, [coverPreview]);

  const categories = useMemo(
    () =>
      tracks.reduce<Record<string, number>>((acc, track) => {
        const key = categorize(track);
        acc[key] = (acc[key] ?? 0) + 1;
        return acc;
      }, {}),
    [tracks],
  );
  const artists = useMemo(
    () =>
      tracks.reduce<Record<string, number>>((acc, track) => {
        acc[track.artist] = (acc[track.artist] ?? 0) + 1;
        return acc;
      }, {}),
    [tracks],
  );
  const topArtists = Object.entries(artists)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const maxArtistCount = Math.max(1, ...topArtists.map(([, count]) => count));

  const saveSettings = (e: FormEvent) => {
    e.preventDefault();
    const value = siteName.trim() || 'Phumtify';
    window.localStorage.setItem('phumtify-site-name', value);
    setSavedName(value);
  };

  const pick =
    (setter: (file: File | null) => void) => (e: ChangeEvent<HTMLInputElement>) =>
      setter(e.target.files?.[0] || null);

  const handleAudioChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setAudio(file);
    if (!file) return;
    const baseName = file.name.replace(/\.[^/.]+$/, '').trim();
    const parts = baseName.split(/\s+-\s+/);
    if (parts.length >= 2) {
      if (!artist.trim()) setArtist(parts[0].trim());
      if (!title.trim()) setTitle(parts.slice(1).join(' - ').trim());
    } else if (baseName && !title.trim()) {
      setTitle(baseName);
    }
  };

  const handleCoverChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setCover(file);
    setCoverPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return file ? URL.createObjectURL(file) : null;
    });
  };

  async function deleteTrack(track: AdminTrack) {
    const client = supabase;
    if (!client || !window.confirm(`ลบเพลง “${track.title}” และไฟล์ที่เกี่ยวข้องใช่ไหม?`))
      return;
    setMessage('กำลังลบเพลง...');
    try {
      const files: Record<string, string[]> = { audio: [], covers: [], lyrics: [] };
      for (const [bucket, url] of Object.entries({
        audio: track.url,
        covers: track.cover_url,
        lyrics: track.lrc_url,
      })) {
        if (url) {
          const marker = `/storage/v1/object/public/${bucket}/`;
          const index = url.indexOf(marker);
          if (index >= 0) {
            files[bucket].push(decodeURIComponent(url.slice(index + marker.length)));
          }
        }
      }
      const result = await client.from('tracks').delete().eq('id', track.id);
      if (result.error) throw result.error;
      loadTracks();
      for (const bucket of Object.keys(files)) {
        if (files[bucket].length) {
          const removed = await client.storage.from(bucket).remove(files[bucket]);
          if (removed.error) throw removed.error;
        }
      }
      setMessage('ลบเพลงเรียบร้อยแล้ว');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'ลบเพลงไม่สำเร็จ');
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const client = supabase;
    const cleanTitle = title.trim();
    const cleanArtist = artist.trim();
    if (!client || !audio || !cleanTitle || !cleanArtist) {
      setMessage('กรุณาตั้งค่า Supabase และกรอกข้อมูลให้ครบ');
      return;
    }
    setBusy(true);
    setMessage('กำลังอัปโหลด...');
    try {
      const id = crypto.randomUUID();
      const upload = async (bucket: string, file: File, ext: string) => {
        const result = await client.storage
          .from(bucket)
          .upload(`${id}.${ext}`, file, {
            upsert: true,
            contentType: file.type || undefined,
          });
        if (result.error) throw result.error;
        return client.storage.from(bucket).getPublicUrl(`${id}.${ext}`).data
          .publicUrl;
      };
      const audioExt = audio.name.split('.').pop()?.toLowerCase() || 'mp3';
      const coverExt = cover?.name.split('.').pop()?.toLowerCase() || 'jpg';
      const url = await upload('audio', audio, audioExt);
      const cover_url = cover ? await upload('covers', cover, coverExt) : null;
      const lrc_url = lrc ? await upload('lyrics', lrc, 'lrc') : null;
      const result = await client
        .from('tracks')
        .insert({
          id,
          title: cleanTitle,
          artist: cleanArtist,
          url,
          cover_url,
          lrc_url,
        });
      if (result.error) throw result.error;
      setMessage('อัปโหลดสำเร็จแล้ว');
      setTitle('');
      setArtist('');
      setAudio(null);
      setCover(null);
      setLrc(null);
      setCoverPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      formRef.current?.reset();
      loadTracks();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'อัปโหลดไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="admin-page">
      <Link href="/" className="back-link">
        <ArrowLeft size={17} />
        กลับหน้าหลัก
      </Link>
      <div className="admin-shell">
        <header className="admin-top">
          <div>
            <p className="eyebrow">ADMIN DASHBOARD</p>
            <h1>{savedName || 'Phumtify'}</h1>
            <p>จัดการคลังเพลง วิเคราะห์ข้อมูล และตั้งค่าเว็บ</p>
          </div>
          <div className="admin-actions">
            <Link href="/" className="admin-outline">
              <ExternalLink size={15} />
              ดูหน้าเว็บ
            </Link>
            <Link href="/library" className="admin-outline">
              <ListMusic size={15} />
              คลังเพลง
            </Link>
          </div>
        </header>
        <div className="stats-grid">
          <div className="stat-card">
            <BarChart3 size={20} />
            <strong>{tracks.length}</strong>
            <span>เพลงทั้งหมด</span>
          </div>
          <div className="stat-card">
            <ListMusic size={20} />
            <strong>{Object.keys(artists).length}</strong>
            <span>ศิลปิน</span>
          </div>
          <div className="stat-card">
            <UploadCloud size={20} />
            <strong>{Object.keys(categories).length}</strong>
            <span>หมวดอัตโนมัติ</span>
          </div>
        </div>
        <div className="analytics-grid">
          <section className="analytics-card">
            <div className="analytics-title">
              <div>
                <p className="eyebrow">ANALYTICS</p>
                <h2>เพลงตามศิลปิน</h2>
              </div>
              <BarChart3 size={20} />
            </div>
            {topArtists.length ? (
              <div className="bar-chart">
                {topArtists.map(([name, count]) => (
                  <div className="bar-row" key={name}>
                    <span>{name}</span>
                    <div>
                      <i style={{ width: `${(count / maxArtistCount) * 100}%` }} />
                    </div>
                    <b>{count}</b>
                  </div>
                ))}
              </div>
            ) : (
              <p className="form-message">ยังไม่มีข้อมูลสำหรับกราฟ</p>
            )}
          </section>
          <section className="analytics-card">
            <div className="analytics-title">
              <div>
                <p className="eyebrow">SMART CATEGORIES</p>
                <h2>แยกหมวดอัตโนมัติ</h2>
              </div>
              <span className="auto-badge">AUTO</span>
            </div>
            <div className="category-grid">
              {Object.entries(categories).map(([name, count]) => (
                <div className="category-pill" key={name}>
                  <strong>{count}</strong>
                  <span>{name}</span>
                </div>
              ))}
            </div>
            <p className="analytics-note">
              ระบบวิเคราะห์จากชื่อเพลงและศิลปิน สามารถปรับหมวดเพิ่มได้ภายหลัง
            </p>
          </section>
        </div>
        <div className="admin-columns">
          <div className="admin-card">
            <div className="admin-heading">
              <UploadCloud size={25} />
              <div>
                <p className="eyebrow">LIBRARY MANAGEMENT</p>
                <h1>เพิ่มเพลงเข้าคลัง</h1>
              </div>
            </div>
            <form ref={formRef} onSubmit={submit}>
              <label>
                ชื่อเพลง
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="ชื่อเพลง"
                />
              </label>
              <label>
                ศิลปิน
                <input
                  value={artist}
                  onChange={(e) => setArtist(e.target.value)}
                  placeholder="ชื่อศิลปิน"
                />
              </label>
              <label>
                ไฟล์เสียง (MP3 / M4A / WAV)
                <input
                  type="file"
                  accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac"
                  onChange={handleAudioChange}
                />
              </label>
              <label>
                รูปปก <span className="optional">(ไม่บังคับ)</span>
                <input type="file" accept="image/*" onChange={handleCoverChange} />
              </label>
              {coverPreview && (
                <img
                  src={coverPreview}
                  alt="ตัวอย่างรูปปก"
                  style={{
                    width: 96,
                    height: 96,
                    objectFit: 'cover',
                    borderRadius: 10,
                    border: '1px solid #363646',
                  }}
                />
              )}
              <label>
                เนื้อเพลง LRC <span className="optional">(ไม่บังคับ)</span>
                <input
                  type="file"
                  accept=".lrc,text/plain"
                  onChange={pick(setLrc)}
                />
              </label>
              <button className="primary-button" disabled={busy}>
                {busy ? 'กำลังอัปโหลด...' : 'อัปโหลดเพลง'}
              </button>
              {message && <p className="form-message">{message}</p>}
            </form>
          </div>
          <div className={`admin-card admin-list ${showAllTracks ? 'show-all' : ''}`}>
            <div className="admin-heading">
              <ListMusic size={25} />
              <div>
                <p className="eyebrow">YOUR LIBRARY</p>
                <h2>เพลงในคลัง</h2>
              </div>
            </div>
            {loading ? (
              <p className="form-message">กำลังโหลดเพลงในคลัง...</p>
            ) : loadError ? (
              <div>
                <p className="form-message">โหลดรายการเพลงไม่สำเร็จ: {loadError}</p>
                <button
                  type="button"
                  className="admin-outline"
                  onClick={loadTracks}
                >
                  ลองโหลดใหม่
                </button>
              </div>
            ) : tracks.length ? (
              tracks.map((track) => (
                <div className="admin-track" key={track.id}>
                  <span>♪</span>
                  <div>
                    <strong>{track.title}</strong>
                    <small>{track.artist}</small>
                  </div>
                  <em>{categorize(track)}</em>
                  <button
                    type="button"
                    className="delete-track"
                    onClick={() => deleteTrack(track)}
                  >
                    ลบ
                  </button>
                </div>
              ))
            ) : (
              <p className="form-message">ยังไม่มีเพลงในคลัง</p>
            )}
            <button
              type="button"
              className="admin-outline admin-all-link"
              onClick={() => setShowAllTracks((value) => !value)}
            >
              <ListMusic size={15} />
              {showAllTracks ? 'ย่อรายการ' : 'ดูเพลงทั้งหมด'}
            </button>
            <div className="settings-box">
              <div className="admin-heading">
                <Settings size={20} />
                <h2>ตั้งค่าเว็บ</h2>
              </div>
              <form onSubmit={saveSettings}>
                <label>
                  ชื่อเว็บไซต์
                  <input
                    value={siteName}
                    onChange={(e) => setSiteName(e.target.value)}
                  />
                </label>
                <button className="primary-button">บันทึกชื่อเว็บ</button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}












