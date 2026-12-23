'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Download, Layers, Loader2, Play, RefreshCw, Scissors, Video, X } from 'lucide-react';
import { ELEARNING_LANGUAGES } from '@/lib/elearningLanguages';
import { MOHAN_10_KURTA_MODELS, MOHAN_MASTER_CLEAN_VOICE_URL } from '@/lib/avatarStudio/mohanKurtaModels';

interface Props {
  token: string;
  scriptText: string;
  sourceLang: string;
  topicLabel?: string;
  onClose: () => void;
}

const PILOT_LANGS = ['hi', 'mr', 'en', 'ja', 'es'];

export default function RagMultiLangVideoModal({
  token,
  scriptText,
  sourceLang,
  topicLabel,
  onClose,
}: Props) {
  const defaultModel = MOHAN_10_KURTA_MODELS[4] || MOHAN_10_KURTA_MODELS[0];
  const [selectedModelId, setSelectedModelId] = useState<string>(defaultModel.id);
  const [sourceVideoUrl, setSourceVideoUrl] = useState(defaultModel.videoUrl);
  const [targetPortraitUrl, setTargetPortraitUrl] = useState(defaultModel.portraitUrl);
  const [animatePortrait, setAnimatePortrait] = useState(false);

  const [selectedLangs, setSelectedLangs] = useState<string[]>(PILOT_LANGS);
  const [splitIntoParts, setSplitIntoParts] = useState(false);
  const [partsCount, setPartsCount] = useState<3 | 4>(3);
  const [splitParts, setSplitParts] = useState<Array<{ partNumber: number; title: string; script: string; estimatedMinutes: number }>>([]);
  const [splitting, setSplitting] = useState(false);

  const [jobs, setJobs] = useState<any[]>([]);
  const [selectedAssembleIds, setSelectedAssembleIds] = useState<string[]>([]);
  const [assembling, setAssembling] = useState(false);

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

  const handleSelectModel = (model: (typeof MOHAN_10_KURTA_MODELS)[number]) => {
    setSelectedModelId(model.id);
    setSourceVideoUrl(model.videoUrl);
    setTargetPortraitUrl(model.portraitUrl);
  };

  const handleSplitTopic = async () => {
    if (!scriptText.trim()) return;
    setError('');
    setNotice('');
    setSplitting(true);
    try {
      const res = await fetch('/api/admin/crm/mohan-rag/assemble-topic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          action: 'split_topic',
          script: scriptText,
          partsCount,
          sourceLang: sourceLang || 'hi',
          topicTitle: topicLabel || 'Swar Yoga Master Topic',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error || 'Could not split lecture into 10-min topic parts');
        return;
      }
      setSplitParts(json.parts || []);
      setSplitIntoParts(true);
      setNotice(`Prepared ${json.parts?.length || partsCount} sequential parts (~10m target each) with emotion & pause cues!`);
    } catch {
      setError('Network error while splitting topic parts');
    } finally {
      setSplitting(false);
    }
  };

  const handleQueue = async () => {
    if (!scriptText.trim() || selectedLangs.length === 0) return;
    setError('');
    setNotice('');
    setQueueing(true);
    try {
      const scriptsToQueue =
        splitIntoParts && splitParts.length > 0
          ? splitParts
          : [{ partNumber: 1, title: topicLabel || 'Mohan RAG Script', script: scriptText, estimatedMinutes: 10 }];

      let totalQueued = 0;
      for (const part of scriptsToQueue) {
        const res = await fetch('/api/admin/crm/mohan-rag/render-multilang', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            script: part.script,
            sourceLang: sourceLang || 'hi',
            targetLanguages: selectedLangs,
            sourceVideoUrl: sourceVideoUrl.trim(),
            targetPortraitUrl: animatePortrait ? targetPortraitUrl.trim() : undefined,
            animatePortrait,
            referenceVoiceUrl: MOHAN_MASTER_CLEAN_VOICE_URL,
            title: part.title,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setError(json?.error || `Could not queue part ${part.partNumber}`);
          return;
        }
        totalQueued += Number(json.queuedCount || 0);
      }
      setNotice(`Queued ${totalQueued} video job(s) (${scriptsToQueue.length} part(s) × ${selectedLangs.length} language(s)) with Edge-TTS + OpenVoice v2 & bold subtitles!`);
      await fetchJobs();
    } catch {
      setError('Network error while queueing Mohan clone videos');
    } finally {
      setQueueing(false);
    }
  };

  const handleAssembleCourse = async () => {
    if (selectedAssembleIds.length === 0) return;
    setError('');
    setNotice('');
    setAssembling(true);
    try {
      const firstSelected = jobs.find((j) => selectedAssembleIds.includes(j.id));
      const res = await fetch('/api/admin/crm/mohan-rag/assemble-topic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          action: 'publish_to_elearning',
          topicTitle: topicLabel || 'Swar Yoga Master Topic',
          language: firstSelected?.language || sourceLang || 'hi',
          jobIds: selectedAssembleIds,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error || 'Could not assemble completed parts into E-Learning course');
        return;
      }
      setNotice(json.message || 'Published topic parts into draft E-Learning course!');
      setSelectedAssembleIds([]);
    } catch {
      setError('Network error assembling E-Learning topic');
    } finally {
      setAssembling(false);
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

  const activeModel = MOHAN_10_KURTA_MODELS.find((m) => m.id === selectedModelId);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-4xl w-full overflow-hidden shadow-2xl my-8 text-white">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Video className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="text-base font-black">Mohan Sir 10-Model AI Clone &amp; 43-Lang Studio</h3>
              <p className="text-xs text-slate-400 truncate max-w-lg">
                {topicLabel || 'Active Corpus Script'} • Zero-garble OpenVoice v2 + 60s Chunking + Bold Subtitles
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-slate-800 text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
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

          {/* 1. 10 Mohan Sir Kurta Models */}
          <div className="space-y-2.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
              1. Select Mohan Sir Kurta / Studio Model (10 Models)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {MOHAN_10_KURTA_MODELS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectModel(m)}
                  className={`px-3 py-2 rounded-xl text-left text-xs border transition cursor-pointer ${
                    selectedModelId === m.id
                      ? 'bg-emerald-500/20 text-white border-emerald-400 ring-1 ring-emerald-400'
                      : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <div className="font-bold flex items-center justify-between gap-2">
                    <span className="truncate">{m.name}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded ${m.isLiveFootage ? 'bg-emerald-500/25 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                      {m.isLiveFootage ? 'Live Clip' : 'Slot Ready'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">{m.kurtaStyle} • {m.mood}</div>
                </button>
              ))}
            </div>
            {activeModel?.notes && (
              <p className="text-[11px] text-amber-300">{activeModel.notes}</p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <input
                type="url"
                value={sourceVideoUrl}
                onChange={(e) => setSourceVideoUrl(e.target.value)}
                placeholder="Custom Kurta 1080p MP4 URL"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
              />
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer px-2">
                <input
                  type="checkbox"
                  checked={animatePortrait}
                  onChange={(e) => setAnimatePortrait(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-800 text-emerald-500"
                />
                <span>Animate custom portrait photo (LivePortrait)</span>
              </label>
            </div>
            {animatePortrait && (
              <input
                type="url"
                value={targetPortraitUrl}
                onChange={(e) => setTargetPortraitUrl(e.target.value)}
                placeholder="https://swaryogacrm.b-cdn.net/.../mohan_portrait.jpg"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
              />
            )}
          </div>

          {/* 2. Optional 30-40 Min Topic Splitter into 3-4 x 10 Min Parts */}
          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                <Layers className="w-4 h-4 text-cyan-400" />
                <span>Long Lecture Modular Builder (10m Parts → 30–40m Topic)</span>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={partsCount}
                  onChange={(e) => setPartsCount(Number(e.target.value) === 4 ? 4 : 3)}
                  className="rounded-lg bg-slate-800 border border-slate-700 px-2 py-1 text-xs text-white"
                >
                  <option value={3}>3 Parts (30 min)</option>
                  <option value={4}>4 Parts (40 min)</option>
                </select>
                <button
                  type="button"
                  disabled={splitting || !scriptText.trim()}
                  onClick={handleSplitTopic}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                >
                  {splitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Scissors className="w-3.5 h-3.5" />}
                  <span>Split Into {partsCount} × 10m Parts</span>
                </button>
              </div>
            </div>
            {splitParts.length > 0 && (
              <div className="space-y-1 text-[11px] text-slate-300 pt-1">
                {splitParts.map((p) => (
                  <div key={p.partNumber} className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between">
                    <span className="font-semibold">{p.title}</span>
                    <span className="text-emerald-300">~{p.estimatedMinutes}m ({p.script.length} chars)</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Select Target Languages */}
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
                  onClick={() => setSelectedLangs(ELEARNING_LANGUAGES.map((l) => l.code))}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-amber-300 cursor-pointer"
                >
                  All 43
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
              <Download className="w-4 h-4" /> Download Kaggle GPU Test (.ipynb)
            </button>

            <button
              type="button"
              disabled={queueing || selectedLangs.length === 0 || !scriptText.trim()}
              onClick={handleQueue}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-black disabled:opacity-50 cursor-pointer"
            >
              {queueing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              <span>
                {queueing
                  ? 'Translating & Queueing...'
                  : `Queue ${splitIntoParts && splitParts.length > 0 ? `${splitParts.length} Parts × ` : ''}${selectedLangs.length} Lang(s)`}
              </span>
            </button>
          </div>

          {/* Live Queue Status & 30-40m E-Learning Course Assembly */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Render Queue ({jobs.length} recent)
              </span>
              <div className="flex items-center gap-2">
                {selectedAssembleIds.length > 0 && (
                  <button
                    type="button"
                    disabled={assembling}
                    onClick={handleAssembleCourse}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer disabled:opacity-50"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{assembling ? 'Publishing...' : `Publish ${selectedAssembleIds.length} Part(s) to E-Learning`}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={fetchJobs}
                  className="inline-flex items-center gap-1 text-xs font-bold text-cyan-300 hover:underline cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
                </button>
              </div>
            </div>
            {jobs.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-900 text-slate-400">
                    <tr>
                      <th className="px-3 py-2 w-8">Mix</th>
                      <th className="px-3 py-2">Lang</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Output</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300">
                    {jobs.slice(0, 15).map((j) => {
                      const canMix = j.status === 'completed' && Boolean(j.videoUrl);
                      const checked = selectedAssembleIds.includes(j.id);
                      return (
                        <tr key={j.id}>
                          <td className="px-3 py-2">
                            {canMix && (
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setSelectedAssembleIds((prev) =>
                                    prev.includes(j.id) ? prev.filter((x) => x !== j.id) : [...prev, j.id]
                                  )
                                }
                              />
                            )}
                          </td>
                          <td className="px-3 py-2 font-bold uppercase">{j.language}</td>
                          <td className="px-3 py-2">{j.status} ({j.progressPercent}%)</td>
                          <td className="px-3 py-2">
                            {j.videoUrl ? (
                              <a href={j.videoUrl} target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline font-bold">
                                Watch MP4 ({Math.round(j.durationSeconds || 0)}s)
                              </a>
                            ) : j.errorMessage ? (
                              <span className="text-rose-400">{j.errorMessage}</span>
                            ) : (
                              <span className="text-slate-500">Ready for GPU worker</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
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
