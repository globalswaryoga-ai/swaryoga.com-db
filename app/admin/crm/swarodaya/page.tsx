'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import {
  CheckCircle2,
  Download,
  Edit2,
  ExternalLink,
  Eye,
  EyeOff,
  FileUp,
  Globe,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import {
  SWARODAYA_CATEGORIES,
  SWARODAYA_CHAPTERS,
  type SwarodayaCategoryKey,
  type SwarodayaCategoryMeta,
  type SwarodayaChapterKey,
} from '@/lib/swarodayaConstants';

interface SwarodayaVerse {
  id: string;
  _id: string;
  chapter: SwarodayaChapterKey;
  shlokNumber: number;
  category: SwarodayaCategoryKey;
  headingHi?: string;
  headingEn?: string;
  reference?: string;
  originalText: string;
  meaningHi: string;
  meaningEn: string;
  doHi?: string;
  dontHi?: string;
  doEn?: string;
  dontEn?: string;
  isPublished: boolean;
}

const emptyForm = (defaultChapter: SwarodayaChapterKey = 'swara') => ({
  id: '',
  chapter: defaultChapter,
  shlokNumber: 1,
  category: 'ida_chandra' as SwarodayaCategoryKey,
  headingHi: '',
  headingEn: '',
  reference: '',
  originalText: '',
  meaningHi: '',
  meaningEn: '',
  doHi: '',
  dontHi: '',
  doEn: '',
  dontEn: '',
  isPublished: true,
});

const emptyCategoryForm = () => ({
  titleHi: '',
  titleEn: '',
  descriptionHi: '',
  descriptionEn: '',
  doSummaryHi: '',
  dontSummaryHi: '',
  doSummaryEn: '',
  dontSummaryEn: '',
});

export default function CrmSwarodayaPage() {
  const token = useAuth();
  const [verses, setVerses] = useState<SwarodayaVerse[]>([]);
  const [categories, setCategories] = useState<SwarodayaCategoryMeta[]>(SWARODAYA_CATEGORIES);
  const [countsByChapter, setCountsByChapter] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [activeChapter, setActiveChapter] = useState<SwarodayaChapterKey | 'all'>('swara');
  const [activeCategory, setActiveCategory] = useState<SwarodayaCategoryKey | 'all'>('all');
  const [lang, setLang] = useState<'hi' | 'en' | 'both'>('both');
  const [search, setSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(40);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm('swara'));

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catForm, setCatForm] = useState(emptyCategoryForm());

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkJson, setBulkJson] = useState('');
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const fetchVerses = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/crm/swarodaya', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const data = await res.json();
      if (data?.success) {
        setVerses(Array.isArray(data.verses) ? data.verses : []);
        if (Array.isArray(data.categories) && data.categories.length > 0) {
          setCategories(data.categories);
        }
        setCountsByChapter(data.countsByChapter || {});
      }
    } catch (err) {
      console.error('Failed to load Swarodaya CRM:', err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchVerses();
  }, [fetchVerses]);

  const filteredVerses = useMemo(() => {
    return verses.filter((v) => {
      if (activeChapter !== 'all' && v.chapter !== activeChapter) return false;
      if (activeCategory !== 'all' && v.category !== activeCategory) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          v.originalText.toLowerCase().includes(q) ||
          (v.headingHi || '').toLowerCase().includes(q) ||
          (v.headingEn || '').toLowerCase().includes(q) ||
          v.meaningHi.toLowerCase().includes(q) ||
          v.meaningEn.toLowerCase().includes(q) ||
          (v.reference || '').toLowerCase().includes(q) ||
          String(v.shlokNumber).includes(q)
        );
      }
      return true;
    });
  }, [verses, activeChapter, activeCategory, search]);

  useEffect(() => {
    setVisibleCount(40);
  }, [activeChapter, activeCategory, search]);

  const displayedVerses = useMemo(
    () => filteredVerses.slice(0, visibleCount),
    [filteredVerses, visibleCount]
  );

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const v of verses) {
      if (activeChapter === 'all' || v.chapter === activeChapter) {
        map[v.category] = (map[v.category] || 0) + 1;
      }
    }
    return map;
  }, [verses, activeChapter]);

  const openCreateModal = () => {
    const chToUse: SwarodayaChapterKey = activeChapter === 'all' ? 'swara' : activeChapter;
    const nextNum =
      verses
        .filter((v) => v.chapter === chToUse)
        .reduce((max, v) => Math.max(max, v.shlokNumber || 0), 0) + 1;
    setForm({
      ...emptyForm(chToUse),
      shlokNumber: nextNum,
      category: activeCategory === 'all' ? 'ida_chandra' : activeCategory,
    });
    setModalOpen(true);
  };

  const openEditModal = (v: SwarodayaVerse) => {
    setForm({
      id: v.id,
      chapter: v.chapter,
      shlokNumber: v.shlokNumber,
      category: v.category,
      headingHi: v.headingHi || '',
      headingEn: v.headingEn || '',
      reference: v.reference || '',
      originalText: v.originalText,
      meaningHi: v.meaningHi,
      meaningEn: v.meaningEn,
      doHi: v.doHi || '',
      dontHi: v.dontHi || '',
      doEn: v.doEn || '',
      dontEn: v.dontEn || '',
      isPublished: v.isPublished,
    });
    setModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/crm/swarodaya', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'create_category',
          ...catForm,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Failed to add category');
      setCatModalOpen(false);
      setCatForm(emptyCategoryForm());
      showToast('New Swarodaya category added to Bunny DB');
      await fetchVerses();
    } catch (err: any) {
      alert(err?.message || 'Failed to add category');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    try {
      const isEdit = Boolean(form.id);
      const res = await fetch('/api/admin/crm/swarodaya', {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Save failed');
      setModalOpen(false);
      showToast(isEdit ? 'Shlok updated in Bunny DB' : 'Shlok added to Bunny DB');
      await fetchVerses();
    } catch (err: any) {
      alert(err?.message || 'Failed to save shlok');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (v: SwarodayaVerse) => {
    if (!token) return;
    try {
      const res = await fetch('/api/admin/crm/swarodaya', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: v.id, isPublished: !v.isPublished }),
      });
      if (res.ok) {
        setVerses((prev) =>
          prev.map((row) => (row.id === v.id ? { ...row, isPublished: !v.isPublished } : row))
        );
        showToast(!v.isPublished ? 'Published to website' : 'Moved to Draft');
      }
    } catch {
      alert('Failed to update publish status');
    }
  };

  const handleDelete = async (id: string) => {
    if (!token || !confirm('Delete this Swarodaya shlok permanently?')) return;
    try {
      const res = await fetch(`/api/admin/crm/swarodaya?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        showToast('Deleted successfully');
        await fetchVerses();
      }
    } catch {
      alert('Failed to delete');
    }
  };

  const handleBulkImport = async () => {
    if (!token || !bulkJson.trim()) return;
    setSaving(true);
    try {
      const parsed = JSON.parse(bulkJson);
      if (!Array.isArray(parsed)) throw new Error('JSON must be an array [ {...}, ... ]');
      const res = await fetch('/api/admin/crm/swarodaya', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'bulk_import',
          defaultChapter: activeChapter === 'all' ? 'swara' : activeChapter,
          defaultCategory: activeCategory === 'all' ? 'daily_karma' : activeCategory,
          items: parsed,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Bulk import failed');
      setBulkOpen(false);
      setBulkJson('');
      showToast(`Imported ${json.imported || 0} shlokas`);
      await fetchVerses();
    } catch (err: any) {
      alert(err?.message || 'Invalid JSON format');
    } finally {
      setSaving(false);
    }
  };

  const selectedChapterMeta = SWARODAYA_CHAPTERS.find((b) => b.key === activeChapter);
  const selectedCategoryMeta = categories.find((c) => c.key === activeCategory);

  return (
    <div lang="hi" className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 space-y-6 font-devanagari">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-teal-600 text-white text-sm font-bold px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-teal-900/80 to-emerald-900/70 border border-teal-700/50 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-lg">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-300">
            <Wind className="w-4 h-4" />
            <span>CRM Swara Yoga Studio • Bunny DB</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
            Pavana Vijaya Swarodaya (पवनविजय स्वरोदय)
          </h1>
          <p className="text-xs sm:text-sm text-cyan-100/80 mt-1">
            Manage all 8 chapters (excluding Vashikaran) across {categories.length} categories with topic headings in Hindi &amp; English.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center bg-black/30 p-1 rounded-xl border border-white/15 text-xs font-bold">
            <button
              type="button"
              onClick={() => setLang('hi')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${lang === 'hi' ? 'bg-cyan-400 text-slate-950' : 'text-slate-200 hover:text-white'}`}
            >
              हिन्दी
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${lang === 'en' ? 'bg-cyan-400 text-slate-950' : 'text-slate-200 hover:text-white'}`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang('both')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${lang === 'both' ? 'bg-cyan-400 text-slate-950' : 'text-slate-200 hover:text-white'}`}
            >
              Both
            </button>
          </div>

          <Link
            href="/swarodaya"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-bold border border-white/20 transition"
          >
            <ExternalLink className="w-4 h-4" />
            <span>View Website</span>
          </Link>

          <a
            href="/downloads/graha-swar-yoga-guide.pdf"
            download="Graha-Swar-Yoga-Guide.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-bold shadow-sm transition"
          >
            <Download className="w-4 h-4" />
            <span>Graha &amp; Swara PDF</span>
          </a>

          <button
            type="button"
            onClick={() => setCatModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 text-xs sm:text-sm font-bold border border-cyan-400/40 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Category (नया विषय)</span>
          </button>

          <button
            type="button"
            onClick={() => setBulkOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs sm:text-sm font-bold border border-slate-600 transition cursor-pointer"
          >
            <FileUp className="w-4 h-4" />
            <span>Bulk Import</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-extrabold shadow-md transition cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Add Shlok</span>
          </button>
        </div>
      </div>

      {/* Chapter Tabs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {SWARODAYA_CHAPTERS.map((ch) => {
          const active = activeChapter === ch.key;
          return (
            <button
              key={ch.key}
              type="button"
              onClick={() => setActiveChapter(ch.key)}
              className={`text-left p-3.5 rounded-2xl border transition cursor-pointer ${
                active
                  ? 'bg-teal-600/25 border-cyan-400 shadow-lg ring-1 ring-cyan-400/50'
                  : 'bg-slate-900 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-extrabold text-white">
                  {lang === 'hi' ? ch.titleHi : ch.titleEn}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-800 text-cyan-300 border border-slate-700 shrink-0">
                  {countsByChapter[ch.key] || 0}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                {lang === 'hi' ? ch.subtitleHi : ch.subtitleEn}
              </p>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setActiveChapter('all')}
          className={`text-left p-3.5 rounded-2xl border transition cursor-pointer ${
            activeChapter === 'all'
              ? 'bg-cyan-500/20 border-cyan-400 shadow-lg'
              : 'bg-slate-900 border-slate-800 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-extrabold text-white">All 8 Chapters</span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-800 text-amber-300 border border-slate-700">
              {verses.length} total
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">View &amp; search complete Swarodaya text together.</p>
        </button>
      </div>

      {/* Category Filters + Search */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-200 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-400" />
            <span>
              {categories.length} Categories {selectedChapterMeta ? `in ${selectedChapterMeta.titleHi}` : ''}
            </span>
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search shlok, heading, or meaning..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeCategory === 'all' ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            All Categories ({Object.values(categoryCounts).reduce((a, b) => a + b, 0)})
          </button>

          {categories.map((cat) => {
            const active = activeCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setActiveCategory(cat.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  active ? 'bg-teal-400 text-slate-950 shadow' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {lang === 'hi' ? cat.titleHi : cat.titleEn} ({categoryCounts[cat.key] || 0})
              </button>
            );
          })}
        </div>

        {selectedCategoryMeta && (
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 grid sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-800/50">
              <p className="font-bold text-emerald-300 mb-1">✅ Do / क्या करें:</p>
              {lang !== 'en' && <p className="text-slate-200">{selectedCategoryMeta.doSummaryHi}</p>}
              {lang !== 'hi' && <p className="text-slate-300 mt-1">{selectedCategoryMeta.doSummaryEn}</p>}
            </div>
            <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-800/50">
              <p className="font-bold text-rose-300 mb-1">❌ Don&apos;t / क्या न करें:</p>
              {lang !== 'en' && <p className="text-slate-200">{selectedCategoryMeta.dontSummaryHi}</p>}
              {lang !== 'hi' && <p className="text-slate-300 mt-1">{selectedCategoryMeta.dontSummaryEn}</p>}
            </div>
          </div>
        )}
      </div>

      {/* Verses List */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400 gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
          <span>Loading Swarodaya from Bunny DB...</span>
        </div>
      ) : filteredVerses.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center space-y-3">
          <p className="text-slate-400 text-sm">No shlokas found in this filter.</p>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add First Shlok Here</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-400 px-1">
            <span>Showing {displayedVerses.length} of {filteredVerses.length} shlokas</span>
            {filteredVerses.length > visibleCount && (
              <button
                type="button"
                onClick={() => setVisibleCount(filteredVerses.length)}
                className="text-cyan-400 hover:underline font-bold cursor-pointer"
              >
                Show All {filteredVerses.length}
              </button>
            )}
          </div>

          <div className="grid gap-4">
            {displayedVerses.map((v) => {
              const catMeta = categories.find((c) => c.key === v.category);
              const chMeta = SWARODAYA_CHAPTERS.find((b) => b.key === v.chapter);
              return (
                <div
                  key={v.id}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 hover:border-slate-700 transition"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-teal-500/20 text-cyan-300 border border-teal-500/30 text-xs font-extrabold">
                        {chMeta?.titleEn} #{v.shlokNumber}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 text-xs font-bold">
                        {lang === 'hi' ? catMeta?.titleHi || v.category : catMeta?.titleEn || v.category}
                      </span>
                      {v.reference && (
                        <span className="text-xs text-slate-400 font-medium">{v.reference}</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(v)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                          v.isPublished
                            ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {v.isPublished ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        <span>{v.isPublished ? 'Published' : 'Draft'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(v)}
                        className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer"
                        title="Edit"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(v.id)}
                        className="p-2 rounded-lg bg-rose-950/50 hover:bg-rose-900 text-rose-300 transition cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {(v.headingHi || v.headingEn) && (
                    <div className="bg-teal-950/40 border border-teal-800/50 rounded-xl px-4 py-2.5 space-y-0.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                        विषय / Heading
                      </p>
                      {lang !== 'en' && v.headingHi && (
                        <p className="text-sm sm:text-base font-semibold text-white">{v.headingHi}</p>
                      )}
                      {lang !== 'hi' && v.headingEn && (
                        <p className="text-xs sm:text-sm font-medium text-cyan-200">{v.headingEn}</p>
                      )}
                    </div>
                  )}

                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                    <p lang="sa" className="font-devanagari text-[17px] font-medium text-amber-200 whitespace-pre-line leading-[1.85]">
                      {v.originalText}
                    </p>
                  </div>

                  <div className={`grid gap-3 ${lang === 'both' ? 'md:grid-cols-2' : 'grid-cols-1'}`}>
                    {lang !== 'en' && (
                      <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 mb-1">
                          भावार्थ (हिन्दी)
                        </p>
                        <p className="text-sm text-slate-200 leading-relaxed">{v.meaningHi}</p>
                        {(v.doHi || v.dontHi) && (
                          <div className="mt-2.5 pt-2 border-t border-slate-800 text-xs space-y-1">
                            {v.doHi && <p className="text-emerald-300">✅ करें: {v.doHi}</p>}
                            {v.dontHi && <p className="text-rose-300">❌ न करें: {v.dontHi}</p>}
                          </div>
                        )}
                      </div>
                    )}

                    {lang !== 'hi' && (
                      <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-sky-400 mb-1 flex items-center gap-1">
                          <Globe className="w-3 h-3" />
                          <span>Meaning (English)</span>
                        </p>
                        <p className="text-sm text-slate-200 leading-relaxed">{v.meaningEn || v.meaningHi}</p>
                        {(v.doEn || v.dontEn) && (
                          <div className="mt-2.5 pt-2 border-t border-slate-800 text-xs space-y-1">
                            {v.doEn && <p className="text-emerald-300">✅ Do: {v.doEn}</p>}
                            {v.dontEn && <p className="text-rose-300">❌ Don&apos;t: {v.dontEn}</p>}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {filteredVerses.length > visibleCount && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 40)}
                className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                Load Next 40 ({filteredVerses.length - visibleCount} more)
              </button>
              <button
                type="button"
                onClick={() => setVisibleCount(filteredVerses.length)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                Show All {filteredVerses.length}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-lg font-extrabold text-white">
                {form.id ? 'Edit Swarodaya Shlok' : 'Add New Swarodaya Shlok'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Chapter (अध्याय)</label>
                  <select
                    value={form.chapter}
                    onChange={(e) => setForm({ ...form, chapter: e.target.value as SwarodayaChapterKey })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  >
                    {SWARODAYA_CHAPTERS.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.titleHi}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Shlok No.</label>
                  <input
                    type="number"
                    min={1}
                    value={form.shlokNumber}
                    onChange={(e) => setForm({ ...form, shlokNumber: Number(e.target.value) || 1 })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Category (विषय)</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as SwarodayaCategoryKey })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  >
                    {categories.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.titleHi}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-cyan-300 mb-1">श्लोक का विषय / Heading (हिन्दी)</label>
                  <input
                    type="text"
                    value={form.headingHi}
                    onChange={(e) => setForm({ ...form, headingHi: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-sky-300 mb-1">Topic Heading (English)</label>
                  <input
                    type="text"
                    value={form.headingEn}
                    onChange={(e) => setForm({ ...form, headingEn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Reference</label>
                <input
                  type="text"
                  value={form.reference}
                  onChange={(e) => setForm({ ...form, reference: e.target.value })}
                  placeholder="e.g. पवनविजय स्वरोदय — १. स्वर-प्रकरण #48"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Sanskrit Shlok *</label>
                <textarea
                  rows={3}
                  value={form.originalText}
                  onChange={(e) => setForm({ ...form, originalText: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  required
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-emerald-300 mb-1">भावार्थ (हिन्दी) *</label>
                  <textarea
                    rows={4}
                    value={form.meaningHi}
                    onChange={(e) => setForm({ ...form, meaningHi: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-sky-300 mb-1">Meaning (English)</label>
                  <textarea
                    rows={4}
                    value={form.meaningEn}
                    onChange={(e) => setForm({ ...form, meaningEn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="क्या करें (Hindi - Optional)"
                  value={form.doHi}
                  onChange={(e) => setForm({ ...form, doHi: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs"
                />
                <input
                  type="text"
                  placeholder="क्या न करें (Hindi - Optional)"
                  value={form.dontHi}
                  onChange={(e) => setForm({ ...form, dontHi: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs"
                />
                <input
                  type="text"
                  placeholder="What to Do (English - Optional)"
                  value={form.doEn}
                  onChange={(e) => setForm({ ...form, doEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs"
                />
                <input
                  type="text"
                  placeholder="What Not to Do (English - Optional)"
                  value={form.dontEn}
                  onChange={(e) => setForm({ ...form, dontEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-200">
                <input
                  type="checkbox"
                  checked={form.isPublished}
                  onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                  className="rounded"
                />
                <span>Published on Website (/swarodaya)</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save to Bunny DB'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk JSON Import Modal */}
      {bulkOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-lg font-extrabold text-white">Bulk Import Swarodaya Shlokas (JSON Array)</h3>
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Keys: <code>chapter</code> (<code>swara|tattva|yuddha|garbha|samvatsara|roga|kaala|naadi</code>),{' '}
              <code>shlokNumber</code>, <code>category</code>, <code>headingHi</code>, <code>headingEn</code>,{' '}
              <code>originalText</code>, <code>meaningHi</code>, <code>meaningEn</code>.
            </p>
            <textarea
              rows={10}
              value={bulkJson}
              onChange={(e) => setBulkJson(e.target.value)}
              className="w-full p-3 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-cyan-200"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleBulkImport}
                className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Importing...' : 'Import Now'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Custom Category Modal */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-lg font-extrabold text-white">Add New Category (नया विषय जोड़ें)</h3>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="space-y-3 text-sm">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-cyan-300 mb-1">Category Name (हिन्दी) *</label>
                  <input
                    type="text"
                    value={catForm.titleHi}
                    onChange={(e) => setCatForm({ ...catForm, titleHi: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-sky-300 mb-1">Category Name (English) *</label>
                  <input
                    type="text"
                    value={catForm.titleEn}
                    onChange={(e) => setCatForm({ ...catForm, titleEn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                    required
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <textarea
                  rows={2}
                  placeholder="Description (Hindi)"
                  value={catForm.descriptionHi}
                  onChange={(e) => setCatForm({ ...catForm, descriptionHi: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs"
                />
                <textarea
                  rows={2}
                  placeholder="Description (English)"
                  value={catForm.descriptionEn}
                  onChange={(e) => setCatForm({ ...catForm, descriptionEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="क्या करें (Do Summary - Hindi)"
                  value={catForm.doSummaryHi}
                  onChange={(e) => setCatForm({ ...catForm, doSummaryHi: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs"
                />
                <input
                  type="text"
                  placeholder="क्या न करें (Don't Summary - Hindi)"
                  value={catForm.dontSummaryHi}
                  onChange={(e) => setCatForm({ ...catForm, dontSummaryHi: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs"
                />
                <input
                  type="text"
                  placeholder="What to Do (English)"
                  value={catForm.doSummaryEn}
                  onChange={(e) => setCatForm({ ...catForm, doSummaryEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs"
                />
                <input
                  type="text"
                  placeholder="What Not to Do (English)"
                  value={catForm.dontSummaryEn}
                  onChange={(e) => setCatForm({ ...catForm, dontSummaryEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCatModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
