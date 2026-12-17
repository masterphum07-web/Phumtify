'use client';

import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BarChart3,
  ExternalLink,
  ListMusic,
  Lock,
  LogOut,
  Pencil,
  Search,
  Settings,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { LrcLibResult, searchLrcLib } from '@/lib/lrclib';
import { ItunesTrack, fetchCoverAsFile, searchItunes } from '@/lib/itunes';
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

type BatchItem = {
  uid: string;
  file: File;
  title: string;
  artist: string;
  status: 'pending' | 'uploading' | 'done' | 'error';
  error?: string;
  coverFile?: File | null;
  coverUrl?: string | null;
};

const categorize = (track: AdminTrack) => {
  const text = `${track.title} ${track.artist}`.toLowerCase();
  if (/work|focus|study|ทำงาน|เรียน/.test(text)) return 'ทำงาน / โฟกัส';
  if (/chill|sleep|lofi|พัก|นอน/.test(text)) return 'Chill / Relax';
  if (/love|รัก|ใจ|sad|เศร้า/.test(text)) return 'Love / Mood';
  if (/thai|ไทย/.test(text)) return 'เพลงไทย';
  return 'อื่นๆ';
};

function parseFilenameMetadata(filename: string): { title: string; artist: string } {
  const baseName = filename.replace(/\.[^/.]+$/, '').trim();
  const parts = baseName.split(/\s+-\s+/);
  if (parts.length >= 2) {
    return {
      artist: parts[0].trim(),
      title: parts.slice(1).join(' - ').trim(),
    };
  }
  return { title: baseName, artist: '' };
}

export default function AdminPage() {
  const [tracks, setTracks] = useState<AdminTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [siteName, setSiteName] = useState('Phumtify');
  const [savedName, setSavedName] = useState('');

  // Single upload state
  const [uploadMode, setUploadMode] = useState<'single' | 'batch'>('single');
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

  // iTunes & LRCLIB state (single upload)
  const [itunesResults, setItunesResults] = useState<ItunesTrack[]>([]);
  const [itunesBusy, setItunesBusy] = useState(false);
  const [itunesMsg, setItunesMsg] = useState('');
  const [lrcResults, setLrcResults] = useState<LrcLibResult[]>([]);
  const [lrcBusy, setLrcBusy] = useState(false);
  const [lrcSearchMsg, setLrcSearchMsg] = useState('');

  // Batch upload state
  const [batchItems, setBatchItems] = useState<BatchItem[]>([]);
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchMetaBusy, setBatchMetaBusy] = useState(false);
  const [batchMessage, setBatchMessage] = useState('');
  const batchInputRef = useRef<HTMLInputElement>(null);

  // Edit track state
  const [editingTrack, setEditingTrack] = useState<AdminTrack | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editArtist, setEditArtist] = useState('');
  const [editCover, setEditCover] = useState<File | null>(null);
  const [editCoverPreview, setEditCoverPreview] = useState<string | null>(null);
  const [editLrc, setEditLrc] = useState<File | null>(null);
  const [editBusy, setEditBusy] = useState(false);
  const [editMessage, setEditMessage] = useState('');
  const [editLrcResults, setEditLrcResults] = useState<LrcLibResult[]>([]);
  const [editLrcBusy, setEditLrcBusy] = useState(false);
  const [editItunesResults, setEditItunesResults] = useState<ItunesTrack[]>([]);
  const [editItunesBusy, setEditItunesBusy] = useState(false);

  // Optional Supabase Auth state
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authMsg, setAuthMsg] = useState('');

  useEffect(() => {
    const saved = window.localStorage.getItem('phumtify-site-name');
    if (saved) {
      setSiteName(saved);
      setSavedName(saved);
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (active) setSessionEmail(data.user?.email ?? null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessionEmail(session?.user?.email ?? null);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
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

  useEffect(() => {
    return () => {
      if (editCoverPreview) URL.revokeObjectURL(editCoverPreview);
    };
  }, [editCoverPreview]);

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
    const parsed = parseFilenameMetadata(file.name);
    if (parsed.artist && !artist.trim()) setArtist(parsed.artist);
    if (parsed.title && !title.trim()) setTitle(parsed.title);
  };

  const handleCoverChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setCover(file);
    setCoverPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return file ? URL.createObjectURL(file) : null;
    });
  };

  const handleEditCoverChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setEditCover(file);
    setEditCoverPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return file ? URL.createObjectURL(file) : null;
    });
  };

  async function handleSearchItunes() {
    if (!title.trim()) {
      setItunesMsg('กรุณากรอกชื่อเพลงก่อนค้นหา');
      return;
    }
    setItunesBusy(true);
    setItunesMsg('');
    setItunesResults([]);
    try {
      const results = await searchItunes(title, artist);
      setItunesResults(results);
      if (!results.length) {
        setItunesMsg('ไม่พบเพลงใน iTunes');
      }
    } catch (err) {
      setItunesMsg(
        err instanceof Error ? err.message : 'ค้นหา iTunes ไม่สำเร็จ',
      );
    } finally {
      setItunesBusy(false);
    }
  }

  async function applyItunesResult(item: ItunesTrack) {
    setTitle(item.trackName);
    setArtist(item.artistName);
    setItunesResults([]);
    setItunesMsg('กำลังดาวน์โหลดรูปปก HD...');
    try {
      const file = await fetchCoverAsFile(item.artworkUrl, `${item.trackId}.jpg`);
      setCover(file);
      setCoverPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(file);
      });
      setItunesMsg(`ดึงปก HD และข้อมูลจาก iTunes แล้ว: ${item.trackName}`);
    } catch (err) {
      setItunesMsg(
        err instanceof Error ? err.message : 'ดาวน์โหลดรูปปกไม่สำเร็จ',
      );
    }
  }

  async function handleSignIn(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !authEmail.trim() || !authPassword) return;
    setAuthBusy(true);
    setAuthMsg('');
    const { error } = await supabase.auth.signInWithPassword({
      email: authEmail.trim(),
      password: authPassword,
    });
    setAuthBusy(false);
    if (error) {
      setAuthMsg(error.message);
      return;
    }
    setAuthOpen(false);
    setAuthPassword('');
    setAuthMsg('');
  }

  async function handleSignOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
  }

  async function handleSearchLrc() {
    if (!title.trim()) {
      setLrcSearchMsg('กรุณากรอกชื่อเพลงก่อนค้นหา LRC');
      return;
    }
    setLrcBusy(true);
    setLrcSearchMsg('');
    setLrcResults([]);
    try {
      const results = await searchLrcLib(title, artist);
      setLrcResults(results.slice(0, 5));
      if (!results.length) {
        setLrcSearchMsg('ไม่พบเนื้อเพลงใน LRCLIB');
      }
    } catch (err) {
      setLrcSearchMsg(
        err instanceof Error ? err.message : 'ค้นหาเนื้อเพลงไม่สำเร็จ',
      );
    } finally {
      setLrcBusy(false);
    }
  }

  function applyLrcLibResult(res: LrcLibResult) {
    if (!res.syncedLyrics?.trim()) return;
    const file = new File([res.syncedLyrics], `${res.trackName}.lrc`, {
      type: 'text/plain',
    });
    setLrc(file);
    setLrcResults([]);
    setLrcSearchMsg(`แนบไฟล์ LRC จาก LRCLIB แล้ว: ${res.trackName}`);
  }

  const handleBatchFiles = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const added: BatchItem[] = files.map((file) => {
      const parsed = parseFilenameMetadata(file.name);
      return {
        uid: crypto.randomUUID(),
        file,
        title: parsed.title || file.name,
        artist: parsed.artist || 'Unknown Artist',
        status: 'pending',
      };
    });
    setBatchItems((prev) => [...prev, ...added]);
    setBatchMessage('');
  };

  async function enrichBatchMetadata() {
    const targets = batchItems.filter(
      (item) => item.status !== 'done' && !item.coverUrl,
    );
    if (!targets.length) {
      setBatchMessage('ทุกเพลงมีปกแล้วหรืออัปโหลดเสร็จแล้ว');
      return;
    }
    setBatchMetaBusy(true);
    let foundCount = 0;

    for (let i = 0; i < targets.length; i += 1) {
      const item = targets[i];
      setBatchMessage(`กำลังหาปก ${i + 1}/${targets.length}: ${item.title}...`);
      try {
        const results = await searchItunes(
          item.title,
          item.artist === 'Unknown Artist' ? '' : item.artist,
        );
        if (results[0]) {
          const match = results[0];
          let coverFile: File | null = null;
          try {
            coverFile = await fetchCoverAsFile(
              match.artworkUrl,
              `${match.trackId}.jpg`,
            );
          } catch {
            // Fallback to direct artworkUrl if blob download fails
          }
          foundCount += 1;
          setBatchItems((prev) =>
            prev.map((row) =>
              row.uid === item.uid
                ? {
                    ...row,
                    title: match.trackName,
                    artist: match.artistName,
                    coverUrl: match.artworkUrl,
                    coverFile,
                  }
                : row,
            ),
          );
        }
      } catch {
        // Ignore single-track lookup error and continue batch
      }
    }

    setBatchMetaBusy(false);
    setBatchMessage(`เติมปกและข้อมูลสำเร็จ ${foundCount}/${targets.length} เพลง`);
  }

  async function uploadBatch() {
    const client = supabase;
    if (!client || !batchItems.length) return;
    setBatchBusy(true);
    const targets = batchItems.filter((item) => item.status !== 'done');
    let doneCount = 0;

    for (let i = 0; i < targets.length; i += 1) {
      const item = targets[i];
      setBatchMessage(`กำลังอัปโหลด ${i + 1}/${targets.length}: ${item.title}...`);
      setBatchItems((prev) =>
        prev.map((row) =>
          row.uid === item.uid ? { ...row, status: 'uploading', error: undefined } : row,
        ),
      );
      try {
        const id = crypto.randomUUID();
        const audioExt = item.file.name.split('.').pop()?.toLowerCase() || 'mp3';
        const uploadRes = await client.storage
          .from('audio')
          .upload(`${id}.${audioExt}`, item.file, {
            upsert: true,
            contentType: item.file.type || undefined,
          });
        if (uploadRes.error) throw uploadRes.error;
        const url = client.storage
          .from('audio')
          .getPublicUrl(`${id}.${audioExt}`).data.publicUrl;

        let coverUrl: string | null = item.coverUrl ?? null;
        if (item.coverFile) {
          const coverUpload = await client.storage
            .from('covers')
            .upload(`${id}.jpg`, item.coverFile, {
              upsert: true,
              contentType: item.coverFile.type || 'image/jpeg',
            });
          if (!coverUpload.error) {
            coverUrl = client.storage.from('covers').getPublicUrl(`${id}.jpg`)
              .data.publicUrl;
          }
        }

        const insertRes = await client.from('tracks').insert({
          id,
          title: item.title.trim() || item.file.name,
          artist: item.artist.trim() || 'Unknown Artist',
          url,
          cover_url: coverUrl,
          lrc_url: null,
        });
        if (insertRes.error) throw insertRes.error;

        doneCount += 1;
        setBatchItems((prev) =>
          prev.map((row) =>
            row.uid === item.uid ? { ...row, status: 'done' } : row,
          ),
        );
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'อัปโหลดไม่สำเร็จ';
        setBatchItems((prev) =>
          prev.map((row) =>
            row.uid === item.uid ? { ...row, status: 'error', error: errMsg } : row,
          ),
        );
      }
    }

    setBatchBusy(false);
    setBatchMessage(`อัปโหลดเสร็จสิ้น ${doneCount}/${targets.length} เพลง`);
    if (batchInputRef.current) batchInputRef.current.value = '';
    loadTracks();
  }

  function openEdit(track: AdminTrack) {
    setEditingTrack(track);
    setEditTitle(track.title);
    setEditArtist(track.artist);
    setEditCover(null);
    setEditCoverPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setEditLrc(null);
    setEditMessage('');
    setEditLrcResults([]);
    setEditItunesResults([]);
  }

  async function handleSearchEditItunes() {
    if (!editTitle.trim()) return;
    setEditItunesBusy(true);
    setEditItunesResults([]);
    setEditMessage('');
    try {
      const results = await searchItunes(editTitle, editArtist);
      setEditItunesResults(results);
      if (!results.length) setEditMessage('ไม่พบเพลงใน iTunes');
    } catch (err) {
      setEditMessage(err instanceof Error ? err.message : 'ค้นหา iTunes ไม่สำเร็จ');
    } finally {
      setEditItunesBusy(false);
    }
  }

  async function applyEditItunesResult(item: ItunesTrack) {
    setEditTitle(item.trackName);
    setEditArtist(item.artistName);
    setEditItunesResults([]);
    setEditMessage('กำลังดาวน์โหลดรูปปก HD...');
    try {
      const file = await fetchCoverAsFile(item.artworkUrl, `${item.trackId}.jpg`);
      setEditCover(file);
      setEditCoverPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(file);
      });
      setEditMessage(`ดึงปก HD และข้อมูลจาก iTunes แล้ว: ${item.trackName}`);
    } catch (err) {
      setEditMessage(
        err instanceof Error ? err.message : 'ดาวน์โหลดรูปปกไม่สำเร็จ',
      );
    }
  }

  async function handleSearchEditLrc() {
    if (!editTitle.trim()) return;
    setEditLrcBusy(true);
    setEditLrcResults([]);
    setEditMessage('');
    try {
      const results = await searchLrcLib(editTitle, editArtist);
      setEditLrcResults(results.slice(0, 4));
      if (!results.length) setEditMessage('ไม่พบเนื้อเพลงใน LRCLIB');
    } catch (err) {
      setEditMessage(err instanceof Error ? err.message : 'ค้นหา LRC ไม่สำเร็จ');
    } finally {
      setEditLrcBusy(false);
    }
  }

  async function saveEdit(e: FormEvent) {
    e.preventDefault();
    const client = supabase;
    if (!client || !editingTrack) return;
    const cleanTitle = editTitle.trim();
    const cleanArtist = editArtist.trim();
    if (!cleanTitle || !cleanArtist) {
      setEditMessage('กรุณากรอกชื่อเพลงและศิลปิน');
      return;
    }
    setEditBusy(true);
    setEditMessage('กำลังบันทึก...');
    try {
      const payload: {
        title: string;
        artist: string;
        cover_url?: string;
        lrc_url?: string;
      } = {
        title: cleanTitle,
        artist: cleanArtist,
      };
      if (editCover) {
        const ext = editCover.name.split('.').pop()?.toLowerCase() || 'jpg';
        const path = `${editingTrack.id}-${Date.now()}.${ext}`;
        const up = await client.storage.from('covers').upload(path, editCover, {
          upsert: true,
          contentType: editCover.type || undefined,
        });
        if (up.error) throw up.error;
        payload.cover_url = client.storage.from('covers').getPublicUrl(path).data.publicUrl;
      }
      if (editLrc) {
        const path = `${editingTrack.id}.lrc`;
        const up = await client.storage.from('lyrics').upload(path, editLrc, {
          upsert: true,
          contentType: editLrc.type || 'text/plain',
        });
        if (up.error) throw up.error;
        payload.lrc_url = client.storage.from('lyrics').getPublicUrl(path).data.publicUrl;
      }

      const { data, error } = await client
        .from('tracks')
        .update(payload)
        .eq('id', editingTrack.id)
        .select();

      if (error || !data?.length) {
        setEditMessage(
          'บันทึกไม่สำเร็จ: Supabase ยังไม่ได้เปิดสิทธิ์แก้ไข (UPDATE) กรุณารันไฟล์ supabase/upgrade.sql ใน Supabase SQL Editor ก่อนครับ',
        );
        return;
      }

      setEditingTrack(null);
      setMessage('แก้ไขข้อมูลเพลงเรียบร้อยแล้ว');
      loadTracks();
    } catch (err) {
      setEditMessage(err instanceof Error ? err.message : 'แก้ไขไม่สำเร็จ');
    } finally {
      setEditBusy(false);
    }
  }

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
      const result = await client.from('tracks').insert({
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
      setItunesResults([]);
      setItunesMsg('');
      setLrcResults([]);
      setLrcSearchMsg('');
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
            {sessionEmail ? (
              <button
                type="button"
                className="admin-outline"
                onClick={handleSignOut}
              >
                <LogOut size={15} />
                {sessionEmail}
              </button>
            ) : (
              <button
                type="button"
                className="admin-outline"
                onClick={() => setAuthOpen((v) => !v)}
              >
                <Lock size={15} />
                เข้าสู่ระบบแอดมิน
              </button>
            )}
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

        {authOpen && !sessionEmail && (
          <section className="admin-auth-bar">
            <form onSubmit={handleSignIn}>
              <input
                type="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="อีเมลแอดมิน (Supabase Auth)"
              />
              <input
                type="password"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="รหัสผ่าน"
              />
              <button type="submit" className="primary-button" disabled={authBusy}>
                {authBusy ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
              </button>
            </form>
            {authMsg && <p className="form-message">{authMsg}</p>}
          </section>
        )}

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
            <div className="admin-tabs">
              <button
                type="button"
                className={uploadMode === 'single' ? 'active' : ''}
                onClick={() => setUploadMode('single')}
              >
                เพิ่มทีละเพลง
              </button>
              <button
                type="button"
                className={uploadMode === 'batch' ? 'active' : ''}
                onClick={() => setUploadMode('batch')}
              >
                อัปโหลดหลายเพลง
              </button>
            </div>

            {uploadMode === 'single' ? (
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
                <div className="lrclib-box">
                  <button
                    type="button"
                    className="admin-outline"
                    disabled={itunesBusy}
                    onClick={handleSearchItunes}
                  >
                    <Sparkles size={14} />
                    {itunesBusy
                      ? 'กำลังค้นหาจาก iTunes...'
                      : 'ค้นหาปก HD + ชื่อทางการ (iTunes)'}
                  </button>
                  {itunesMsg && <p className="form-message">{itunesMsg}</p>}
                  {itunesResults.length > 0 && (
                    <div className="itunes-results">
                      {itunesResults.map((item) => (
                        <button
                          key={item.trackId}
                          type="button"
                          onClick={() => applyItunesResult(item)}
                        >
                          <img src={item.artworkUrl} alt="" />
                          <span>
                            <strong>{item.trackName}</strong>
                            <small>
                              {item.artistName}
                              {item.collectionName ? ` • ${item.collectionName}` : ''}
                            </small>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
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
                <div className="lrclib-box">
                  <button
                    type="button"
                    className="admin-outline"
                    disabled={lrcBusy}
                    onClick={handleSearchLrc}
                  >
                    <Search size={14} />
                    {lrcBusy
                      ? 'กำลังค้นหา LRC...'
                      : 'ค้นหาเนื้อเพลง LRC อัตโนมัติ (LRCLIB)'}
                  </button>
                  {lrcSearchMsg && <p className="form-message">{lrcSearchMsg}</p>}
                  {lrcResults.length > 0 && (
                    <div className="lrclib-results">
                      {lrcResults.map((res) => (
                        <button
                          key={res.id}
                          type="button"
                          disabled={!res.syncedLyrics?.trim()}
                          onClick={() => applyLrcLibResult(res)}
                        >
                          <span>
                            <strong>{res.trackName}</strong>
                            <small>{res.artistName}</small>
                          </span>
                          <em>
                            {res.syncedLyrics?.trim() ? 'ซิงค์เวลา' : 'ไม่มีเวลา'}
                          </em>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <button className="primary-button" disabled={busy}>
                  {busy ? 'กำลังอัปโหลด...' : 'อัปโหลดเพลง'}
                </button>
                {message && <p className="form-message">{message}</p>}
              </form>
            ) : (
              <div className="batch-box">
                <label>
                  เลือกไฟล์เพลงหลายไฟล์พร้อมกัน
                  <input
                    ref={batchInputRef}
                    type="file"
                    multiple
                    accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac"
                    onChange={handleBatchFiles}
                  />
                </label>
                <p className="analytics-note">
                  ตั้งชื่อไฟล์แบบ “ศิลปิน - ชื่อเพลง.mp3” เพื่อให้ระบบแยกชื่อให้อัตโนมัติ
                </p>
                {batchItems.length > 0 && (
                  <>
                    <div className="batch-list">
                      {batchItems.map((item) => (
                        <div className="batch-item" key={item.uid}>
                          <div className="batch-row-head">
                            <span className="batch-thumb">
                              {item.coverUrl ? (
                                <img src={item.coverUrl} alt="" />
                              ) : (
                                '♪'
                              )}
                            </span>
                            <div className="batch-inputs">
                              <input
                                value={item.title}
                                disabled={batchBusy || batchMetaBusy || item.status === 'done'}
                                onChange={(e) =>
                                  setBatchItems((prev) =>
                                    prev.map((row) =>
                                      row.uid === item.uid
                                        ? { ...row, title: e.target.value }
                                        : row,
                                    ),
                                  )
                                }
                                placeholder="ชื่อเพลง"
                              />
                              <input
                                value={item.artist}
                                disabled={batchBusy || batchMetaBusy || item.status === 'done'}
                                onChange={(e) =>
                                  setBatchItems((prev) =>
                                    prev.map((row) =>
                                      row.uid === item.uid
                                        ? { ...row, artist: e.target.value }
                                        : row,
                                    ),
                                  )
                                }
                                placeholder="ศิลปิน"
                              />
                            </div>
                          </div>
                          <div className="batch-status">
                            <span>
                              {item.status === 'done'
                                ? 'สำเร็จ'
                                : item.status === 'uploading'
                                  ? 'กำลังส่ง...'
                                  : item.status === 'error'
                                    ? item.error || 'ผิดพลาด'
                                    : item.coverUrl
                                      ? 'พร้อม (มีปก HD)'
                                      : 'รอคิว'}
                            </span>
                            {!batchBusy && !batchMetaBusy && (
                              <button
                                type="button"
                                aria-label="ลบออกจากคิว"
                                onClick={() =>
                                  setBatchItems((prev) =>
                                    prev.filter((row) => row.uid !== item.uid),
                                  )
                                }
                              >
                                <X size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="batch-actions">
                      <button
                        type="button"
                        className="admin-outline"
                        disabled={batchBusy || batchMetaBusy}
                        onClick={enrichBatchMetadata}
                      >
                        <Sparkles size={15} />
                        {batchMetaBusy
                          ? 'กำลังเติมปก...'
                          : 'เติมปก + ชื่ออัตโนมัติ (iTunes)'}
                      </button>
                      <button
                        type="button"
                        className="primary-button"
                        disabled={batchBusy || batchMetaBusy}
                        onClick={uploadBatch}
                      >
                        {batchBusy
                          ? 'กำลังอัปโหลดชุดเพลง...'
                          : `อัปโหลดทั้งหมด (${batchItems.filter((x) => x.status !== 'done').length} เพลง)`}
                      </button>
                    </div>
                  </>
                )}
                {batchMessage && <p className="form-message">{batchMessage}</p>}
              </div>
            )}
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
                    className="edit-track"
                    onClick={() => openEdit(track)}
                    aria-label={`แก้ไข ${track.title}`}
                  >
                    <Pencil size={13} />
                    แก้ไข
                  </button>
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

      {editingTrack && (
        <div
          className="admin-modal-backdrop"
          onClick={() => !editBusy && setEditingTrack(null)}
        >
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>แก้ไขเพลง</h2>
              <button
                type="button"
                onClick={() => !editBusy && setEditingTrack(null)}
                aria-label="ปิดหน้าต่างแก้ไข"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={saveEdit}>
              <label>
                ชื่อเพลง
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                />
              </label>
              <label>
                ศิลปิน
                <input
                  value={editArtist}
                  onChange={(e) => setEditArtist(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="admin-outline"
                disabled={editItunesBusy}
                onClick={handleSearchEditItunes}
              >
                <Sparkles size={14} />
                {editItunesBusy
                  ? 'กำลังค้นหาจาก iTunes...'
                  : 'ค้นหาปก HD + ชื่อทางการ (iTunes)'}
              </button>
              {editItunesResults.length > 0 && (
                <div className="itunes-results">
                  {editItunesResults.map((item) => (
                    <button
                      key={item.trackId}
                      type="button"
                      onClick={() => applyEditItunesResult(item)}
                    >
                      <img src={item.artworkUrl} alt="" />
                      <span>
                        <strong>{item.trackName}</strong>
                        <small>
                          {item.artistName}
                          {item.collectionName ? ` • ${item.collectionName}` : ''}
                        </small>
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <label>
                เปลี่ยนรูปปก <span className="optional">(ไม่บังคับ)</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleEditCoverChange}
                />
              </label>
              {editCoverPreview && (
                <img
                  src={editCoverPreview}
                  alt="ตัวอย่างรูปปกใหม่"
                  style={{
                    width: 84,
                    height: 84,
                    objectFit: 'cover',
                    borderRadius: 10,
                    border: '1px solid #363646',
                  }}
                />
              )}
              <label>
                เปลี่ยนเนื้อเพลง LRC <span className="optional">(ไม่บังคับ)</span>
                <input
                  type="file"
                  accept=".lrc,text/plain"
                  onChange={pick(setEditLrc)}
                />
              </label>
              <button
                type="button"
                className="admin-outline"
                disabled={editLrcBusy}
                onClick={handleSearchEditLrc}
              >
                <Search size={14} />
                {editLrcBusy ? 'กำลังค้นหา LRC...' : 'ค้นหา LRC อัตโนมัติ (LRCLIB)'}
              </button>
              {editLrcResults.length > 0 && (
                <div className="lrclib-results">
                  {editLrcResults.map((res) => (
                    <button
                      key={res.id}
                      type="button"
                      disabled={!res.syncedLyrics?.trim()}
                      onClick={() => {
                        if (!res.syncedLyrics?.trim()) return;
                        setEditLrc(
                          new File([res.syncedLyrics], `${res.trackName}.lrc`, {
                            type: 'text/plain',
                          }),
                        );
                        setEditLrcResults([]);
                        setEditMessage(`แนบ LRC แล้ว: ${res.trackName}`);
                      }}
                    >
                      <span>
                        <strong>{res.trackName}</strong>
                        <small>{res.artistName}</small>
                      </span>
                      <em>{res.syncedLyrics?.trim() ? 'ซิงค์เวลา' : 'ไม่มีเวลา'}</em>
                    </button>
                  ))}
                </div>
              )}
              {editMessage && <p className="form-message">{editMessage}</p>}
              <div className="admin-modal-actions">
                <button
                  type="button"
                  className="admin-outline"
                  disabled={editBusy}
                  onClick={() => setEditingTrack(null)}
                >
                  ยกเลิก
                </button>
                <button type="submit" className="primary-button" disabled={editBusy}>
                  {editBusy ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}












