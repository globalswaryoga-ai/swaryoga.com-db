'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Download, Loader2, Play, RefreshCw, Video, X } from 'lucide-react';
import { ELEARNING_LANGUAGES } from '@/lib/elearningLanguages';

interface Props {
  token: string;
  scriptText: string;
  sourceLang: string;
  topicLabel?: string;
  onClose: () => void;
}

const TWIN_PRESETS = [
  { id: 'twin_1', label: 'Twin 1 — Modi Jacket', url: 'https://swaryogacrm.b-cdn.net/avatar-twins/twin_1_video.mp4' },
  { id: 'twin_2', label: 'Twin 2 — White Shirt', url: 'https://swaryogacrm.b-cdn.net/avatar-twins/twin_2_video.mp4' },
  { id: 'twin_3', label: 'Twin 3 — Golden Kurta', url: 'https://swaryogacrm.b-cdn.net/avatar-twins/twin_3_video.mp4' },
  { id: 'twin_4', label: 'Twin 4 — Blue Sadhana', url: 'https://swaryogacrm.b-cdn.net/avatar-twins/twin_4_video.mp4' },
  { id: 'twin_5', label: 'Twin 5 — Face Close-Up', url: 'https://swaryogacrm.b-cdn.net/avatar-twins/twin_5_video.mp4' },
];

const PILOT_LANGS = ['hi', 'mr', 'en', 'ja', 'es'];

export default function RagMultiLangVideoModal({
  token,
  scriptText,
  sourceLang,
  topicLabel,
  onClose,
}: Props) {
  const [selectedLangs, setSelectedLangs] = useState<string[]>(PILOT_LANGS);
  const [sourceVideoUrl, setSourceVideoUrl] = useState(TWIN_PRESETS[0].url);
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [queueing, setQueueing] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/crm/mohan-rag/render-multilang', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success && Array.isArray(json.jobs)) {
        setJobs(json.jobs);
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const toggleLang = (code: string) => {
    setSelectedLangs((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleQueue = async () => {
    if (!scriptText.trim() || selectedLangs.length === 0) return;
    setError('');
    setNotice('');
    setQueueing(true);
    try {
      const res = await fetch('/api/admin/crm/mohan-rag/render-multilang', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          script: scriptText,
          sourceLang: sourceLang || 'hi',
          targetLanguages: selectedLangs,
          sourceVideoUrl,
          title: topicLabel || 'Mohan RAG Script',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error || 'Could not queue Mohan Sir clone videos');
        return;
      }
      setNotice(json.message || `Queued ${json.queuedCount} videos!`);
      await fetchJobs();
    } catch {
      setError('Network error while queueing Mohan clone videos');
    } finally {
      setQueueing(false);
    }
  };

  const handleDownloadKaggle = async () => {
    setError('');
    const res = await fetch('/api/admin/e-learning/dub-course?download=kaggle_notebook', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      setError('Could not download Kaggle notebook (requires Super Admin token)');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Swar_Yoga_Kaggle_Free_GPU_Worker.ipynb';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl my-8 text-white">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Video className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="text-base font-black">Mohan Sir Voice-Clone Video Studio</h3>
              <p className="text-xs text-slate-400 truncate max-w-md">
                {topicLabel || 'Active Corpus Script'} • Clones Mohan Sir&apos;s voice &amp; translates into selected languages
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-slate-800 text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-300">
              {error}
            </div>
          )}
          {notice && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {/* Select Twin Look */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
              1. Choose Mohan Sir Twin Footage
            </label>
            <div className="flex flex-wrap gap-2">
              {TWIN_PRESETS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSourceVideoUrl(t.url)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    sourceVideoUrl === t.url
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-slate-800 text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Select Target Languages */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                2. Target Languages ({selectedLangs.length} selected)
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedLangs(PILOT_LANGS)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-cyan-300 cursor-pointer"
                >
                  Pilot 5
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedLangs(ELEARNING_LANGUAGES.slice(0, 15).map((l) => l.code))}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-emerald-300 cursor-pointer"
                >
                  Top 15 Global
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedLangs([])}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-3 rounded-xl bg-slate-950 border border-slate-800">
              {ELEARNING_LANGUAGES.map((lang) => {
                const active = selectedLangs.includes(lang.code);
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => toggleLang(lang.code)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                      active
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    {lang.flag} {lang.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={handleDownloadKaggle}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-300 text-xs font-bold cursor-pointer"
            >
              <Download className="w-4 h-4" /> Download Free Kaggle GPU (.ipynb)
            </button>

            <button
              type="button"
              disabled={queueing || selectedLangs.length === 0 || !scriptText.trim()}
              onClick={handleQueue}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-black disabled:opacity-50 cursor-pointer"
            >
              {queueing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              <span>{queueing ? 'Translating & Queueing...' : `Queue ${selectedLangs.length} Mohan Clone Video(s)`}</span>
            </button>
          </div>

          {/* Live Queue Status */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Render Queue ({jobs.length} recent)
              </span>
              <button
                type="button"
                onClick={fetchJobs}
                className="inline-flex items-center gap-1 text-xs font-bold text-cyan-300 hover:underline cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
              </button>
            </div>
            {jobs.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-900 text-slate-400">
                    <tr>
                      <th className="px-3 py-2">Lang</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Output</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300">
                    {jobs.slice(0, 12).map((j) => (
                      <tr key={j.id}>
                        <td className="px-3 py-2 font-bold uppercase">{j.language}</td>
                        <td className="px-3 py-2">{j.status} ({j.progressPercent}%)</td>
                        <td className="px-3 py-2">
                          {j.videoUrl ? (
                            <a href={j.videoUrl} target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline font-bold">
                              Watch MP4
                            </a>
                          ) : j.errorMessage ? (
                            <span className="text-rose-400">{j.errorMessage}</span>
                          ) : (
                            <span className="text-slate-500">Ready for GPU worker</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
