'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { Plus, Edit2, Trash2, Video, Eye, EyeOff, GraduationCap, X, Upload, ShieldAlert, Users, Copy, Folder, BarChart3, Award, Check, Link as LinkIcon, ArrowUp, ArrowDown, Loader2, Sparkles, Globe } from 'lucide-react';
import CourseMultiLangDubModal from '@/components/admin/crm/CourseMultiLangDubModal';

// All 19 language options
const languageOptions = [
  { code: 'en', name: 'English' },
  { code: 'hi', name: 'Hindi' },
  { code: 'mr', name: 'Marathi' },
  { code: 'ne', name: 'Nepali' },
  { code: 'zh', name: 'Mandarin' },
  { code: 'es', name: 'Spanish' },
  { code: 'fr', name: 'French' },
  { code: 'ar', name: 'Arabic' },
  { code: 'de', name: 'German' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'ja', name: 'Japanese' },
  { code: 'ko', name: 'Korean' },
  { code: 'ru', name: 'Russian' },
  { code: 'it', name: 'Italian' },
  { code: 'tr', name: 'Turkish' },
  { code: 'nl', name: 'Dutch' },
  { code: 'sv', name: 'Swedish' },
  { code: 'th', name: 'Thai' },
  { code: 'id', name: 'Indonesian' },
];

// Helper to convert ISO date or string to local YYYY-MM-DD for date inputs
const getLocalYYYYMMDD = (isoStr?: string | null): string => {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

interface Course {
  _id: string;
  slug: string;
  content: {
    en: { title: string; subtitle?: string; description?: string };
  };
  thumbnail?: string;
  level: string;
  category?: string;
  pricing: {
    INR?: { price: number; originalPrice?: number };
    NPR?: { price: number; originalPrice?: number };
    USD?: { price: number; originalPrice?: number };
  };
  discount?: number;
  promoCode?: string | null;
  promoDiscount?: number;
  promoExpiry?: string | null;
  isFree: boolean;
  isPublished: boolean;
  isActive: boolean;
  totalDuration: number;
  videoCount: number;
  totalVideos?: number;
  enrollmentCount: number;
  order?: number;
}

const getCourseTitle = (course: Course): string => {
  const content = (course.content || {}) as Record<string, { title?: string }>;
  const langKey = (course as any).videoLanguage;
  if (langKey && content[langKey]?.title) return content[langKey].title!;
  if (content.en?.title) return content.en.title;
  const anyTitle = Object.values(content).find((v) => v && typeof v.title === 'string' && v.title.trim())?.title;
  return anyTitle || course.slug;
};

export default function ELearningPage() {
  const router = useRouter();
  const token = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [courseToDuplicate, setCourseToDuplicate] = useState<Course | null>(null);
  const [courseToDub, setCourseToDub] = useState<Course | null>(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [languageFolders, setLanguageFolders] = useState<any[]>([]);
  const [selectedFolder, setSelectedFolder] = useState<any | null>(null);
  const [showLanguageFolderModal, setShowLanguageFolderModal] = useState(false);
  const [languageFolderToEdit, setLanguageFolderToEdit] = useState<any | null>(null);
  const [loadingFolders, setLoadingFolders] = useState(false);
  const [copiedFormLink, setCopiedFormLink] = useState(false);
  const [reorderingCourseId, setReorderingCourseId] = useState<string | null>(null);
  const [togglingPublishId, setTogglingPublishId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');

  // Check superadmin status
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const userStr = localStorage.getItem('admin_user');
    let resolvedUserId = localStorage.getItem('adminUser') || '';
    let legacyPerms: string[] = [];
    let pv2: any = null;
    if (userStr) {
      try {
        const u = JSON.parse(userStr);
        resolvedUserId = (u?.userId as string) || resolvedUserId;
        legacyPerms = Array.isArray(u?.permissions) ? u.permissions : [];
        pv2 = u?.permissionsV2 || null;
      } catch {
        // ignore
      }
    }
    const superAdmin =
      resolvedUserId === 'admin' ||
      resolvedUserId === 'admincrm' ||
      legacyPerms.includes('all') ||
      pv2?.isSuperAdmin === true;
    setIsSuperAdmin(superAdmin);
    setAuthChecked(true);
  }, [router]);

  const fetchCourses = useCallback(async (folderIdFilter?: string) => {
    if (!token) return;

    try {
      setLoading(true);
      setError(null);

      const url = new URL('/api/admin/recorded-courses', typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
      if (folderIdFilter) {
        url.searchParams.set('folderId', folderIdFilter);
      }

      const res = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();

      if (data.success) {
        setCourses(data.courses || []);
      } else {
        setError(data.error || 'Failed to load courses');
      }
    } catch (err) {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }, [token]);

  const fetchLanguageFolders = useCallback(async () => {
    if (!token) return;

    try {
      const res = await fetch('/api/admin/language-folders', {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();

      if (data.success) {
        const folders = data.folders || [];
        setLanguageFolders(folders);
        if (typeof window !== 'undefined') {
          const urlFolderId = new URLSearchParams(window.location.search).get('folderId');
          if (urlFolderId) {
            const match = folders.find((f: any) => f._id === urlFolderId || f.id === urlFolderId);
            if (match) setSelectedFolder(match);
          }
        }
      }
    } catch (err) {
      console.error('Error fetching language folders:', err);
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      if (selectedFolder) {
        fetchCourses(selectedFolder._id);
      } else {
        fetchLanguageFolders();
      }
    }
  }, [token, selectedFolder, fetchCourses, fetchLanguageFolders]);

  // Refetch courses when returning to this page (from edit/etc)
  useEffect(() => {
    const handleRouteChange = () => {
      if (token && selectedFolder) {
        fetchCourses(selectedFolder._id);
      }
    };
    window.addEventListener('focus', handleRouteChange);
    return () => window.removeEventListener('focus', handleRouteChange);
  }, [token, selectedFolder, fetchCourses]);

  const togglePublish = async (course: Course) => {
    if (!token || togglingPublishId === course._id) return;

    const nextPublished = !course.isPublished;
    setTogglingPublishId(course._id);
    try {
      const res = await fetch('/api/admin/recorded-courses', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          courseId: course._id,
          isPublished: nextPublished,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setCourses(prev =>
          prev.map(c => c._id === course._id ? { ...c, isPublished: data.course?.isPublished ?? nextPublished } : c)
        );
      } else {
        alert('❌ Failed to update status: ' + (data.error || `HTTP ${res.status}`));
      }
    } catch (err) {
      console.error('Toggle publish error:', err);
      alert('❌ Network error while updating status');
    } finally {
      setTogglingPublishId(null);
    }
  };

  const deleteCourse = async (courseId: string) => {
    if (!token) {
      alert('❌ Not authenticated. Please log in.');
      return;
    }

    if (!confirm('Delete this course? This cannot be undone.')) return;

    try {
      const res = await fetch(`/api/admin/recorded-courses?id=${courseId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setCourses(prev => prev.filter(c => c._id !== courseId));
        alert('✅ Course deleted successfully!');
      } else {
        const errorMsg = data.error || `HTTP ${res.status}: ${res.statusText}`;
        console.error('❌ Delete failed:', errorMsg);
        alert('❌ Error: ' + errorMsg);
      }
    } catch (err) {
      console.error('🔥 Delete error:', err);
      const errorMsg = err instanceof Error ? err.message : 'Unknown error';
      alert('❌ Network error:\n' + errorMsg);
    }
  };

  const openDuplicateModal = (course: Course) => {
    setCourseToDuplicate(course);
    setShowDuplicateModal(true);
  };

  const deleteLanguageFolder = async (folderId: string) => {
    if (!token) return;
    if (!confirm('Delete this language folder?')) return;

    try {
      const res = await fetch(`/api/admin/language-folders?id=${folderId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setLanguageFolders(prev => prev.filter(f => f._id !== folderId));
        alert('✅ Language folder deleted');
      } else {
        alert('❌ Error: ' + (data.error || 'Failed to delete'));
      }
    } catch (err) {
      console.error('Delete error:', err);
      alert('❌ Network error');
    }
  };

  const formatDuration = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  const moveCourse = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= courses.length) return;

    const movingCourse = courses[index];
    const newCourses = [...courses];
    const [moved] = newCourses.splice(index, 1);
    newCourses.splice(targetIndex, 0, moved);

    // Reassign normalized display orders (10, 20, 30...)
    const reorderedCourses = newCourses.map((c, idx) => ({
      ...c,
      order: (idx + 1) * 10,
    }));

    setCourses(reorderedCourses);
    setReorderingCourseId(movingCourse._id);

    try {
      const changed = reorderedCourses.filter(
        (c, idx) => courses[idx]?._id !== c._id || courses[idx]?.order !== c.order
      );

      await Promise.all(
        changed.map(async (c) => {
          await fetch('/api/admin/recorded-courses', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              courseId: c._id,
              order: c.order,
            }),
          });
        })
      );
    } catch (err) {
      console.error('Failed to reorder workshops:', err);
      if (selectedFolder) {
        fetchCourses(selectedFolder._id);
      } else {
        fetchCourses();
      }
    } finally {
      setReorderingCourseId(null);
    }
  };

  if (!token || !authChecked) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  // Non-superadmin - show access denied while redirecting
  if (!isSuperAdmin) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <ShieldAlert className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-white mb-2">Access Denied</h1>
          <p className="text-gray-400">E-Learning management requires super admin access.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black p-6">
      {/* Header - Always visible */}
      <div className="mb-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-0 mb-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-green-500/20 rounded-xl flex items-center justify-center">
              <GraduationCap className="w-6 h-6 text-green-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">
                {selectedFolder ? `${selectedFolder.flag} ${selectedFolder.name}` : 'E-Learning'}
              </h1>
              <p className="text-sm text-gray-400">
                {selectedFolder ? 'Manage workshops in this folder' : 'Manage courses and language folders'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <button
              onClick={() => {
                const url = typeof window !== 'undefined' ? `${window.location.origin}/enquiry` : 'https://swaryoga.com/enquiry';
                navigator.clipboard.writeText(url);
                setCopiedFormLink(true);
                setTimeout(() => setCopiedFormLink(false), 2000);
              }}
              className="flex items-center gap-2 px-4 py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl transition-all duration-200 hover:scale-105 shadow-md active:scale-95 text-sm"
              title="Copy All-in-One Workshop Enquiry Form Link"
            >
              {copiedFormLink ? <Check size={18} /> : <LinkIcon size={18} />}
              {copiedFormLink ? 'Copied Form Link!' : 'Copy Form Link'}
            </button>
            {selectedFolder && (
              <button
                onClick={() => {
                  setSelectedFolder(null);
                  setStatusFilter('all');
                  if (typeof window !== 'undefined') {
                    window.history.replaceState(null, '', '/admin/crm/e-learning');
                  }
                }}
                className="flex items-center gap-2 px-3 sm:px-5 py-2 sm:py-2.5 bg-gray-700 hover:bg-gray-600 text-white font-semibold rounded-lg transition-colors text-sm"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Back to Folders
              </button>
            )}
            <Link
              href="/admin/crm/e-learning/dashboard"
              className="flex items-center gap-2 px-5 py-2.5 bg-indigo-500 hover:bg-indigo-600 text-white font-semibold rounded-lg transition-colors"
              title="View analytics dashboard"
            >
              <BarChart3 size={18} />
              Dashboard
            </Link>
            <Link
              href="/admin/crm/e-learning/results"
              className="flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-black font-semibold rounded-lg transition-colors shadow-lg shadow-amber-500/10"
              title="View student results, daily tasks, and question answers in bulk"
            >
              <Award size={18} />
              Results & Tasks
            </Link>
            <Link
              href="/admin/crm/e-learning/users"
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-500 hover:bg-blue-600 text-black font-semibold rounded-lg transition-colors"
            >
              <Users size={18} />
              Manage Users
            </Link>
            {!selectedFolder && (
              <button
                onClick={() => {
                  setLanguageFolderToEdit(null);
                  setShowLanguageFolderModal(true);
                }}
                className="flex items-center gap-2 px-5 py-2.5 bg-purple-500 hover:bg-purple-600 text-white font-semibold rounded-lg transition-colors"
              >
                <Folder size={18} />
                Create Folder
              </button>
            )}
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-2 px-5 py-2.5 bg-green-500 hover:bg-green-600 text-black font-semibold rounded-lg transition-colors"
            >
              <Plus size={18} />
              Add Workshop
            </button>
          </div>
        </div>
      </div>

      {/* Phase 1: Language Folders Grid */}
      {!selectedFolder && (
        <div className="mb-12">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-0 mb-6">
            <div>
              <h2 className="text-xl font-bold text-white">Language Folders</h2>
              <p className="text-sm text-gray-400">Click a folder to manage its workshops</p>
            </div>
          </div>

          {languageFolders.length === 0 ? (
            <div className="text-center py-20 bg-gray-900/50 rounded-2xl border border-gray-800">
              <Folder className="w-16 h-16 text-gray-600 mx-auto mb-4" />
              <p className="text-gray-400 text-lg">No language folders yet</p>
              <p className="text-gray-500 text-sm mt-2">Create a language folder to get started</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {languageFolders.map((folder) => (
              <div key={folder._id} className="group relative bg-gray-900/50 rounded-xl border border-gray-800 overflow-hidden hover:border-green-600 hover:bg-gray-900 transition-all cursor-pointer">
                {/* Clickable Thumbnail Area */}
                <button
                  onClick={() => {
                    setSelectedFolder(folder);
                    setStatusFilter('all');
                    if (typeof window !== 'undefined') {
                      window.history.replaceState(null, '', `/admin/crm/e-learning?folderId=${encodeURIComponent(folder._id)}`);
                    }
                  }}
                  className="w-full block"
                >
                  <div className="relative h-40 bg-gradient-to-br from-green-950 via-gray-900 to-green-900 overflow-hidden flex items-center justify-center">
                    {folder.thumbnail ? (
                      <>
                        <img src={folder.thumbnail} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover blur-md opacity-30 scale-110 pointer-events-none" />
                        <img src={folder.thumbnail} alt={folder.name} className="relative z-10 w-full h-full object-contain group-hover:scale-105 transition-transform" />
                      </>
                    ) : (
                      <div className="flex items-center justify-center h-full">
                        <Folder className="w-12 h-12 text-green-400/50" />
                      </div>
                    )}
                    {!folder.isActive && (
                      <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                        <span className="text-white text-xs font-semibold bg-red-600 px-2 py-1 rounded">Inactive</span>
                      </div>
                    )}
                    {folder.isActive && (
                      <div className="absolute inset-0 bg-black/30 group-hover:bg-black/40 flex items-center justify-center transition-all opacity-0 group-hover:opacity-100">
                        <span className="text-white font-semibold flex items-center gap-2">
                          Manage Workshops
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                          </svg>
                        </span>
                      </div>
                    )}
                  </div>
                </button>

                {/* Content */}
                <div className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-2xl">{folder.flag}</span>
                    <h3 className="text-white font-bold truncate flex-1">{folder.name}</h3>
                  </div>
                  <p className="text-xs text-gray-500 mb-4">{folder.code}</p>

                  {/* Actions */}
                  <div className="flex gap-2">
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        setLanguageFolderToEdit(folder);
                        setShowLanguageFolderModal(true);
                      }}
                      className="flex-1 px-3 py-2 bg-yellow-500/20 hover:bg-yellow-500/30 text-yellow-400 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1"
                    >
                      <Edit2 size={14} />
                      Edit
                    </button>
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        deleteLanguageFolder(folder._id);
                      }}
                      className="flex-1 px-3 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-400 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1"
                    >
                      <Trash2 size={14} />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      )}

      {/* Phase 2: Courses Table */}
      {selectedFolder && (
      <>
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin w-10 h-10 border-4 border-green-500 border-t-transparent rounded-full" />
          <span className="ml-3 text-gray-400">Loading courses...</span>
        </div>
      ) : error ? (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-lg">
          {error}
          <button onClick={() => fetchCourses()} className="ml-4 text-yellow-400 underline hover:no-underline">Retry</button>
        </div>
      ) : courses.length === 0 ? (
        <div className="text-center py-20 bg-gray-900/50 rounded-2xl border border-gray-800">
          <Video className="w-16 h-16 text-gray-600 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-white mb-2">No Courses Yet</h3>
          <p className="text-gray-400 mb-6">Create your first recorded course</p>
          <button 
            onClick={() => setShowCreateModal(true)}
            className="px-6 py-3 bg-green-500 hover:bg-green-600 text-black font-semibold rounded-lg transition-colors"
          >
            Create Course
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Status Filter Bar (All / Published / Draft) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {([
                { key: 'all', label: 'All', count: courses.length },
                { key: 'published', label: 'Published', count: courses.filter(c => c.isPublished).length },
                { key: 'draft', label: 'Draft', count: courses.filter(c => !c.isPublished).length },
              ] as const).map((tabItem) => (
                <button
                  key={tabItem.key}
                  onClick={() => setStatusFilter(tabItem.key)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                    statusFilter === tabItem.key
                      ? 'bg-green-500/20 text-green-400 border-green-500/40'
                      : 'bg-gray-900/60 text-gray-400 border-gray-800 hover:text-white hover:border-gray-700'
                  }`}
                >
                  {tabItem.label} ({tabItem.count})
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-500">Click Status pill to toggle Draft / Published</p>
          </div>

          <div className="bg-gray-900/50 rounded-2xl border border-gray-800 overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-900/80 border-b border-gray-800">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-semibold text-green-400 uppercase tracking-wider">Course</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-green-400 uppercase tracking-wider">Level</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-green-400 uppercase tracking-wider">Videos</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-green-400 uppercase tracking-wider">Price</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-green-400 uppercase tracking-wider">Enrolled</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-green-400 uppercase tracking-wider">Status</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-green-400 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {courses
                .filter((course) => statusFilter === 'all' ? true : statusFilter === 'published' ? course.isPublished : !course.isPublished)
                .map((course) => {
                const index = courses.findIndex((c) => c._id === course._id);
                return (
                <tr key={course._id} className="hover:bg-gray-800/50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-16 h-12 bg-gray-950 rounded-lg overflow-hidden flex-shrink-0 border border-gray-700 flex items-center justify-center">
                        {course.thumbnail ? (
                          <img src={course.thumbnail} alt="" className="w-full h-full object-contain" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Video className="w-5 h-5 text-gray-500" />
                          </div>
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-white">
                          {getCourseTitle(course)}
                        </p>
                        <p className="text-sm text-gray-500">{course.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-3 py-1 text-xs font-semibold rounded-full ${
                      course.level === 'beginner' ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
                      course.level === 'intermediate' ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30' :
                      'bg-red-500/20 text-red-400 border border-red-500/30'
                    }`}>
                      {course.level}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-white">
                    <span className="text-yellow-400 font-semibold">{course.totalVideos !== undefined && course.totalVideos > 0 ? course.totalVideos : (course.videoCount || 0)}</span>
                    <span className="text-gray-500 text-sm ml-1">
                      ({formatDuration(course.totalDuration || 0)})
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    {course.isFree ? (
                      <span className="text-green-400 font-semibold">Free</span>
                    ) : (
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-white font-medium">₹{course.pricing?.INR?.price || 0}</span>
                          {course.discount ? (
                            <span className="text-[11px] font-semibold text-rose-400 bg-rose-500/10 px-1.5 py-0.5 rounded">
                              -{course.discount}%
                            </span>
                          ) : null}
                        </div>
                        {course.promoCode && (
                          <div className="mt-1 flex items-center gap-1 text-[11px] font-mono">
                            <span className="text-blue-400 bg-blue-500/10 border border-blue-500/20 px-1.5 py-0.2 rounded">
                              {course.promoCode} (-{course.promoDiscount || 0}%)
                            </span>
                            {course.promoExpiry && Date.now() > new Date(course.promoExpiry).getTime() && (
                              <span className="text-[10px] text-rose-400 bg-rose-500/20 px-1 rounded font-sans">
                                Expired
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-yellow-400 font-semibold">{course.enrollmentCount || 0}</span>
                  </td>
                  <td className="px-6 py-4">
                    <button
                      onClick={() => togglePublish(course)}
                      disabled={togglingPublishId === course._id}
                      className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full transition-colors disabled:opacity-60 ${
                        course.isPublished
                          ? 'bg-green-500/20 text-green-400 border border-green-500/30 hover:bg-green-500/30'
                          : 'bg-gray-700/50 text-gray-400 border border-gray-600 hover:bg-gray-700'
                      }`}
                    >
                      {togglingPublishId === course._id ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : course.isPublished ? (
                        <Eye size={12} />
                      ) : (
                        <EyeOff size={12} />
                      )}
                      {course.isPublished ? 'Published' : 'Draft'}
                    </button>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-end gap-1">
                      {/* Move Up */}
                      <button
                        onClick={() => moveCourse(index, 'up')}
                        disabled={index === 0 || reorderingCourseId === course._id}
                        className="p-2 hover:bg-gray-800 text-gray-400 hover:text-white disabled:opacity-20 disabled:cursor-not-allowed rounded-lg transition-colors border border-transparent hover:border-gray-700"
                        title="Move Up"
                      >
                        {reorderingCourseId === course._id ? (
                          <Loader2 size={16} className="animate-spin text-green-400" />
                        ) : (
                          <ArrowUp size={16} />
                        )}
                      </button>

                      {/* Move Down */}
                      <button
                        onClick={() => moveCourse(index, 'down')}
                        disabled={index === courses.length - 1 || reorderingCourseId === course._id}
                        className="p-2 hover:bg-gray-800 text-gray-400 hover:text-white disabled:opacity-20 disabled:cursor-not-allowed rounded-lg transition-colors border border-transparent hover:border-gray-700"
                        title="Move Down"
                      >
                        {reorderingCourseId === course._id ? (
                          <Loader2 size={16} className="animate-spin text-green-400" />
                        ) : (
                          <ArrowDown size={16} />
                        )}
                      </button>

                      <Link
                        href={`/admin/crm/e-learning/${course._id}/videos`}
                        className="p-2 hover:bg-green-500/20 text-green-400 rounded-lg transition-colors"
                        title="Manage Videos"
                      >
                        <Video size={18} />
                      </Link>
                      <Link
                        href={`/admin/crm/e-learning/${course._id}/edit${selectedFolder?._id ? `?folderId=${encodeURIComponent(selectedFolder._id)}` : ''}`}
                        className="p-2 hover:bg-yellow-500/20 text-yellow-400 rounded-lg transition-colors"
                        title="Edit Course"
                      >
                        <Edit2 size={18} />
                      </Link>
                      <button
                        onClick={() => openDuplicateModal(course)}
                        className="p-2 hover:bg-blue-500/20 text-blue-400 rounded-lg transition-colors"
                        title="Duplicate Course"
                      >
                        <Copy size={18} />
                      </button>
                      <button
                        onClick={() => setCourseToDub(course)}
                        className="p-2 hover:bg-cyan-500/20 text-cyan-400 rounded-lg transition-colors"
                        title="AI Dub Into All Languages"
                      >
                        <Globe size={18} />
                      </button>
                      <button
                        onClick={() => deleteCourse(course._id)}
                        className="p-2 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors"
                        title="Delete Course"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </div>
      )}
      </>
      )}

      {/* Create Course Modal */}
      {showCreateModal && (
        <CreateCourseModal
          token={token}
          folderId={selectedFolder?._id || null}
          onClose={() => setShowCreateModal(false)}
          onCreated={() => {
            setShowCreateModal(false);
            if (selectedFolder) {
              fetchCourses(selectedFolder._id);
            }
          }}
        />
      )}

      {/* Duplicate Course Modal */}
      {showDuplicateModal && courseToDuplicate && (
        <DuplicateCourseModal
          token={token}
          course={courseToDuplicate}
          folderId={selectedFolder?._id || null}
          onClose={() => {
            setShowDuplicateModal(false);
            setCourseToDuplicate(null);
          }}
          onCreated={() => {
            setShowDuplicateModal(false);
            setCourseToDuplicate(null);
            if (selectedFolder) {
              fetchCourses(selectedFolder._id);
            }
          }}
        />
      )}

      {/* Language Folder Modal */}
      {showLanguageFolderModal && (
        <LanguageFolderModal
          token={token}
          folder={languageFolderToEdit}
          onClose={() => {
            setShowLanguageFolderModal(false);
            setLanguageFolderToEdit(null);
          }}
          onSaved={() => {
            setShowLanguageFolderModal(false);
            setLanguageFolderToEdit(null);
            fetchLanguageFolders();
          }}
        />
      )}

      {/* AI Multilingual Course Clone & Dub Modal */}
      {courseToDub && token && (
        <CourseMultiLangDubModal
          token={token}
          courseId={courseToDub._id}
          courseTitle={getCourseTitle(courseToDub)}
          sourceLang={(courseToDub as any).videoLanguage || 'hi'}
          onClose={() => setCourseToDub(null)}
        />
      )}
    </div>
  );
}

function DuplicateCourseModal({ token, course, folderId, onClose, onCreated }: { token: string; course: Course; folderId: string | null; onClose: () => void; onCreated: () => void }) {
  const [title, setTitle] = useState(`${getCourseTitle(course)} (Copy)`);
  const [slug, setSlug] = useState(`${course.slug}-copy`);
  const [description, setDescription] = useState(course.content?.en?.description || '');
  const [level, setLevel] = useState(course.level || 'beginner');
  const [language, setLanguage] = useState((course as any).videoLanguage || 'en');
  const [showLanguageDropdown, setShowLanguageDropdown] = useState(false);
  const [totalVideos, setTotalVideos] = useState(String(course.totalVideos ?? course.videoCount ?? 0));
  const [duration, setDuration] = useState(String(course.totalDuration || 0));
  const [thumbnail, setThumbnail] = useState(course.thumbnail || '');
  const [priceINR, setPriceINR] = useState(String(course.pricing?.INR?.price || 0));
  const [priceNPR, setPriceNPR] = useState(String(course.pricing?.NPR?.price || 0));
  const [priceUSD, setPriceUSD] = useState(String(course.pricing?.USD?.price || 0));
  const [discount, setDiscount] = useState(String(course.discount || 0));
  const [promoCode, setPromoCode] = useState(course.promoCode || '');
  const [promoDiscount, setPromoDiscount] = useState(String((course as any).promoDiscount || 0));
  const [promoExpiry, setPromoExpiry] = useState((course as any).promoExpiry || '');
  const [promoSubmitted, setPromoSubmitted] = useState(Boolean(course.promoCode));
  const [isFree, setIsFree] = useState(course.isFree || false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !slug) {
      setError('Title and slug are required');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/recorded-courses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          slug: slug.toLowerCase().replace(/\s+/g, '-'),
          content: {
            en: {
              title,
              subtitle: '',
              description,
              language
            },
            ...(language !== 'en' ? {
              [language]: {
                title,
                subtitle: '',
                description,
                language
              }
            } : {}),
          },
          videoLanguage: language,
          level,
          thumbnail,
          totalVideos: parseInt(totalVideos) || 0,
          totalDuration: parseInt(duration) || 0,
          pricing: {
            INR: { price: isFree ? 0 : parseInt(priceINR) || 0 },
            NPR: { price: isFree ? 0 : parseInt(priceNPR) || 0 },
            USD: { price: isFree ? 0 : parseInt(priceUSD) || 0 },
          },
          discount: parseInt(discount) || 0,
          promoCode: promoCode ? promoCode.trim().toUpperCase() : null,
          promoDiscount: parseInt(promoDiscount) || 0,
          promoExpiry: promoExpiry || null,
          isFree,
          isPublished: false,
          isActive: true,
          folderId: folderId || null,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        onCreated();
      } else {
        setError(data.error || 'Failed to duplicate course');
      }
    } catch (err) {
      setError('Network error: ' + (err instanceof Error ? err.message : 'Unknown error'));
      console.error('Duplicate error:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-gray-900 rounded-2xl border border-gray-800 w-full max-w-2xl my-8">
        <div className="flex items-center justify-between p-6 border-b border-gray-800 sticky top-0 bg-gray-900">
          <h2 className="text-xl font-bold text-white">Duplicate Workshop</h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-800 rounded-lg text-gray-400">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          {/* Row 1 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-green-400 mb-2">Workshop Name *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-green-500 focus:outline-none"
                placeholder="Yoga Fundamentals"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-green-400 mb-2">URL Slug *</label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-green-500 focus:outline-none"
                placeholder="yoga-fundamentals"
                required
              />
            </div>
          </div>

          {/* Row 2 */}
          <div>
            <label className="block text-sm font-medium text-green-400 mb-2">Workshop Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-green-500 focus:outline-none resize-none"
              placeholder="Describe your workshop..."
              rows={3}
            />
          </div>

          {/* Row 3 */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-green-400 mb-2">Level</label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white focus:border-green-500 focus:outline-none"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-green-400 mb-2">Language</label>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowLanguageDropdown(!showLanguageDropdown)}
                  className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white focus:border-green-500 focus:outline-none text-left flex justify-between items-center"
                >
                  <span>{languageOptions.find(l => l.code === language)?.name || 'Select Language'}</span>
                  <svg className={`w-5 h-5 transition-transform ${showLanguageDropdown ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {showLanguageDropdown && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-black border border-gray-700 rounded-lg p-2 grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto z-10">
                    {languageOptions.map((lang) => (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => {
                          setLanguage(lang.code);
                          setShowLanguageDropdown(false);
                        }}
                        className={`px-3 py-2 rounded text-sm font-medium transition-all ${
                          language === lang.code
                            ? 'bg-green-600 text-white'
                            : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                        }`}
                      >
                        {lang.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-green-400 mb-2">Total Videos</label>
              <input
                type="number"
                value={totalVideos}
                onChange={(e) => setTotalVideos(e.target.value)}
                className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-green-500 focus:outline-none"
                placeholder="0"
                min="0"
              />
            </div>
          </div>

          {/* Row 4 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-green-400 mb-2">Workshop Duration (seconds)</label>
              <input
                type="number"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-green-500 focus:outline-none"
                placeholder="0"
                min="0"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-green-400 mb-2">Thumbnail URL</label>
              <input
                type="url"
                value={thumbnail}
                onChange={(e) => setThumbnail(e.target.value)}
                className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-green-500 focus:outline-none"
                placeholder="https://example.com/thumb.jpg"
              />
              {thumbnail && (
                <div className="mt-2 relative rounded-lg overflow-hidden bg-gray-950 border border-gray-800 max-h-36 flex items-center justify-center p-1">
                  <img src={thumbnail} alt="Preview" className="max-h-32 w-auto object-contain rounded" onError={(e) => (e.currentTarget.style.display = 'none')} />
                </div>
              )}
            </div>
          </div>

          {/* Free Course Checkbox */}
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isFree"
              checked={isFree}
              onChange={(e) => setIsFree(e.target.checked)}
              className="w-5 h-5 rounded border-gray-600 bg-black text-green-500 focus:ring-green-500"
            />
            <label htmlFor="isFree" className="text-white cursor-pointer text-sm font-medium">
              Make this a Free Workshop
            </label>
          </div>

          {/* Pricing Section */}
          {!isFree && (
            <>
              <div className="border-t border-gray-700 pt-4">
                <h3 className="text-sm font-semibold text-green-400 mb-4">Pricing</h3>

                {/* Row 5 - Pricing */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Price INR (₹)</label>
                    <input
                      type="number"
                      value={priceINR}
                      onChange={(e) => setPriceINR(e.target.value)}
                      className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-green-500 focus:outline-none"
                      placeholder="0"
                      min="0"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Price NPR (रु)</label>
                    <input
                      type="number"
                      value={priceNPR}
                      onChange={(e) => setPriceNPR(e.target.value)}
                      className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-green-500 focus:outline-none"
                      placeholder="0"
                      min="0"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Price USD ($)</label>
                    <input
                      type="number"
                      value={priceUSD}
                      onChange={(e) => setPriceUSD(e.target.value)}
                      className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-green-500 focus:outline-none"
                      placeholder="0"
                      min="0"
                      step="0.01"
                    />
                  </div>
                </div>

                {/* ───────────────────────────────────────────────────────────── */}
                {/* WAY 1: DIRECT FRONTEND DISCOUNT */}
                {/* ───────────────────────────────────────────────────────────── */}
                <div className="bg-gradient-to-br from-gray-900 to-gray-800/90 rounded-xl p-4 border border-red-500/30 mb-5 shadow-lg">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3 pb-3 border-b border-gray-700/60">
                    <div className="flex items-center gap-2">
                      <span className="bg-red-500/20 text-red-400 border border-red-500/40 text-xs px-2.5 py-0.5 rounded font-bold uppercase tracking-wider">
                        Way 1
                      </span>
                      <h4 className="text-sm font-bold text-white">Direct Frontend Discount (%)</h4>
                    </div>
                    <span className="text-xs text-red-300/80">Affects website catalog & course page directly</span>
                  </div>

                  {/* Quick Presets for Frontend Discount */}
                  <div className="mb-3">
                    <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                      Quick Discount Presets
                    </label>
                    <div className="grid grid-cols-5 gap-2">
                      {[
                        { pct: 10, label: '10% OFF' },
                        { pct: 25, label: '25% OFF' },
                        { pct: 33, label: '33% OFF' },
                        { pct: 50, label: '50% OFF' },
                        { pct: 75, label: '75% OFF' },
                      ].map(({ pct, label }) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setDiscount(String(pct))}
                          className={`py-2 px-1 text-xs font-bold rounded-lg border transition-all text-center ${
                            parseInt(discount) === pct
                              ? 'bg-red-500/30 border-red-500 text-red-300 ring-2 ring-red-500/50'
                              : 'bg-black/60 border-gray-700 text-gray-300 hover:border-gray-500 hover:bg-gray-800'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Discount % Input & Direct Preview */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-medium text-gray-300">Website Discount (%)</label>
                        <span className="text-xs text-gray-500">0 - 100%</span>
                      </div>
                      <div className="relative">
                        <input
                          type="number"
                          value={discount}
                          onChange={(e) => {
                            const val = Math.min(100, Math.max(0, parseInt(e.target.value) || 0));
                            setDiscount(String(val));
                          }}
                          className="w-full px-4 py-2.5 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-red-500 focus:outline-none"
                          placeholder="0"
                          min="0"
                          max="100"
                        />
                        <span className="absolute right-4 top-2.5 text-gray-500 text-sm font-bold">%</span>
                      </div>
                    </div>

                    {/* Live Website Price Preview */}
                    {parseInt(priceINR) > 0 && (
                      <div className="bg-black/50 border border-gray-700/80 rounded-lg p-3 text-center">
                        <p className="text-xs text-gray-400 mb-1">Public Website Price (All Visitors):</p>
                        <div className="flex items-center gap-2 justify-center flex-wrap">
                          {parseInt(discount) > 0 ? (
                            <>
                              <span className="text-gray-400 line-through text-sm">
                                ₹{parseInt(priceINR).toLocaleString()}
                              </span>
                              <span className="text-gray-500 text-xs">→</span>
                              <span className="text-2xl font-black text-red-400">
                                ₹{Math.round(parseInt(priceINR) * (1 - (parseInt(discount) || 0) / 100)).toLocaleString()}
                              </span>
                              <span className="bg-red-500/20 text-red-400 px-2 py-0.5 rounded text-xs font-bold">
                                {discount}% OFF
                              </span>
                            </>
                          ) : (
                            <span className="text-xl font-black text-green-400">
                              ₹{parseInt(priceINR).toLocaleString()}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* ───────────────────────────────────────────────────────────── */}
                {/* WAY 2: SECRET / CIRCULATED PROMO CODE */}
                {/* ───────────────────────────────────────────────────────────── */}
                <div className="bg-gradient-to-br from-gray-900 to-blue-950/40 rounded-xl p-4 border border-blue-500/40 mb-5 shadow-lg">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3 pb-3 border-b border-gray-700/60">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="bg-blue-500/20 text-blue-400 border border-blue-500/40 text-xs px-2.5 py-0.5 rounded font-bold uppercase tracking-wider">
                        Way 2
                      </span>
                      <h4 className="text-sm font-bold text-white">Secret Circulated Promo Code</h4>
                      {promoSubmitted && promoCode.trim() && parseInt(promoDiscount) > 0 && (
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold shadow-sm border ${
                          promoExpiry && Date.now() > new Date(promoExpiry).getTime()
                            ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                            : 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                        }`}>
                          <Check className="w-3.5 h-3.5" />
                          <span>
                            Added: <span className="font-mono text-white underline">{promoCode.trim()}</span> ({promoDiscount}% OFF
                            {promoExpiry
                              ? Date.now() > new Date(promoExpiry).getTime()
                                ? ' • EXPIRED'
                                : ` • Exp: ${new Date(promoExpiry).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} 11:59 PM`
                              : ''}
                            )
                          </span>
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-blue-300 hidden md:inline">Circulate to people • Applied at payment option</span>
                      <button
                        type="button"
                        onClick={() => {
                          if (!promoCode.trim()) {
                            alert('Please enter a promo code first.');
                            return;
                          }
                          setPromoSubmitted(true);
                        }}
                        className="px-3 py-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold rounded-lg transition-all shadow-md active:scale-95 flex items-center gap-1.5 border border-blue-400/40"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{promoSubmitted && promoCode.trim() ? '✓ Added' : 'Submit'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-3">
                    {/* Promo Code Input */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-medium text-gray-300">Promo Code to Circulate</label>
                        <button
                          type="button"
                          onClick={() => {
                            setPromoCode('SWAR010');
                            setPromoSubmitted(true);
                          }}
                          className="text-xs text-blue-400 hover:text-blue-300 underline underline-offset-2"
                        >
                          Use SWAR010
                        </button>
                      </div>
                      <input
                        type="text"
                        value={promoCode}
                        onChange={(e) => {
                          setPromoCode(e.target.value.toUpperCase().replace(/\s+/g, ''));
                          setPromoSubmitted(false);
                        }}
                        className="w-full px-4 py-2.5 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none uppercase font-mono tracking-wider text-sm"
                        placeholder="e.g. SWAR010"
                      />
                    </div>

                    {/* Promo Discount (%) */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-medium text-gray-300">Promo Discount (%)</label>
                        <span className="text-xs text-gray-500">Auto less at payment</span>
                      </div>
                      <div className="relative">
                        <input
                          type="number"
                          value={promoDiscount}
                          onChange={(e) => {
                            const val = Math.min(100, Math.max(0, parseInt(e.target.value) || 0));
                            setPromoDiscount(String(val));
                            setPromoSubmitted(false);
                          }}
                          className="w-full px-4 py-2.5 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
                          placeholder="20"
                          min="0"
                          max="100"
                        />
                        <span className="absolute right-4 top-2.5 text-gray-500 text-sm font-bold">%</span>
                      </div>
                    </div>
                  </div>

                  {/* Quick Presets for Promo Code Discount */}
                  <div className="mb-3">
                    <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                      Quick Promo % Presets
                    </label>
                    <div className="grid grid-cols-5 gap-2">
                      {[10, 15, 20, 25, 50].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => {
                            setPromoDiscount(String(pct));
                            if (promoCode.trim()) setPromoSubmitted(true);
                          }}
                          className={`py-1.5 px-1 text-xs font-bold rounded-lg border transition-all text-center ${
                            parseInt(promoDiscount) === pct
                              ? 'bg-blue-500/30 border-blue-500 text-blue-300 ring-2 ring-blue-500/50'
                              : 'bg-black/60 border-gray-700 text-gray-300 hover:border-gray-500 hover:bg-gray-800'
                          }`}
                        >
                          {pct}% OFF
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Promo Expiration Date Picker (Auto-expires at 11:59 PM) */}
                  <div className="mb-3 p-3 bg-black/40 border border-blue-900/50 rounded-lg">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2">
                      <div>
                        <label className="text-xs font-semibold text-gray-200 flex items-center gap-1.5">
                          <span>⏰</span> Promo Expiration Date (Auto-expires at 11:59 PM)
                        </label>
                        <span className="text-[11px] text-gray-400">
                          Auto-expires on selected date at 11:59 PM sharp
                        </span>
                      </div>
                      {promoExpiry && (
                        <button
                          type="button"
                          onClick={() => {
                            setPromoExpiry('');
                            setPromoSubmitted(false);
                          }}
                          className="text-[11px] text-rose-400 hover:text-rose-300 underline self-start sm:self-auto"
                        >
                          Clear / Remove Expiry
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                      <input
                        type="date"
                        value={getLocalYYYYMMDD(promoExpiry)}
                        onChange={(e) => {
                          if (!e.target.value) {
                            setPromoExpiry('');
                            return;
                          }
                          const [y, m, d] = e.target.value.split('-').map(Number);
                          const exp = new Date(y, m - 1, d, 23, 59, 59, 999);
                          setPromoExpiry(exp.toISOString());
                        }}
                        className="w-full px-3 py-2 bg-black border border-gray-700 rounded-lg text-white text-xs focus:border-blue-500 focus:outline-none"
                      />

                      {/* Quick Expiry Date Presets */}
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { label: 'Tonight', days: 0 },
                          { label: 'Tomorrow', days: 1 },
                          { label: '+3 Days', days: 3 },
                          { label: '+7 Days', days: 7 },
                          { label: '+30 Days', days: 30 },
                        ].map((preset) => {
                          const isSelected = (() => {
                            if (!promoExpiry) return false;
                            const target = new Date();
                            target.setDate(target.getDate() + preset.days);
                            return getLocalYYYYMMDD(promoExpiry) === getLocalYYYYMMDD(target.toISOString());
                          })();
                          return (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => {
                                const exp = new Date();
                                exp.setDate(exp.getDate() + preset.days);
                                exp.setHours(23, 59, 59, 999);
                                setPromoExpiry(exp.toISOString());
                              }}
                              className={`px-2 py-1 text-[11px] font-medium rounded border transition-all ${
                                isSelected
                                  ? 'bg-blue-600 text-white border-blue-400'
                                  : 'bg-gray-800/80 text-gray-300 border-gray-700 hover:bg-gray-700 hover:text-white'
                              }`}
                            >
                              {preset.label}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => setPromoExpiry('')}
                          className={`px-2 py-1 text-[11px] font-medium rounded border transition-all ${
                            !promoExpiry
                              ? 'bg-gray-700 text-white border-gray-500'
                              : 'bg-black text-gray-400 border-gray-800 hover:text-gray-300'
                          }`}
                        >
                          No Expiry
                        </button>
                      </div>
                    </div>

                    {/* Expiry status banner */}
                    {promoExpiry ? (
                      (() => {
                        const isExpired = Date.now() > new Date(promoExpiry).getTime();
                        const expDate = new Date(promoExpiry);
                        const formatted = expDate.toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        });
                        return (
                          <div
                            className={`mt-2.5 px-3 py-1.5 rounded-md text-xs flex items-center justify-between border ${
                              isExpired
                                ? 'bg-rose-950/50 border-rose-600/50 text-rose-300'
                                : 'bg-blue-950/50 border-blue-600/50 text-blue-200'
                            }`}
                          >
                            <span className="flex items-center gap-1.5">
                              <span>{isExpired ? '⚠️' : '⏰'}</span>
                              <span>
                                <strong>{isExpired ? 'EXPIRED' : 'ACTIVE'}:</strong> Auto-expires at{' '}
                                <strong className="text-white">11:59 PM</strong> on{' '}
                                <strong className="text-white">{formatted}</strong>
                              </span>
                            </span>
                            {isExpired && (
                              <span className="text-[10px] font-bold uppercase tracking-wider bg-rose-500/30 text-rose-300 px-2 py-0.5 rounded border border-rose-500/40">
                                Expired • Inactive
                              </span>
                            )}
                          </div>
                        );
                      })()
                    ) : (
                      <div className="mt-2 text-[11px] text-gray-400 flex items-center gap-1">
                        <span>♾️</span>
                        <span>No expiry date set — promo code will remain valid indefinitely until removed.</span>
                      </div>
                    )}
                  </div>

                  {/* Submit / Add Promo Code Action Bar */}
                  <div className="flex items-center justify-between gap-3 mb-3 p-2.5 bg-blue-950/30 border border-blue-500/30 rounded-lg">
                    <div className="text-xs text-gray-300">
                      {promoSubmitted && promoCode.trim() ? (
                        <span className="text-emerald-400 font-semibold flex items-center gap-1.5">
                          <Check className="w-4 h-4 text-emerald-400" />
                          Promo code added &amp; active in header!
                        </span>
                      ) : (
                        <span>Ready to add? Click Submit to activate and show in header.</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!promoCode.trim()) {
                          alert('Please enter a promo code first.');
                          return;
                        }
                        setPromoSubmitted(true);
                      }}
                      className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold rounded-lg transition-all shadow-md active:scale-95 flex items-center gap-1.5 border border-blue-400/40"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{promoSubmitted && promoCode.trim() ? '✓ Promo Code Added' : 'Submit & Add Promo Code'}</span>
                    </button>
                  </div>

                  {/* Promo Live Preview */}
                  {parseInt(priceINR) > 0 && (
                    <div className="bg-black/50 border border-blue-800/60 rounded-lg p-3 text-center">
                      {promoCode.trim() && parseInt(promoDiscount) > 0 ? (
                        <>
                          <p className="text-xs text-blue-300 mb-1">
                            When student enters <span className="font-mono font-bold text-white px-1.5 py-0.5 bg-blue-900/60 rounded border border-blue-700">{promoCode}</span> in payment option:
                          </p>
                          <div className="flex items-center gap-2 justify-center flex-wrap">
                            <span className="text-gray-400 line-through text-sm">
                              ₹{Math.round(parseInt(priceINR) * (1 - (parseInt(discount) || 0) / 100)).toLocaleString()}
                            </span>
                            <span className="text-blue-400 text-xs">→</span>
                            <span className="text-2xl font-black text-emerald-400">
                              ₹{Math.max(
                                0,
                                Math.round(
                                  Math.round(parseInt(priceINR) * (1 - (parseInt(discount) || 0) / 100)) *
                                    (1 - (parseInt(promoDiscount) || 0) / 100)
                                )
                              ).toLocaleString()}
                            </span>
                            <span className="bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded text-xs font-bold">
                              {promoDiscount}% Promo OFF (Saves extra ₹{(
                                Math.round(parseInt(priceINR) * (1 - (parseInt(discount) || 0) / 100)) -
                                Math.max(
                                0,
                                Math.round(
                                  Math.round(parseInt(priceINR) * (1 - (parseInt(discount) || 0) / 100)) *
                                    (1 - (parseInt(promoDiscount) || 0) / 100)
                                )
                              )
                            ).toLocaleString()})
                            </span>
                            {promoExpiry && (
                              <span className={`px-2 py-0.5 rounded text-xs font-bold border ${
                                Date.now() > new Date(promoExpiry).getTime()
                                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                  : 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                              }`}>
                                {Date.now() > new Date(promoExpiry).getTime()
                                  ? '⚠️ Expired'
                                  : `Valid until ${new Date(promoExpiry).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} 11:59 PM`}
                              </span>
                            )}
                          </div>
                        </>
                      ) : (
                        <p className="text-xs text-gray-400">
                          {promoCode.trim()
                            ? 'Set a Promo Discount % above to activate promo savings at checkout.'
                            : 'Enter a promo code and % above to provide secret discounts at payment option.'}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Buttons */}
          <div className="flex gap-3 pt-6 border-t border-gray-700">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 border border-gray-600 text-gray-300 rounded-lg hover:bg-gray-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-3 bg-blue-500 hover:bg-blue-600 text-white font-semibold rounded-lg transition-colors disabled:opacity-50"
            >
              {saving ? 'Duplicating...' : 'Duplicate Workshop'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CreateCourseModal({ token, folderId, onClose, onCreated }: { token: string; folderId: string | null; onClose: () => void; onCreated: () => void }) {
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [level, setLevel] = useState('beginner');
  const [language, setLanguage] = useState('en');
  const [showLanguageDropdown, setShowLanguageDropdown] = useState(false);
  const [totalVideos, setTotalVideos] = useState('0');
  const [duration, setDuration] = useState('0');
  const [thumbnail, setThumbnail] = useState('');
  const [priceINR, setPriceINR] = useState('0');
  const [priceNPR, setPriceNPR] = useState('0');
  const [priceUSD, setPriceUSD] = useState('0');
  const [discount, setDiscount] = useState('0');
  const [promoCode, setPromoCode] = useState('');
  const [promoDiscount, setPromoDiscount] = useState('0');
  const [promoExpiry, setPromoExpiry] = useState('');
  const [promoSubmitted, setPromoSubmitted] = useState(false);
  const [isFree, setIsFree] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !slug) {
      setError('Title and slug are required');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/recorded-courses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          slug: slug.toLowerCase().replace(/\s+/g, '-'),
          content: {
            en: {
              title,
              subtitle: '',
              description,
              language
            },
            ...(language !== 'en' ? {
              [language]: {
                title,
                subtitle: '',
                description,
                language
              }
            } : {}),
          },
          videoLanguage: language,
          level,
          thumbnail,
          totalVideos: parseInt(totalVideos) || 0,
          totalDuration: parseInt(duration) || 0,
          pricing: {
            INR: { price: isFree ? 0 : parseInt(priceINR) || 0 },
            NPR: { price: isFree ? 0 : parseInt(priceNPR) || 0 },
            USD: { price: isFree ? 0 : parseInt(priceUSD) || 0 },
          },
          discount: parseInt(discount) || 0,
          promoCode: promoCode ? promoCode.trim().toUpperCase() : null,
          promoDiscount: parseInt(promoDiscount) || 0,
          promoExpiry: promoExpiry || null,
          isFree,
          isPublished: false,
          isActive: true,
          folderId: folderId || null,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        onCreated();
      } else {
        setError(data.error || 'Failed to create course');
      }
    } catch (err) {
      setError('Network error: ' + (err instanceof Error ? err.message : 'Unknown error'));
      console.error('Create error:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-gray-900 rounded-2xl border border-gray-800 w-full max-w-2xl my-8">
        <div className="flex items-center justify-between p-6 border-b border-gray-800 sticky top-0 bg-gray-900">
          <h2 className="text-xl font-bold text-white">Create New Workshop</h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-800 rounded-lg text-gray-400">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          {/* Row 1 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-green-400 mb-2">Workshop Name *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-green-500 focus:outline-none"
                placeholder="Yoga Fundamentals"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-green-400 mb-2">URL Slug *</label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-green-500 focus:outline-none"
                placeholder="yoga-fundamentals"
                required
              />
            </div>
          </div>

          {/* Row 2 */}
          <div>
            <label className="block text-sm font-medium text-green-400 mb-2">Workshop Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-green-500 focus:outline-none resize-none"
              placeholder="Describe your workshop..."
              rows={3}
            />
          </div>

          {/* Row 3 */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-green-400 mb-2">Level</label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white focus:border-green-500 focus:outline-none"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-green-400 mb-2">Language</label>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowLanguageDropdown(!showLanguageDropdown)}
                  className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white focus:border-green-500 focus:outline-none text-left flex justify-between items-center"
                >
                  <span>{languageOptions.find(l => l.code === language)?.name || 'Select Language'}</span>
                  <svg className={`w-5 h-5 transition-transform ${showLanguageDropdown ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {showLanguageDropdown && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-black border border-gray-700 rounded-lg p-2 grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto z-10">
                    {languageOptions.map((lang) => (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => {
                          setLanguage(lang.code);
                          setShowLanguageDropdown(false);
                        }}
                        className={`px-3 py-2 rounded text-sm font-medium transition-all ${
                          language === lang.code
                            ? 'bg-green-600 text-white'
                            : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                        }`}
                      >
                        {lang.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-green-400 mb-2">Total Videos</label>
              <input
                type="number"
                value={totalVideos}
                onChange={(e) => setTotalVideos(e.target.value)}
                className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-green-500 focus:outline-none"
                placeholder="0"
                min="0"
              />
            </div>
          </div>

          {/* Row 4 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-green-400 mb-2">Workshop Duration (days)</label>
              <input
                type="number"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-green-500 focus:outline-none"
                placeholder="7"
                min="0"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-green-400 mb-2">Thumbnail URL</label>
              <input
                type="url"
                value={thumbnail}
                onChange={(e) => setThumbnail(e.target.value)}
                className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-green-500 focus:outline-none"
                placeholder="https://example.com/thumb.jpg"
              />
              {thumbnail && (
                <div className="mt-2 relative rounded-lg overflow-hidden bg-gray-950 border border-gray-800 max-h-36 flex items-center justify-center p-1">
                  <img src={thumbnail} alt="Preview" className="max-h-32 w-auto object-contain rounded" onError={(e) => (e.currentTarget.style.display = 'none')} />
                </div>
              )}
            </div>
          </div>

          {/* Free Course Checkbox */}
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isFree"
              checked={isFree}
              onChange={(e) => setIsFree(e.target.checked)}
              className="w-5 h-5 rounded border-gray-600 bg-black text-green-500 focus:ring-green-500"
            />
            <label htmlFor="isFree" className="text-white cursor-pointer text-sm font-medium">
              Make this a Free Workshop
            </label>
          </div>

          {/* Pricing Section */}
          {!isFree && (
            <>
              <div className="border-t border-gray-700 pt-4">
                <h3 className="text-sm font-semibold text-green-400 mb-4">Pricing</h3>

                {/* Row 5 - Pricing */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Price INR (₹)</label>
                    <input
                      type="number"
                      value={priceINR}
                      onChange={(e) => setPriceINR(e.target.value)}
                      className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-green-500 focus:outline-none"
                      placeholder="0"
                      min="0"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Price NPR (रु)</label>
                    <input
                      type="number"
                      value={priceNPR}
                      onChange={(e) => setPriceNPR(e.target.value)}
                      className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-green-500 focus:outline-none"
                      placeholder="0"
                      min="0"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Price USD ($)</label>
                    <input
                      type="number"
                      value={priceUSD}
                      onChange={(e) => setPriceUSD(e.target.value)}
                      className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-green-500 focus:outline-none"
                      placeholder="0"
                      min="0"
                      step="0.01"
                    />
                  </div>
                </div>

                {/* ───────────────────────────────────────────────────────────── */}
                {/* WAY 1: DIRECT FRONTEND DISCOUNT */}
                {/* ───────────────────────────────────────────────────────────── */}
                <div className="bg-gradient-to-br from-gray-900 to-gray-800/90 rounded-xl p-4 border border-red-500/30 mb-5 shadow-lg">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3 pb-3 border-b border-gray-700/60">
                    <div className="flex items-center gap-2">
                      <span className="bg-red-500/20 text-red-400 border border-red-500/40 text-xs px-2.5 py-0.5 rounded font-bold uppercase tracking-wider">
                        Way 1
                      </span>
                      <h4 className="text-sm font-bold text-white">Direct Frontend Discount (%)</h4>
                    </div>
                    <span className="text-xs text-red-300/80">Affects website catalog & course page directly</span>
                  </div>

                  {/* Quick Presets for Frontend Discount */}
                  <div className="mb-3">
                    <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                      Quick Discount Presets
                    </label>
                    <div className="grid grid-cols-5 gap-2">
                      {[
                        { pct: 10, label: '10% OFF' },
                        { pct: 25, label: '25% OFF' },
                        { pct: 33, label: '33% OFF' },
                        { pct: 50, label: '50% OFF' },
                        { pct: 75, label: '75% OFF' },
                      ].map(({ pct, label }) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setDiscount(String(pct))}
                          className={`py-2 px-1 text-xs font-bold rounded-lg border transition-all text-center ${
                            parseInt(discount) === pct
                              ? 'bg-red-500/30 border-red-500 text-red-300 ring-2 ring-red-500/50'
                              : 'bg-black/60 border-gray-700 text-gray-300 hover:border-gray-500 hover:bg-gray-800'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Discount % Input & Direct Preview */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-medium text-gray-300">Website Discount (%)</label>
                        <span className="text-xs text-gray-500">0 - 100%</span>
                      </div>
                      <div className="relative">
                        <input
                          type="number"
                          value={discount}
                          onChange={(e) => {
                            const val = Math.min(100, Math.max(0, parseInt(e.target.value) || 0));
                            setDiscount(String(val));
                          }}
                          className="w-full px-4 py-2.5 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-red-500 focus:outline-none"
                          placeholder="0"
                          min="0"
                          max="100"
                        />
                        <span className="absolute right-4 top-2.5 text-gray-500 text-sm font-bold">%</span>
                      </div>
                    </div>

                    {/* Live Website Price Preview */}
                    {parseInt(priceINR) > 0 && (
                      <div className="bg-black/50 border border-gray-700/80 rounded-lg p-3 text-center">
                        <p className="text-xs text-gray-400 mb-1">Public Website Price (All Visitors):</p>
                        <div className="flex items-center gap-2 justify-center flex-wrap">
                          {parseInt(discount) > 0 ? (
                            <>
                              <span className="text-gray-400 line-through text-sm">
                                ₹{parseInt(priceINR).toLocaleString()}
                              </span>
                              <span className="text-gray-500 text-xs">→</span>
                              <span className="text-2xl font-black text-red-400">
                                ₹{Math.round(parseInt(priceINR) * (1 - (parseInt(discount) || 0) / 100)).toLocaleString()}
                              </span>
                              <span className="bg-red-500/20 text-red-400 px-2 py-0.5 rounded text-xs font-bold">
                                {discount}% OFF
                              </span>
                            </>
                          ) : (
                            <span className="text-xl font-black text-green-400">
                              ₹{parseInt(priceINR).toLocaleString()}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* ───────────────────────────────────────────────────────────── */}
                {/* WAY 2: SECRET / CIRCULATED PROMO CODE */}
                {/* ───────────────────────────────────────────────────────────── */}
                <div className="bg-gradient-to-br from-gray-900 to-blue-950/40 rounded-xl p-4 border border-blue-500/40 mb-5 shadow-lg">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3 pb-3 border-b border-gray-700/60">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="bg-blue-500/20 text-blue-400 border border-blue-500/40 text-xs px-2.5 py-0.5 rounded font-bold uppercase tracking-wider">
                        Way 2
                      </span>
                      <h4 className="text-sm font-bold text-white">Secret Circulated Promo Code</h4>
                      {promoSubmitted && promoCode.trim() && parseInt(promoDiscount) > 0 && (
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold shadow-sm border ${
                          promoExpiry && Date.now() > new Date(promoExpiry).getTime()
                            ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                            : 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                        }`}>
                          <Check className="w-3.5 h-3.5" />
                          <span>
                            Added: <span className="font-mono text-white underline">{promoCode.trim()}</span> ({promoDiscount}% OFF
                            {promoExpiry
                              ? Date.now() > new Date(promoExpiry).getTime()
                                ? ' • EXPIRED'
                                : ` • Exp: ${new Date(promoExpiry).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} 11:59 PM`
                              : ''}
                            )
                          </span>
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-blue-300 hidden md:inline">Circulate to people • Applied at payment option</span>
                      <button
                        type="button"
                        onClick={() => {
                          if (!promoCode.trim()) {
                            alert('Please enter a promo code first.');
                            return;
                          }
                          setPromoSubmitted(true);
                        }}
                        className="px-3 py-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold rounded-lg transition-all shadow-md active:scale-95 flex items-center gap-1.5 border border-blue-400/40"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{promoSubmitted && promoCode.trim() ? '✓ Added' : 'Submit'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-3">
                    {/* Promo Code Input */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-medium text-gray-300">Promo Code to Circulate</label>
                        <button
                          type="button"
                          onClick={() => {
                            setPromoCode('SWAR010');
                            setPromoSubmitted(true);
                          }}
                          className="text-xs text-blue-400 hover:text-blue-300 underline underline-offset-2"
                        >
                          Use SWAR010
                        </button>
                      </div>
                      <input
                        type="text"
                        value={promoCode}
                        onChange={(e) => {
                          setPromoCode(e.target.value.toUpperCase().replace(/\s+/g, ''));
                          setPromoSubmitted(false);
                        }}
                        className="w-full px-4 py-2.5 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none uppercase font-mono tracking-wider text-sm"
                        placeholder="e.g. SWAR010"
                      />
                    </div>

                    {/* Promo Discount (%) */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-medium text-gray-300">Promo Discount (%)</label>
                        <span className="text-xs text-gray-500">Auto less at payment</span>
                      </div>
                      <div className="relative">
                        <input
                          type="number"
                          value={promoDiscount}
                          onChange={(e) => {
                            const val = Math.min(100, Math.max(0, parseInt(e.target.value) || 0));
                            setPromoDiscount(String(val));
                            setPromoSubmitted(false);
                          }}
                          className="w-full px-4 py-2.5 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
                          placeholder="20"
                          min="0"
                          max="100"
                        />
                        <span className="absolute right-4 top-2.5 text-gray-500 text-sm font-bold">%</span>
                      </div>
                    </div>
                  </div>

                  {/* Quick Presets for Promo Code Discount */}
                  <div className="mb-3">
                    <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                      Quick Promo % Presets
                    </label>
                    <div className="grid grid-cols-5 gap-2">
                      {[10, 15, 20, 25, 50].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => {
                            setPromoDiscount(String(pct));
                            if (promoCode.trim()) setPromoSubmitted(true);
                          }}
                          className={`py-1.5 px-1 text-xs font-bold rounded-lg border transition-all text-center ${
                            parseInt(promoDiscount) === pct
                              ? 'bg-blue-500/30 border-blue-500 text-blue-300 ring-2 ring-blue-500/50'
                              : 'bg-black/60 border-gray-700 text-gray-300 hover:border-gray-500 hover:bg-gray-800'
                          }`}
                        >
                          {pct}% OFF
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Promo Expiration Date Picker (Auto-expires at 11:59 PM) */}
                  <div className="mb-3 p-3 bg-black/40 border border-blue-900/50 rounded-lg">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2">
                      <div>
                        <label className="text-xs font-semibold text-gray-200 flex items-center gap-1.5">
                          <span>⏰</span> Promo Expiration Date (Auto-expires at 11:59 PM)
                        </label>
                        <span className="text-[11px] text-gray-400">
                          Auto-expires on selected date at 11:59 PM sharp
                        </span>
                      </div>
                      {promoExpiry && (
                        <button
                          type="button"
                          onClick={() => {
                            setPromoExpiry('');
                            setPromoSubmitted(false);
                          }}
                          className="text-[11px] text-rose-400 hover:text-rose-300 underline self-start sm:self-auto"
                        >
                          Clear / Remove Expiry
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                      <input
                        type="date"
                        value={getLocalYYYYMMDD(promoExpiry)}
                        onChange={(e) => {
                          if (!e.target.value) {
                            setPromoExpiry('');
                            return;
                          }
                          const [y, m, d] = e.target.value.split('-').map(Number);
                          const exp = new Date(y, m - 1, d, 23, 59, 59, 999);
                          setPromoExpiry(exp.toISOString());
                        }}
                        className="w-full px-3 py-2 bg-black border border-gray-700 rounded-lg text-white text-xs focus:border-blue-500 focus:outline-none"
                      />

                      {/* Quick Expiry Date Presets */}
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { label: 'Tonight', days: 0 },
                          { label: 'Tomorrow', days: 1 },
                          { label: '+3 Days', days: 3 },
                          { label: '+7 Days', days: 7 },
                          { label: '+30 Days', days: 30 },
                        ].map((preset) => {
                          const isSelected = (() => {
                            if (!promoExpiry) return false;
                            const target = new Date();
                            target.setDate(target.getDate() + preset.days);
                            return getLocalYYYYMMDD(promoExpiry) === getLocalYYYYMMDD(target.toISOString());
                          })();
                          return (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => {
                                const exp = new Date();
                                exp.setDate(exp.getDate() + preset.days);
                                exp.setHours(23, 59, 59, 999);
                                setPromoExpiry(exp.toISOString());
                              }}
                              className={`px-2 py-1 text-[11px] font-medium rounded border transition-all ${
                                isSelected
                                  ? 'bg-blue-600 text-white border-blue-400'
                                  : 'bg-gray-800/80 text-gray-300 border-gray-700 hover:bg-gray-700 hover:text-white'
                              }`}
                            >
                              {preset.label}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => setPromoExpiry('')}
                          className={`px-2 py-1 text-[11px] font-medium rounded border transition-all ${
                            !promoExpiry
                              ? 'bg-gray-700 text-white border-gray-500'
                              : 'bg-black text-gray-400 border-gray-800 hover:text-gray-300'
                          }`}
                        >
                          No Expiry
                        </button>
                      </div>
                    </div>

                    {/* Expiry status banner */}
                    {promoExpiry ? (
                      (() => {
                        const isExpired = Date.now() > new Date(promoExpiry).getTime();
                        const expDate = new Date(promoExpiry);
                        const formatted = expDate.toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        });
                        return (
                          <div
                            className={`mt-2.5 px-3 py-1.5 rounded-md text-xs flex items-center justify-between border ${
                              isExpired
                                ? 'bg-rose-950/50 border-rose-600/50 text-rose-300'
                                : 'bg-blue-950/50 border-blue-600/50 text-blue-200'
                            }`}
                          >
                            <span className="flex items-center gap-1.5">
                              <span>{isExpired ? '⚠️' : '⏰'}</span>
                              <span>
                                <strong>{isExpired ? 'EXPIRED' : 'ACTIVE'}:</strong> Auto-expires at{' '}
                                <strong className="text-white">11:59 PM</strong> on{' '}
                                <strong className="text-white">{formatted}</strong>
                              </span>
                            </span>
                            {isExpired && (
                              <span className="text-[10px] font-bold uppercase tracking-wider bg-rose-500/30 text-rose-300 px-2 py-0.5 rounded border border-rose-500/40">
                                Expired • Inactive
                              </span>
                            )}
                          </div>
                        );
                      })()
                    ) : (
                      <div className="mt-2 text-[11px] text-gray-400 flex items-center gap-1">
                        <span>♾️</span>
                        <span>No expiry date set — promo code will remain valid indefinitely until removed.</span>
                      </div>
                    )}
                  </div>

                  {/* Submit / Add Promo Code Action Bar */}
                  <div className="flex items-center justify-between gap-3 mb-3 p-2.5 bg-blue-950/30 border border-blue-500/30 rounded-lg">
                    <div className="text-xs text-gray-300">
                      {promoSubmitted && promoCode.trim() ? (
                        <span className="text-emerald-400 font-semibold flex items-center gap-1.5">
                          <Check className="w-4 h-4 text-emerald-400" />
                          Promo code added &amp; active in header!
                        </span>
                      ) : (
                        <span>Ready to add? Click Submit to activate and show in header.</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!promoCode.trim()) {
                          alert('Please enter a promo code first.');
                          return;
                        }
                        setPromoSubmitted(true);
                      }}
                      className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold rounded-lg transition-all shadow-md active:scale-95 flex items-center gap-1.5 border border-blue-400/40"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{promoSubmitted && promoCode.trim() ? '✓ Promo Code Added' : 'Submit & Add Promo Code'}</span>
                    </button>
                  </div>

                  {/* Promo Live Preview */}
                  {parseInt(priceINR) > 0 && (
                    <div className="bg-black/50 border border-blue-800/60 rounded-lg p-3 text-center">
                      {promoCode.trim() && parseInt(promoDiscount) > 0 ? (
                        <>
                          <p className="text-xs text-blue-300 mb-1">
                            When student enters <span className="font-mono font-bold text-white px-1.5 py-0.5 bg-blue-900/60 rounded border border-blue-700">{promoCode}</span> in payment option:
                          </p>
                          <div className="flex items-center gap-2 justify-center flex-wrap">
                            <span className="text-gray-400 line-through text-sm">
                              ₹{Math.round(parseInt(priceINR) * (1 - (parseInt(discount) || 0) / 100)).toLocaleString()}
                            </span>
                            <span className="text-blue-400 text-xs">→</span>
                            <span className="text-2xl font-black text-emerald-400">
                              ₹{Math.max(
                                0,
                                Math.round(
                                  Math.round(parseInt(priceINR) * (1 - (parseInt(discount) || 0) / 100)) *
                                    (1 - (parseInt(promoDiscount) || 0) / 100)
                                )
                              ).toLocaleString()}
                            </span>
                            <span className="bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded text-xs font-bold">
                              {promoDiscount}% Promo OFF (Saves extra ₹{(
                                Math.round(parseInt(priceINR) * (1 - (parseInt(discount) || 0) / 100)) -
                                Math.max(
                                0,
                                Math.round(
                                  Math.round(parseInt(priceINR) * (1 - (parseInt(discount) || 0) / 100)) *
                                    (1 - (parseInt(promoDiscount) || 0) / 100)
                                )
                              )
                            ).toLocaleString()})
                            </span>
                            {promoExpiry && (
                              <span className={`px-2 py-0.5 rounded text-xs font-bold border ${
                                Date.now() > new Date(promoExpiry).getTime()
                                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                  : 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                              }`}>
                                {Date.now() > new Date(promoExpiry).getTime()
                                  ? '⚠️ Expired'
                                  : `Valid until ${new Date(promoExpiry).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} 11:59 PM`}
                              </span>
                            )}
                          </div>
                        </>
                      ) : (
                        <p className="text-xs text-gray-400">
                          {promoCode.trim()
                            ? 'Set a Promo Discount % above to activate promo savings at checkout.'
                            : 'Enter a promo code and % above to provide secret discounts at payment option.'}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Buttons */}
          <div className="flex gap-3 pt-6 border-t border-gray-700">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 border border-gray-600 text-gray-300 rounded-lg hover:bg-gray-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-3 bg-green-500 hover:bg-green-600 text-black font-semibold rounded-lg transition-colors disabled:opacity-50"
            >
              {saving ? 'Creating...' : 'Create Workshop'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function LanguageFolderModal({ token, folder, onClose, onSaved }: { token: string; folder?: any; onClose: () => void; onSaved: () => void }) {
  const [code, setCode] = useState(folder?.code || '');
  const [name, setName] = useState(folder?.name || '');
  const [flag, setFlag] = useState(folder?.flag || '');
  const [thumbnail, setThumbnail] = useState(folder?.thumbnail || '');
  const [isActive, setIsActive] = useState(folder?.isActive ?? true);
  const [order, setOrder] = useState(folder?.order || 0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const languageOptions = [
    { code: 'en', name: 'English', flag: '🇬🇧' },
    { code: 'hi', name: 'Hindi', flag: '🇮🇳' },
    { code: 'mr', name: 'Marathi', flag: '🇮🇳' },
    { code: 'ne', name: 'Nepali', flag: '🇳🇵' },
    { code: 'zh', name: 'Mandarin', flag: '🇨🇳' },
    { code: 'es', name: 'Spanish', flag: '🇪🇸' },
    { code: 'fr', name: 'French', flag: '🇫🇷' },
    { code: 'ar', name: 'Arabic', flag: '🇸🇦' },
    { code: 'de', name: 'German', flag: '🇩🇪' },
    { code: 'pt', name: 'Portuguese', flag: '🇧🇷' },
    { code: 'ja', name: 'Japanese', flag: '🇯🇵' },
    { code: 'ko', name: 'Korean', flag: '🇰🇷' },
    { code: 'ru', name: 'Russian', flag: '🇷🇺' },
    { code: 'it', name: 'Italian', flag: '🇮🇹' },
    { code: 'tr', name: 'Turkish', flag: '🇹🇷' },
    { code: 'nl', name: 'Dutch', flag: '🇳🇱' },
    { code: 'sv', name: 'Swedish', flag: '🇸🇪' },
    { code: 'th', name: 'Thai', flag: '🇹🇭' },
    { code: 'id', name: 'Indonesian', flag: '🇮🇩' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || !name || !flag) {
      setError('Language, name, and flag are required');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const method = folder ? 'PUT' : 'POST';
      const url = folder ? `/api/admin/language-folders?id=${folder._id}` : '/api/admin/language-folders';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          code,
          name,
          flag,
          thumbnail,
          isActive,
          order: parseInt(order as any) || 0,
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        onSaved();
        onClose();
      } else {
        setError(data.error || 'Failed to save');
      }
    } catch (err) {
      setError('Network error: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-gray-900 rounded-2xl border border-gray-800 w-full max-w-md my-8">
        <div className="flex items-center justify-between p-6 border-b border-gray-800 sticky top-0 bg-gray-900">
          <h2 className="text-xl font-bold text-white">{folder ? 'Edit Language Folder' : 'Create Language Folder'}</h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-800 rounded-lg text-gray-400">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-green-400 mb-2">Language *</label>
            <select
              value={code}
              onChange={(e) => {
                const selected = languageOptions.find(l => l.code === e.target.value);
                setCode(e.target.value);
                if (selected) {
                  setName(selected.name);
                  setFlag(selected.flag);
                }
              }}
              className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white focus:border-green-500 focus:outline-none"
              required
              disabled={!!folder}
            >
              <option value="">Select Language</option>
              {languageOptions.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.flag} {lang.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-green-400 mb-2">Folder Name (Headline) *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-green-500 focus:outline-none"
              placeholder="e.g., Hindi Workshops, Courses en Español"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-green-400 mb-2">Thumbnail URL</label>
            <input
              type="url"
              value={thumbnail}
              onChange={(e) => setThumbnail(e.target.value)}
              className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-green-500 focus:outline-none"
              placeholder="https://example.com/image.jpg"
            />
            {thumbnail && (
              <div className="mt-2 relative rounded-lg overflow-hidden bg-gray-950 border border-gray-800 max-h-36 flex items-center justify-center p-1">
                <img src={thumbnail} alt="Preview" className="max-h-32 w-auto object-contain rounded" onError={(e) => (e.currentTarget.style.display = 'none')} />
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-green-400 mb-2">Display Order</label>
            <input
              type="number"
              value={order}
              onChange={(e) => setOrder(parseInt(e.target.value) || 0)}
              className="w-full px-4 py-3 bg-black border border-gray-700 rounded-lg text-white focus:border-green-500 focus:outline-none"
              min="0"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isActive"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-5 h-5 rounded border-gray-600 bg-black text-green-500 focus:ring-green-500"
            />
            <label htmlFor="isActive" className="text-white cursor-pointer text-sm font-medium">
              Active (visible on frontend)
            </label>
          </div>

          <div className="flex gap-3 pt-6 border-t border-gray-700">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 border border-gray-600 text-gray-300 rounded-lg hover:bg-gray-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-3 bg-purple-500 hover:bg-purple-600 text-white font-semibold rounded-lg transition-colors disabled:opacity-50"
            >
              {saving ? 'Saving...' : (folder ? 'Update' : 'Create')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
