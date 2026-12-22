'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Download, Globe, Loader2, Play, RefreshCw, X } from 'lucide-react';
import { ELEARNING_LANGUAGES } from '@/lib/elearningLanguages';

interface Props {
  token: string;
  courseId: string;
  courseTitle: string;
  sourceLang?: string;
  onClose: () => void;
}

interface DubJobRow {
  jobId: string;
  targetCourseId: string;
  targetVideoId: string;
  targetLanguage: string;
  status: string;
  progressPercent: number;
  videoUrl: string;
  errorMessage: string;
  updatedAt: string;
}

const PILOT_LANGS = ['hi', 'mr', 'en', 'ja', 'es'];

export default function CourseMultiLangDubModal({
  token,
  courseId,
  courseTitle,
  sourceLang = 'hi',
  onClose,
}: Props) {
  const [selectedLangs, setSelectedLangs] = useState<string[]>(
    PILOT_LANGS.filter((l) => l !== sourceLang.toLowerCase())
  );
  const [jobs, setJobs] = useState<DubJobRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [queueing, setQueueing] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/e-learning/dub-course?sourceCourseId=${encodeURIComponent(courseId)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      if (data.success && Array.isArray(data.jobs)) {
        setJobs(data.jobs);
      }
    } finally {
      setLoading(false);
    }
  }, [token, courseId]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const toggleLang = (code: string) => {
    setSelectedLangs((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleQueueDubbing = async () => {
    if (selectedLangs.length === 0) return;
    setError('');
    setNotice('');
    setQueueing(true);
    try {
      const res = await fetch('/api/admin/e-learning/dub-course', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          sourceCourseId: courseId,
          targetLanguages: selectedLangs,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data?.error || 'Failed to queue dubbing jobs');
        return;
      }
      setNotice(data.message || `Queued ${data.queuedJobs} job(s).`);
      await fetchStatus();
    } catch {
      setError('Network error while queueing jobs');
    } finally {
      setQueueing(false);
    }
  };

  const handleDownloadKaggleNotebook = async () => {
    setError('');
    try {
      const res = await fetch('/api/admin/e-learning/dub-course?download=kaggle_notebook', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        setError('Could not download Kaggle notebook');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Swar_Yoga_Kaggle_Free_GPU_Worker.ipynb';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('Network error while downloading notebook');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-gray-900 rounded-2xl border border-gray-800 w-full max-w-3xl my-8 overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-gray-800 bg-gray-900">
          <div className="flex items-center gap-2.5">
            <Globe className="w-5 h-5 text-cyan-400" />
            <div>
              <h2 className="text-lg font-bold text-white">AI Multilingual Clone &amp; Dubbing</h2>
              <p className="text-xs text-gray-400 truncate max-w-md">{courseTitle}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-800 rounded-lg text-gray-400">
            <X size={20} />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
              {error}
            </div>
          )}
          {notice && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {/* Language Selector */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-gray-300 uppercase tracking-wider">
                Select Target Languages ({selectedLangs.length} selected)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedLangs(PILOT_LANGS.filter((l) => l !== sourceLang.toLowerCase()))}
                  className="px-2.5 py-1 rounded-lg bg-gray-800 hover:bg-gray-700 text-xs font-semibold text-cyan-300"
                >
                  Pilot 5 (HI, MR, EN, JA, ES)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedLangs(
                      ELEARNING_LANGUAGES.map((l) => l.code).filter((c) => c !== sourceLang.toLowerCase())
                    )
                  }
                  className="px-2.5 py-1 rounded-lg bg-gray-800 hover:bg-gray-700 text-xs font-semibold text-green-300"
                >
                  Select All ({ELEARNING_LANGUAGES.length - 1})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedLangs([])}
                  className="px-2.5 py-1 rounded-lg bg-gray-800 hover:bg-gray-700 text-xs font-semibold text-gray-300"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto p-3 rounded-xl bg-black border border-gray-800">
              {ELEARNING_LANGUAGES.map((lang) => {
                const isSource = lang.code.toLowerCase() === sourceLang.toLowerCase();
                const active = selectedLangs.includes(lang.code);
                const handleDownloadKaggleNotebook = async () => {
    setError('');
    try {
      const res = await fetch('/api/admin/e-learning/dub-course?download=kaggle_notebook', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        setError('Could not download Kaggle notebook');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Swar_Yoga_Kaggle_Free_GPU_Worker.ipynb';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('Network error while downloading notebook');
    }
  };

  return (
                  <button
                    key={lang.code}
                    type="button"
                    disabled={isSource}
                    onClick={() => toggleLang(lang.code)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                      isSource
                        ? 'bg-gray-800/40 text-gray-500 border-gray-800 cursor-not-allowed'
                        : active
                        ? 'bg-cyan-600 text-white border-cyan-500'
                        : 'bg-gray-900 text-gray-300 border-gray-700 hover:border-gray-500'
                    }`}
                  >
                    {lang.flag} {lang.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={fetchStatus}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-xs font-semibold text-gray-300"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Queue
            </button>

            <button
              type="button"
              disabled={queueing || selectedLangs.length === 0}
              onClick={handleQueueDubbing}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black text-xs sm:text-sm font-bold disabled:opacity-50"
            >
              {queueing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              <span>
                {queueing ? 'Queueing...' : `Queue AI Dubbing (${selectedLangs.length} Languages)`}
              </span>
            </button>
          </div>

          {/* Free Kaggle GPU Phase 2 Worker Card */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-950/60 to-cyan-950/60 border border-emerald-700/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-extrabold text-emerald-300">
                ⚡ Phase 2: Run With Free Kaggle GPU (₹0 • 30 hrs/week)
              </div>
              <p className="text-[11px] text-gray-300">
                Download this pre-configured notebook → upload at <strong>kaggle.com/code</strong> → turn ON{' '}
                <strong>Accelerator: GPU T4 x2</strong> &amp; <strong>Internet</strong> → click <strong>Run All</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadKaggleNotebook}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-extrabold shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Kaggle .ipynb</span>
            </button>
          </div>

          {/* Queue Status Table */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              GPU Worker Render Queue ({jobs.length} jobs)
            </h3>
            {jobs.length === 0 ? (
              <div className="p-4 rounded-xl bg-black border border-gray-800 text-xs text-gray-500 text-center">
                No dubbing jobs queued yet for this course. Select languages above and click Queue AI Dubbing.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-gray-800 bg-black">
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-900 text-gray-400">
                    <tr>
                      <th className="px-3 py-2">Lang</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Progress</th>
                      <th className="px-3 py-2">Output</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800 text-gray-300">
                    {jobs.slice(0, 30).map((j) => (
                      <tr key={j.jobId}>
                        <td className="px-3 py-2 font-bold uppercase">{j.targetLanguage}</td>
                        <td className="px-3 py-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              j.status === 'completed'
                                ? 'bg-green-500/20 text-green-300'
                                : j.status === 'failed'
                                ? 'bg-red-500/20 text-red-300'
                                : 'bg-cyan-500/20 text-cyan-300'
                            }`}
                          >
                            {j.status}
                          </span>
                        </td>
                        <td className="px-3 py-2">{j.progressPercent}%</td>
                        <td className="px-3 py-2">
                          {j.videoUrl ? (
                            <a
                              href={j.videoUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-cyan-400 hover:underline font-semibold"
                            >
                              Watch MP4
                            </a>
                          ) : j.errorMessage ? (
                            <span className="text-red-400 truncate max-w-xs inline-block">
                              {j.errorMessage}
                            </span>
                          ) : (
                            <span className="text-gray-500">Waiting for GPU worker</span>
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
