'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import {
  BookOpen,
  Check,
  Copy,
  Globe,
  Loader2,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  KABIR_BOOKS,
  KABIR_CATEGORIES,
  type KabirBookKey,
  type KabirCategoryKey,
  type KabirCategoryMeta,
} from '@/lib/kabirWaniConstants';

interface PublicKabirVerse {
  id: string;
  book: KabirBookKey;
  shlokNumber: number;
  category: KabirCategoryKey;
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

export default function KabirWaniPublicPage() {
  const [verses, setVerses] = useState<PublicKabirVerse[]>([]);
  const [categories, setCategories] = useState<KabirCategoryMeta[]>(KABIR_CATEGORIES);
  const [countsByBook, setCountsByBook] = useState<Record<string, number>>({ sakhi: 0, ramaini: 0, shabad: 0 });
  const [loading, setLoading] = useState(true);

  const [activeBook, setActiveBook] = useState<KabirBookKey | 'all'>('sakhi');
  const [activeCategory, setActiveCategory] = useState<KabirCategoryKey | 'all'>('all');
  const [lang, setLang] = useState<'hi' | 'en'>('hi');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(40);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/kabir-wani', { cache: 'no-store' });
        const json = await res.json();
        if (!cancelled && json?.success) {
          setVerses(Array.isArray(json.verses) ? json.verses : []);
          if (Array.isArray(json.categories) && json.categories.length > 0) {
            setCategories(json.categories);
          }
          setCountsByBook(json.countsByBook || { sakhi: 0, ramaini: 0, shabad: 0 });
        }
      } catch (err) {
        console.error('Failed to fetch Kabir Wani:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const versesInBook = useMemo(
    () => (activeBook === 'all' ? verses : verses.filter((v) => v.book === activeBook)),
    [verses, activeBook]
  );

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const v of versesInBook) {
      map[v.category] = (map[v.category] || 0) + 1;
    }
    return map;
  }, [versesInBook]);

  const filteredVerses = useMemo(() => {
    return versesInBook.filter((v) => {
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
  }, [versesInBook, activeCategory, search]);

  const currentBookMeta =
    activeBook === 'all' ? null : KABIR_BOOKS.find((b) => b.key === activeBook) || KABIR_BOOKS[0];
  const currentCategoryMeta = categories.find((c) => c.key === activeCategory) || null;

  const handleCopy = (v: PublicKabirVerse) => {
    const bookMeta = KABIR_BOOKS.find((b) => b.key === v.book);
    const heading = lang === 'hi' ? v.headingHi || v.headingEn : v.headingEn || v.headingHi;
    const meaning = lang === 'hi' ? v.meaningHi : v.meaningEn || v.meaningHi;
    const headingLine = heading ? `${heading}\n\n` : '';
    const text = `${headingLine}${v.originalText}\n\n${lang === 'hi' ? 'भावार्थ:' : 'Meaning:'} ${meaning}\n— ${bookMeta?.titleEn || 'Kabir Wani'} #${v.shlokNumber} (Swar Yoga • Kabir Wani)`;
    navigator.clipboard
      ?.writeText(text)
      .then(() => {
        setCopiedId(v.id);
        setTimeout(() => setCopiedId(null), 1800);
      })
      .catch(() => {});
  };

  useEffect(() => {
    setVisibleCount(40);
  }, [activeBook, activeCategory, search]);

  const displayedVerses = useMemo(
    () => filteredVerses.slice(0, visibleCount),
    [filteredVerses, visibleCount]
  );

  return (
    <div lang={lang === 'hi' ? 'hi' : 'en'} className="min-h-screen flex flex-col bg-[#faf7f2] text-slate-900 font-devanagari">
      <Navigation />

      <main className="flex-1 pb-20">
        {/* Hero Header */}
        <section className="bg-gradient-to-br from-[#064e3b] via-[#046648] to-[#9a3412] text-white py-8 sm:py-12 px-4 shadow-md">
          <div className="max-w-6xl mx-auto space-y-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-semibold text-amber-200">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'संत कबीर साहब • बीजक अमृत वाणी' : 'Sant Kabir Sahab • Bijak Sacred Texts'}</span>
                </div>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
                  {lang === 'hi' ? 'कबीर वाणी (Kabir Wani)' : 'Kabir Wani (कबीर वाणी)'}
                </h1>
                <p className="text-sm sm:text-base text-emerald-50/90 max-w-2xl leading-relaxed">
                  {lang === 'hi'
                    ? `साखी, रमैनी और सबद — हर दोहे का विषय-शीर्षक, सरल भावार्थ और दैनिक जीवन में उपयोगी ${categories.length} श्रेणियाँ।`
                    : `Sakhi, Ramaini & Shabad — Every verse with a clear topic heading, Hindi & English meaning, and ${categories.length} practical life categories.`}
                </p>
              </div>

              {/* Language Switcher: Hindi / English */}
              <div className="flex items-center gap-1.5 bg-black/25 backdrop-blur-md p-1.5 rounded-2xl border border-white/20 self-start md:self-auto shrink-0">
                <Globe className="w-4 h-4 text-amber-300 ml-2 mr-1" />
                <button
                  type="button"
                  onClick={() => setLang('hi')}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    lang === 'hi' ? 'bg-amber-400 text-slate-950 shadow-md' : 'text-white/85 hover:text-white'
                  }`}
                >
                  हिन्दी
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    lang === 'en' ? 'bg-amber-400 text-slate-950 shadow-md' : 'text-white/85 hover:text-white'
                  }`}
                >
                  English
                </button>
              </div>
            </div>

            {/* Top Book Tabs: Sakhi | Ramaini | Shabad | All */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {KABIR_BOOKS.map((book) => {
                const active = activeBook === book.key;
                return (
                  <button
                    key={book.key}
                    type="button"
                    onClick={() => {
                      setActiveBook(book.key);
                      setActiveCategory('all');
                    }}
                    className={`text-left p-4 rounded-2xl border transition cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 border-white shadow-xl scale-[1.01]'
                        : 'bg-white/10 hover:bg-white/20 text-white border-white/20 backdrop-blur-xs'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-lg font-bold">
                        {lang === 'hi' ? `${book.titleHi} (${book.titleEn})` : `${book.titleEn} (${book.titleHi})`}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          active ? 'bg-emerald-100 text-emerald-800' : 'bg-black/25 text-amber-200'
                        }`}
                      >
                        {countsByBook[book.key] || 0} {lang === 'hi' ? 'पद' : 'verses'}
                      </span>
                    </div>
                    <p className={`text-[11px] font-medium mt-1 ${active ? 'text-amber-700' : 'text-amber-200'}`}>
                      {lang === 'hi' ? `बीजक परंपरा: ${book.traditionalCount}` : `Traditional Bijak: ${book.traditionalCount}`}
                    </p>
                    <p className={`text-xs mt-1 leading-snug ${active ? 'text-slate-600' : 'text-emerald-50/85'}`}>
                      {lang === 'hi' ? book.subtitleHi : book.subtitleEn}
                    </p>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setActiveBook('all');
                  setActiveCategory('all');
                }}
                className={`text-left p-4 rounded-2xl border transition cursor-pointer ${
                  activeBook === 'all'
                    ? 'bg-white text-slate-900 border-white shadow-xl scale-[1.01]'
                    : 'bg-white/10 hover:bg-white/20 text-white border-white/20 backdrop-blur-xs'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-lg font-bold">
                    {lang === 'hi' ? 'संपूर्ण वाणी' : 'All 3 Texts'}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      activeBook === 'all' ? 'bg-emerald-100 text-emerald-800' : 'bg-black/25 text-amber-200'
                    }`}
                  >
                    {verses.length} {lang === 'hi' ? 'पद' : 'verses'}
                  </span>
                </div>
                <p className={`text-[11px] font-medium mt-1 ${activeBook === 'all' ? 'text-amber-700' : 'text-amber-200'}`}>
                  {lang === 'hi' ? 'साखी + रमैनी + सबद' : 'Sakhi + Ramaini + Shabad'}
                </p>
                <p className={`text-xs mt-1 leading-snug ${activeBook === 'all' ? 'text-slate-600' : 'text-emerald-50/85'}`}>
                  {lang === 'hi'
                    ? 'सभी पुस्तकों के दोहे, भावार्थ व विषय एक साथ खोजें व पढ़ें'
                    : 'Browse all verses across Sakhi, Ramaini & Shabad together'}
                </p>
              </button>
            </div>
          </div>
        </section>

        {/* Categories + Search + Verses */}
        <section className="max-w-6xl mx-auto px-4 mt-8 space-y-6">
          {/* Categories Bar */}
          <div className="bg-white rounded-3xl border border-amber-200/80 p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-sm sm:text-base font-semibold text-slate-800 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-600" />
                <span>
                  {lang === 'hi'
                    ? `${currentBookMeta ? currentBookMeta.titleHi : 'संपूर्ण कबीर वाणी'} — ${categories.length} जीवन विषय (श्रेणियाँ)`
                    : `${currentBookMeta ? currentBookMeta.titleEn : 'Complete Kabir Wani'} — All ${categories.length} Life Categories`}
                </span>
              </h2>

              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={lang === 'hi' ? 'विषय, दोहा, श्लोक नंबर या भावार्थ खोजें...' : 'Search heading, doha, number or meaning...'}
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveCategory('all')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  activeCategory === 'all'
                    ? 'bg-[#046648] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {lang === 'hi' ? `सभी विषय (${versesInBook.length})` : `All Categories (${versesInBook.length})`}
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
                        ? 'bg-amber-500 text-white shadow-sm'
                        : 'bg-amber-50/70 text-amber-950 border border-amber-200/70 hover:bg-amber-100'
                    }`}
                  >
                    {lang === 'hi' ? cat.titleHi : cat.titleEn} ({cnt})
                  </button>
                );
              })}
            </div>

            {/* Category Details + What to Do / What Not to Do */}
            {currentCategoryMeta && (
              <div className="rounded-2xl bg-gradient-to-br from-amber-50 via-white to-emerald-50 border border-amber-200/80 p-4 space-y-3">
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

          {/* Verse Cards */}
          {loading ? (
            <div className="flex items-center justify-center py-16 text-slate-600 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-700" />
              <span className="text-sm font-semibold">
                {lang === 'hi' ? 'कबीर वाणी लोड हो रही है...' : 'Loading Kabir Wani...'}
              </span>
            </div>
          ) : filteredVerses.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-2">
              <p className="text-base font-semibold text-slate-700">
                {lang === 'hi'
                  ? 'इस खंड और विषय में अभी कोई श्लोक जोड़ा नहीं गया है।'
                  : 'No verses added yet for this book & category filter.'}
              </p>
              <p className="text-xs text-slate-500">
                {lang === 'hi'
                  ? 'आप ऊपर "संपूर्ण वाणी" चुनकर या CRM → Kabir Wani से नए दोहे जोड़कर देख सकते हैं।'
                  : 'Try switching to "All 3 Texts" or admins can add verses from CRM → Kabir Wani.'}
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 px-1">
                <span>
                  {lang === 'hi'
                    ? `दिखाए जा रहे हैं: ${displayedVerses.length} / ${filteredVerses.length} पद`
                    : `Showing ${displayedVerses.length} of ${filteredVerses.length} verses`}
                </span>
                {filteredVerses.length > visibleCount && (
                  <button
                    type="button"
                    onClick={() => setVisibleCount(filteredVerses.length)}
                    className="font-semibold text-[#046648] hover:underline cursor-pointer"
                  >
                    {lang === 'hi' ? `सभी ${filteredVerses.length} पद एक साथ देखें` : `Show all ${filteredVerses.length}`}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
                {displayedVerses.map((v) => {
                  const catMeta = categories.find((c) => c.key === v.category);
                  const bookMeta = KABIR_BOOKS.find((b) => b.key === v.book);
                  const heading = lang === 'hi' ? v.headingHi || v.headingEn : v.headingEn || v.headingHi;
                  const hasEn = Boolean(v.meaningEn && v.meaningEn.trim());
                  const meaning = lang === 'hi' ? v.meaningHi : hasEn ? v.meaningEn : v.meaningHi;
                  const doText = lang === 'hi' ? v.doHi : v.doEn;
                  const dontText = lang === 'hi' ? v.dontHi : v.dontEn;

                  return (
                    <article
                      key={v.id}
                      className="bg-white rounded-3xl border border-amber-200/80 shadow-sm hover:shadow-md transition p-5 sm:p-6 flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-3.5">
                        {/* Card Header */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2.5 py-1 rounded-full bg-[#046648] text-white text-xs font-semibold font-devanagari">
                              {lang === 'hi' ? `${bookMeta?.titleHi} #${v.shlokNumber}` : `${bookMeta?.titleEn} #${v.shlokNumber}`}
                            </span>
                            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-950 border border-amber-200 text-xs font-medium font-devanagari">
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

                        {/* Verse Subject / Message Heading */}
                        {heading && (
                          <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/70">
                            <span className="block text-[10px] font-semibold uppercase tracking-wider text-emerald-800 mb-0.5">
                              {lang === 'hi' ? 'इस पद का विषय / संदेश' : 'Key Message / Topic'}
                            </span>
                            <h3 className="font-devanagari text-[15px] sm:text-base font-semibold text-slate-900 leading-snug">
                              {heading}
                            </h3>
                          </div>
                        )}

                        {/* Original Verse */}
                        <div className="rounded-2xl bg-gradient-to-br from-amber-50/90 to-orange-50/40 border border-amber-200/70 p-4">
                          <p
                            lang="hi"
                            className="font-devanagari text-[17px] sm:text-[18px] font-medium text-amber-950 whitespace-pre-line leading-[1.85]"
                          >
                            {v.originalText}
                          </p>
                          {v.reference && (
                            <p className="text-[11px] font-medium text-amber-700 mt-2">— {v.reference}</p>
                          )}
                        </div>

                        {/* Meaning / Bhavarth */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-800 font-devanagari">
                              {lang === 'hi' ? 'भावार्थ' : hasEn ? 'Meaning' : 'Bhavarth (Original Hindi — Kabir Bijak)'}
                            </h4>
                          </div>
                          <p className="font-devanagari text-[15px] font-normal text-slate-700 leading-[1.75]">{meaning}</p>
                        </div>
                      </div>

                      {/* Actionable Do / Don't */}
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
                    className="px-6 py-3 rounded-2xl bg-[#046648] hover:bg-[#064e3b] text-white text-sm font-semibold shadow-md transition cursor-pointer"
                  >
                    {lang === 'hi'
                      ? `अगले 40 पद दिखाएं (${filteredVerses.length - visibleCount} शेष)`
                      : `Load Next 40 (${filteredVerses.length - visibleCount} more)`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleCount(filteredVerses.length)}
                    className="px-5 py-3 rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-sm font-semibold transition cursor-pointer"
                  >
                    {lang === 'hi' ? `सभी ${filteredVerses.length} पद खोलें` : `Show All ${filteredVerses.length}`}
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
