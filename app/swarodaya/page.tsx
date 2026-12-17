'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import {
  Check,
  Copy,
  Globe,
  Loader2,
  Search,
  Sparkles,
  Wind,
} from 'lucide-react';
import {
  SWARODAYA_CATEGORIES,
  SWARODAYA_CHAPTERS,
  type SwarodayaCategoryKey,
  type SwarodayaCategoryMeta,
  type SwarodayaChapterKey,
} from '@/lib/swarodayaConstants';

interface PublicSwarodayaVerse {
  id: string;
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
}

export default function SwarodayaPublicPage() {
  const [verses, setVerses] = useState<PublicSwarodayaVerse[]>([]);
  const [categories, setCategories] = useState<SwarodayaCategoryMeta[]>(SWARODAYA_CATEGORIES);
  const [countsByChapter, setCountsByChapter] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  const [activeChapter, setActiveChapter] = useState<SwarodayaChapterKey | 'all'>('swara');
  const [activeCategory, setActiveCategory] = useState<SwarodayaCategoryKey | 'all'>('all');
  const [lang, setLang] = useState<'hi' | 'en'>('hi');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(40);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/swarodaya', { cache: 'no-store' });
        const json = await res.json();
        if (!cancelled && json?.success) {
          setVerses(Array.isArray(json.verses) ? json.verses : []);
          if (Array.isArray(json.categories) && json.categories.length > 0) {
            setCategories(json.categories);
          }
          setCountsByChapter(json.countsByChapter || {});
        }
      } catch (err) {
        console.error('Failed to fetch Swarodaya:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const versesInChapter = useMemo(
    () => (activeChapter === 'all' ? verses : verses.filter((v) => v.chapter === activeChapter)),
    [verses, activeChapter]
  );

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const v of versesInChapter) {
      map[v.category] = (map[v.category] || 0) + 1;
    }
    return map;
  }, [versesInChapter]);

  const filteredVerses = useMemo(() => {
    return versesInChapter.filter((v) => {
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
  }, [versesInChapter, activeCategory, search]);

  useEffect(() => {
    setVisibleCount(40);
  }, [activeChapter, activeCategory, search]);

  const displayedVerses = useMemo(
    () => filteredVerses.slice(0, visibleCount),
    [filteredVerses, visibleCount]
  );

  const currentChapterMeta =
    activeChapter === 'all'
      ? null
      : SWARODAYA_CHAPTERS.find((b) => b.key === activeChapter) || SWARODAYA_CHAPTERS[0];
  const currentCategoryMeta = categories.find((c) => c.key === activeCategory) || null;

  const handleCopy = (v: PublicSwarodayaVerse) => {
    const chMeta = SWARODAYA_CHAPTERS.find((b) => b.key === v.chapter);
    const heading = lang === 'hi' ? v.headingHi || v.headingEn : v.headingEn || v.headingHi;
    const meaning = lang === 'hi' ? v.meaningHi : v.meaningEn || v.meaningHi;
    const headingLine = heading ? `${heading}\n\n` : '';
    const text = `${headingLine}${v.originalText}\n\n${lang === 'hi' ? 'भावार्थ:' : 'Meaning:'} ${meaning}\n— ${chMeta?.titleEn || 'Pavana Vijaya Swarodaya'} #${v.shlokNumber} (Swar Yoga)`;
    navigator.clipboard
      ?.writeText(text)
      .then(() => {
        setCopiedId(v.id);
        setTimeout(() => setCopiedId(null), 1800);
      })
      .catch(() => {});
  };

  return (
    <div lang={lang === 'hi' ? 'hi' : 'en'} className="min-h-screen flex flex-col bg-[#f4f8f9] text-slate-900 font-devanagari">
      <Navigation />

      <main className="flex-1 pb-20">
        {/* Hero Header */}
        <section className="bg-gradient-to-br from-[#0f172a] via-[#0e4d52] to-[#065f46] text-white py-8 sm:py-12 px-4 shadow-md">
          <div className="max-w-6xl mx-auto space-y-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-semibold text-cyan-200">
                  <Wind className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'शिव-पार्वती संवाद • प्राचीन स्वर विज्ञान ग्रंथ' : 'Shiva-Parvati Samvad • Ancient Swara Yoga Text'}</span>
                </div>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
                  {lang === 'hi' ? 'पवनविजय स्वरोदय (Swarodaya)' : 'Pavana Vijaya Swarodaya (पवनविजय स्वरोदय)'}
                </h1>
                <p className="text-sm sm:text-base text-cyan-50/90 max-w-2xl leading-relaxed">
                  {lang === 'hi'
                    ? `इड़ा, पिंगला, सुषुम्ना, पंचतत्त्व, आरोग्य, काल-ज्ञान व नाड़ी-विज्ञान — 8 प्रमुख अध्यायों के संस्कृत श्लोक, विषय-हेडिंग व सरल भावार्थ।`
                    : `8 essential chapters covering Ida, Pingala, Sushumna, Pancha Tattva, Health, Time & Nadis — with Sanskrit verses, topic headings, and Hindi & English meanings.`}
                </p>
              </div>

              {/* Language Switcher: Hindi / English */}
              <div className="flex items-center gap-1.5 bg-black/25 backdrop-blur-md p-1.5 rounded-2xl border border-white/20 self-start md:self-auto shrink-0">
                <Globe className="w-4 h-4 text-cyan-300 ml-2 mr-1" />
                <button
                  type="button"
                  onClick={() => setLang('hi')}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    lang === 'hi' ? 'bg-cyan-400 text-slate-950 shadow-md' : 'text-white/85 hover:text-white'
                  }`}
                >
                  हिन्दी
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    lang === 'en' ? 'bg-cyan-400 text-slate-950 shadow-md' : 'text-white/85 hover:text-white'
                  }`}
                >
                  English
                </button>
              </div>
            </div>

            {/* Chapter Tabs (8 Chapters + All) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {SWARODAYA_CHAPTERS.map((ch) => {
                const active = activeChapter === ch.key;
                return (
                  <button
                    key={ch.key}
                    type="button"
                    onClick={() => {
                      setActiveChapter(ch.key);
                      setActiveCategory('all');
                    }}
                    className={`text-left p-3.5 rounded-2xl border transition cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 border-white shadow-xl scale-[1.01]'
                        : 'bg-white/10 hover:bg-white/20 text-white border-white/20 backdrop-blur-xs'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-base font-bold">
                        {lang === 'hi' ? ch.titleHi : ch.titleEn}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ${
                          active ? 'bg-teal-100 text-teal-800' : 'bg-black/25 text-cyan-200'
                        }`}
                      >
                        {countsByChapter[ch.key] || 0} {lang === 'hi' ? 'श्लोक' : 'verses'}
                      </span>
                    </div>
                    <p className={`text-xs mt-1 leading-snug ${active ? 'text-slate-600' : 'text-cyan-50/85'}`}>
                      {lang === 'hi' ? ch.subtitleHi : ch.subtitleEn}
                    </p>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setActiveChapter('all');
                  setActiveCategory('all');
                }}
                className={`text-left p-3.5 rounded-2xl border transition cursor-pointer ${
                  activeChapter === 'all'
                    ? 'bg-white text-slate-900 border-white shadow-xl scale-[1.01]'
                    : 'bg-white/10 hover:bg-white/20 text-white border-white/20 backdrop-blur-xs'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-bold">
                    {lang === 'hi' ? 'संपूर्ण स्वरोदय ग्रंथ' : 'All 8 Chapters'}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ${
                      activeChapter === 'all' ? 'bg-teal-100 text-teal-800' : 'bg-black/25 text-cyan-200'
                    }`}
                  >
                    {verses.length} {lang === 'hi' ? 'श्लोक' : 'verses'}
                  </span>
                </div>
                <p className={`text-xs mt-1 leading-snug ${activeChapter === 'all' ? 'text-slate-600' : 'text-cyan-50/85'}`}>
                  {lang === 'hi'
                    ? 'सभी अध्यायों के श्लोक, भावार्थ व विषय एक साथ पढ़ें व खोजें'
                    : 'Browse and search verses across all 8 Swarodaya chapters together'}
                </p>
              </button>
            </div>
          </div>
        </section>

        {/* Categories + Search + Verses */}
        <section className="max-w-6xl mx-auto px-4 mt-8 space-y-6">
          <div className="bg-white rounded-3xl border border-teal-200/80 p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-sm sm:text-base font-semibold text-slate-800 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-teal-600" />
                <span>
                  {lang === 'hi'
                    ? `${currentChapterMeta ? currentChapterMeta.titleHi : 'संपूर्ण पवनविजय स्वरोदय'} — ${categories.length} जीवन विषय (श्रेणियाँ)`
                    : `${currentChapterMeta ? currentChapterMeta.titleEn : 'Complete Swarodaya'} — ${categories.length} Practical Categories`}
                </span>
              </h2>

              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={lang === 'hi' ? 'विषय, श्लोक, नंबर या भावार्थ खोजें...' : 'Search topic, shlok, number or meaning...'}
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveCategory('all')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  activeCategory === 'all'
                    ? 'bg-[#0e4d52] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {lang === 'hi' ? `सभी विषय (${versesInChapter.length})` : `All Categories (${versesInChapter.length})`}
              </button>

              {categories.map((cat) => {
                const active = activeCategory === cat.key;
                const cnt = categoryCounts[cat.key] || 0;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setActiveCategory(cat.key)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
                      active
                        ? 'bg-teal-600 text-white shadow-sm'
                        : 'bg-teal-50/70 text-teal-950 border border-teal-200/70 hover:bg-teal-100'
                    }`}
                  >
                    {lang === 'hi' ? cat.titleHi : cat.titleEn} ({cnt})
                  </button>
                );
              })}
            </div>

            {currentCategoryMeta && (
              <div className="rounded-2xl bg-gradient-to-br from-teal-50 via-white to-cyan-50 border border-teal-200/80 p-4 space-y-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {lang === 'hi' ? currentCategoryMeta.titleHi : currentCategoryMeta.titleEn}
                  </h3>
                  {(lang === 'hi' ? currentCategoryMeta.descriptionHi : currentCategoryMeta.descriptionEn) && (
                    <p className="text-xs sm:text-sm text-slate-600 mt-0.5 leading-relaxed">
                      {lang === 'hi' ? currentCategoryMeta.descriptionHi : currentCategoryMeta.descriptionEn}
                    </p>
                  )}
                </div>
                {(currentCategoryMeta.doSummaryHi || currentCategoryMeta.doSummaryEn || currentCategoryMeta.dontSummaryHi || currentCategoryMeta.dontSummaryEn) && (
                  <div className="grid sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                    {(lang === 'hi' ? currentCategoryMeta.doSummaryHi : currentCategoryMeta.doSummaryEn) && (
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950">
                        <span className="font-semibold block text-emerald-800 mb-0.5">
                          {lang === 'hi' ? '✅ क्या करें (Do):' : '✅ What to Do:'}
                        </span>
                        {lang === 'hi' ? currentCategoryMeta.doSummaryHi : currentCategoryMeta.doSummaryEn}
                      </div>
                    )}
                    {(lang === 'hi' ? currentCategoryMeta.dontSummaryHi : currentCategoryMeta.dontSummaryEn) && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-950">
                        <span className="font-semibold block text-rose-800 mb-0.5">
                          {lang === 'hi' ? '❌ क्या न करें (Don’t):' : '❌ What Not to Do:'}
                        </span>
                        {lang === 'hi' ? currentCategoryMeta.dontSummaryHi : currentCategoryMeta.dontSummaryEn}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16 text-slate-600 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-teal-700" />
              <span className="text-sm font-semibold">
                {lang === 'hi' ? 'पवनविजय स्वरोदय लोड हो रहा है...' : 'Loading Pavana Vijaya Swarodaya...'}
              </span>
            </div>
          ) : filteredVerses.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-2">
              <p className="text-base font-semibold text-slate-700">
                {lang === 'hi'
                  ? 'इस अध्याय और विषय में अभी कोई श्लोक नहीं मिला।'
                  : 'No verses matched this chapter & category filter.'}
              </p>
              <p className="text-xs text-slate-500">
                {lang === 'hi'
                  ? 'कृपया "सभी विषय" या "संपूर्ण स्वरोदय ग्रंथ" चुनकर देखें।'
                  : 'Try selecting "All Categories" or "All 8 Chapters".'}
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 px-1">
                <span>
                  {lang === 'hi'
                    ? `दिखाए जा रहे हैं: ${displayedVerses.length} / ${filteredVerses.length} श्लोक`
                    : `Showing ${displayedVerses.length} of ${filteredVerses.length} verses`}
                </span>
                {filteredVerses.length > visibleCount && (
                  <button
                    type="button"
                    onClick={() => setVisibleCount(filteredVerses.length)}
                    className="font-semibold text-[#0e4d52] hover:underline cursor-pointer"
                  >
                    {lang === 'hi' ? `सभी ${filteredVerses.length} श्लोक एक साथ देखें` : `Show all ${filteredVerses.length}`}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
                {displayedVerses.map((v) => {
                  const catMeta = categories.find((c) => c.key === v.category);
                  const chMeta = SWARODAYA_CHAPTERS.find((b) => b.key === v.chapter);
                  const heading = lang === 'hi' ? v.headingHi || v.headingEn : v.headingEn || v.headingHi;
                  const hasEn = Boolean(v.meaningEn && v.meaningEn.trim());
                  const meaning = lang === 'hi' ? v.meaningHi : hasEn ? v.meaningEn : v.meaningHi;
                  const doText = lang === 'hi' ? v.doHi : v.doEn;
                  const dontText = lang === 'hi' ? v.dontHi : v.dontEn;

                  return (
                    <article
                      key={v.id}
                      className="bg-white rounded-3xl border border-teal-200/80 shadow-sm hover:shadow-md transition p-5 sm:p-6 flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2.5 py-1 rounded-full bg-[#0e4d52] text-white text-xs font-semibold font-devanagari">
                              {lang === 'hi' ? `${chMeta?.titleHi} #${v.shlokNumber}` : `${chMeta?.titleEn} #${v.shlokNumber}`}
                            </span>
                            <span className="px-2.5 py-1 rounded-full bg-teal-50 text-teal-950 border border-teal-200 text-xs font-medium font-devanagari">
                              {lang === 'hi' ? catMeta?.titleHi || v.category : catMeta?.titleEn || v.category}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy(v)}
                            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition shrink-0 cursor-pointer"
                            title={lang === 'hi' ? 'कॉपी करें' : 'Copy verse'}
                          >
                            {copiedId === v.id ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                          </button>
                        </div>

                        {heading && (
                          <div className="px-3.5 py-2.5 rounded-xl bg-cyan-50/70 border border-cyan-200/70">
                            <span className="block text-[10px] font-semibold uppercase tracking-wider text-teal-800 mb-0.5">
                              {lang === 'hi' ? 'इस श्लोक का विषय / संदेश' : 'Key Message / Topic'}
                            </span>
                            <h3 className="font-devanagari text-[15px] sm:text-base font-semibold text-slate-900 leading-snug">
                              {heading}
                            </h3>
                          </div>
                        )}

                        <div className="rounded-2xl bg-gradient-to-br from-teal-50/90 to-cyan-50/40 border border-teal-200/70 p-4">
                          <p
                            lang="sa"
                            className="font-devanagari text-[17px] sm:text-[18px] font-medium text-slate-900 whitespace-pre-line leading-[1.85]"
                          >
                            {v.originalText}
                          </p>
                          {v.reference && (
                            <p className="text-[11px] font-medium text-teal-700 mt-2">— {v.reference}</p>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-teal-800 font-devanagari">
                            {lang === 'hi' ? 'सरल भावार्थ' : hasEn ? 'Meaning' : 'Bhavarth (Hindi)'}
                          </h4>
                          <p className="font-devanagari text-[15px] font-normal text-slate-700 leading-[1.75]">{meaning}</p>
                        </div>
                      </div>

                      {(doText || dontText) && (
                        <div className="pt-3 border-t border-slate-100 grid gap-2 text-[13px] font-devanagari leading-relaxed">
                          {doText && (
                            <p className="text-emerald-900 bg-emerald-50/80 px-3 py-2 rounded-xl border border-emerald-200/70">
                              <span className="font-semibold">{lang === 'hi' ? '✅ करें: ' : '✅ Do: '}</span>
                              {doText}
                            </p>
                          )}
                          {dontText && (
                            <p className="text-rose-900 bg-rose-50/80 px-3 py-2 rounded-xl border border-rose-200/70">
                              <span className="font-semibold">{lang === 'hi' ? '❌ न करें: ' : '❌ Don’t: '}</span>
                              {dontText}
                            </p>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              {filteredVerses.length > visibleCount && (
                <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + 40)}
                    className="px-6 py-3 rounded-2xl bg-[#0e4d52] hover:bg-[#064e3b] text-white text-sm font-semibold shadow-md transition cursor-pointer"
                  >
                    {lang === 'hi'
                      ? `अगले 40 श्लोक दिखाएं (${filteredVerses.length - visibleCount} शेष)`
                      : `Load Next 40 (${filteredVerses.length - visibleCount} more)`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleCount(filteredVerses.length)}
                    className="px-5 py-3 rounded-2xl bg-teal-100 hover:bg-teal-200 text-teal-950 border border-teal-300 text-sm font-semibold transition cursor-pointer"
                  >
                    {lang === 'hi' ? `सभी ${filteredVerses.length} श्लोक खोलें` : `Show All ${filteredVerses.length}`}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
