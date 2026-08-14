'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Home,
  BookOpen,
  Calendar,
  Bell,
  Timer,
  Activity,
  Star,
  Clock,
  Settings,
  User as UserIcon,
  LogOut,
  Plus,
  ChevronDown,
  ChevronRight,
  Folder,
  FileText,
  Trash2,
} from 'lucide-react';
import { useThemeContext } from '@/lib/theme/ThemeContext';
import { Subject, Chapter, Topic } from '@/types/index';
import { createClient } from '@/lib/supabase/client';
import { CreateChapterModal } from '@/components/modals/CreateChapterModal';
import { CreateTopicModal } from '@/components/modals/CreateTopicModal';

interface SidebarProps {
  subjects?: Subject[];
  activeSubjectId?: string | null;
  onSelectSubject?: (id: string) => void;
  onOpenCreateSubjectModal?: () => void;
  userEmail?: string;
  userDisplayName?: string;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
}

export function Sidebar({
  subjects: propSubjects,
  activeSubjectId,
  onSelectSubject,
  onOpenCreateSubjectModal,
  userEmail = 'student@example.com',
  userDisplayName = 'Student',
  isOpenMobile = false,
  onCloseMobile,
}: SidebarProps) {
  const [studyOpen, setStudyOpen] = useState(true);
  const [plannerOpen, setPlannerOpen] = useState(true);
  const [timerOpen, setTimerOpen] = useState(true);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const [subjects, setSubjects] = useState<Subject[]>(propSubjects || []);
  const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({});
  const [expandedChapters, setExpandedChapters] = useState<Record<string, boolean>>({});

  const [subjectChapters, setSubjectChapters] = useState<Record<string, Chapter[]>>({});
  const [chapterTopics, setChapterTopics] = useState<Record<string, Topic[]>>({});

  const [activeChapterModalSubject, setActiveChapterModalSubject] = useState<{ id: string; name: string } | null>(null);
  const [activeTopicModalChapter, setActiveTopicModalChapter] = useState<{ subjectId: string; id: string; name: string } | null>(null);

  const [deleteConfirm, setDeleteConfirm] = useState<{
    type: 'subject' | 'chapter' | 'topic';
    id: string;
    name: string;
    subjectId?: string;
    chapterId?: string;
  } | null>(null);

  const pathname = usePathname();
  const router = useRouter();
  const { settings } = useThemeContext();
  const supabase = createClient();

  const handleConfirmDelete = async () => {
    if (!deleteConfirm) return;

    const { type, id, subjectId, chapterId } = deleteConfirm;

    try {
      if (type === 'subject') {
        await fetch(`/api/subjects?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
        setSubjects((prev) => prev.filter((s) => s.id !== id));
        if (pathname.includes('/topic/')) {
          router.push('/dashboard');
        }
      } else if (type === 'chapter' && subjectId) {
        await fetch(`/api/chapters?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
        setSubjectChapters((prev) => ({
          ...prev,
          [subjectId]: (prev[subjectId] || []).filter((c) => c.id !== id),
        }));
        if (pathname.includes('/topic/')) {
          router.push('/dashboard');
        }
      } else if (type === 'topic' && chapterId) {
        await fetch(`/api/topics?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
        setChapterTopics((prev) => ({
          ...prev,
          [chapterId]: (prev[chapterId] || []).filter((t) => t.id !== id),
        }));
        if (pathname === `/topic/${id}`) {
          router.push('/dashboard');
        }
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('study-data-changed'));
      }
    } catch (err) {
      console.error('Failed deleting item:', err);
    } finally {
      setDeleteConfirm(null);
    }
  };


  const reloadSidebarData = async () => {
    try {
      const res = await fetch('/api/subjects');
      if (res.ok) {
        const d = await res.json();
        if (d.subjects) setSubjects(d.subjects);
      }
    } catch (err) {
      console.error('Sidebar error fetching subjects:', err);
    }
  };

  useEffect(() => {
    if (propSubjects && propSubjects.length > 0) {
      setSubjects(propSubjects);
    } else {
      reloadSidebarData();
    }
  }, [propSubjects]);

  useEffect(() => {
    const handleDataChanged = () => {
      reloadSidebarData();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('study-data-changed', handleDataChanged);
      return () => {
        window.removeEventListener('study-data-changed', handleDataChanged);
      };
    }
  }, []);

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    } finally {
      router.push('/login');
      router.refresh();
    }
  };

  const toggleSubject = async (subId: string) => {
    const nextState = !expandedSubjects[subId];
    setExpandedSubjects((prev) => ({ ...prev, [subId]: nextState }));

    if (nextState && !subjectChapters[subId]) {
      try {
        const meRes = await fetch('/api/auth/me');
        const meData = meRes.ok ? await meRes.json() : null;
        if (!meData?.authenticated) return;

        const { data } = await supabase
          .from('chapters')
          .select('*')
          .eq('subject_id', subId)
          .eq('user_id', meData.user.id)
          .order('position');

        if (data) {
          setSubjectChapters((prev) => ({ ...prev, [subId]: data as Chapter[] }));
        }
      } catch (err) {
        console.error('Failed fetching chapters:', err);
      }
    }
  };

  const toggleChapter = async (chapId: string) => {
    const nextState = !expandedChapters[chapId];
    setExpandedChapters((prev) => ({ ...prev, [chapId]: nextState }));

    if (nextState && !chapterTopics[chapId]) {
      try {
        const meRes = await fetch('/api/auth/me');
        const meData = meRes.ok ? await meRes.json() : null;
        if (!meData?.authenticated) return;

        const { data } = await supabase
          .from('topics')
          .select('*')
          .eq('chapter_id', chapId)
          .eq('user_id', meData.user.id)
          .order('position');

        if (data) {
          setChapterTopics((prev) => ({ ...prev, [chapId]: data as Topic[] }));
        }
      } catch (err) {
        console.error('Failed fetching topics:', err);
      }
    }
  };

  // Glassmorphism vs Solid vs Transparent background class logic
  let bgClass = 'bg-slate-50/90 dark:bg-slate-900/90 backdrop-blur-md';
  if (settings.sidebar_style === 'solid') {
    bgClass = 'bg-slate-50 dark:bg-slate-900';
  } else if (settings.sidebar_style === 'transparent') {
    bgClass = 'bg-transparent';
  } else if (settings.sidebar_style === 'glass') {
    bgClass = 'bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl';
  }

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-30 md:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed md:static inset-y-0 left-0 z-40 w-64 md:w-70 flex flex-col border-r border-slate-200/80 dark:border-slate-800 select-none shrink-0 transition-transform duration-200 ${bgClass} ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="p-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center text-white font-extrabold text-base shadow-sm"
              style={{ backgroundColor: 'var(--accent-color, #4F46E5)' }}
            >
              🧠
            </div>
            <div>
              <h1 className="font-bold text-slate-900 dark:text-slate-100 text-sm leading-tight">
                Study Organizer
              </h1>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium tracking-wide uppercase">
                Personal Workspace
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Sections */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {/* Main Navigation */}
          <div className="space-y-0.5">
            <Link
              href="/dashboard"
              onClick={onCloseMobile}
              style={{
                backgroundColor: pathname === '/dashboard' ? 'var(--accent-color, #4F46E5)' : undefined,
                borderRadius: 'var(--user-border-radius, 0.75rem)',
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold transition-colors ${
                pathname === '/dashboard'
                  ? 'text-white shadow-sm'
                  : 'text-slate-800 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800'
              }`}
            >
              <Home className="w-4 h-4 text-slate-400" />
              <span>Home</span>
            </Link>
          </div>

          {/* 📚 Study Section (Subject -> Chapter -> Topic Hierarchy) */}
          <div className="space-y-1">
            <div
              onClick={() => setStudyOpen(!studyOpen)}
              className="flex items-center justify-between px-2 py-1 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider cursor-pointer hover:text-slate-700 dark:hover:text-slate-200"
            >
              <span className="flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" style={{ color: 'var(--accent-color, #4F46E5)' }} /> Study
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenCreateSubjectModal?.();
                  }}
                  title="New Subject"
                  className="p-0.5 hover:bg-slate-200 dark:hover:bg-slate-800 rounded text-slate-500"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                {studyOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              </div>
            </div>

            {studyOpen && (
              <div className="pl-1 space-y-1">
                {subjects.length === 0 ? (
                  <div className="px-3 py-2 text-xs text-slate-400 italic">
                    No subjects created yet.
                  </div>
                ) : (
                  subjects.map((sub) => {
                    const isSubExpanded = Boolean(expandedSubjects[sub.id]);
                    const chapters = subjectChapters[sub.id] || [];

                    return (
                      <div key={sub.id} className="space-y-0.5">
                        <div
                          style={{
                            borderRadius: 'var(--user-border-radius, 0.75rem)',
                          }}
                          className={`flex items-center justify-between px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                            activeSubjectId === sub.id
                              ? 'bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div
                            onClick={() => toggleSubject(sub.id)}
                            className="flex items-center gap-2 truncate flex-1"
                          >
                            {isSubExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            )}
                            <span>{sub.icon || '📚'}</span>
                            <span className="truncate">{sub.name}</span>
                          </div>

                          <div className="flex items-center gap-0.5">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveChapterModalSubject({ id: sub.id, name: sub.name });
                              }}
                              title="Add Chapter"
                              className="p-1 hover:bg-slate-300/60 dark:hover:bg-slate-700 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteConfirm({
                                  type: 'subject',
                                  id: sub.id,
                                  name: sub.name,
                                });
                              }}
                              title="Delete Subject"
                              className="p-1 hover:bg-rose-100 dark:hover:bg-rose-950/70 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        {/* Chapters under Subject */}
                        {isSubExpanded && (
                          <div className="pl-4 space-y-0.5 border-l-2 border-slate-200/60 dark:border-slate-800 ml-3">
                            {chapters.length === 0 ? (
                              <div className="px-2 py-1 text-[11px] text-slate-400 italic">
                                No chapters. Click + to add.
                              </div>
                            ) : (
                              chapters.map((chap) => {
                                const isChapExpanded = Boolean(expandedChapters[chap.id]);
                                const topics = chapterTopics[chap.id] || [];

                                return (
                                  <div key={chap.id} className="space-y-0.5">
                                    <div
                                      style={{
                                        borderRadius: 'var(--user-border-radius, 0.75rem)',
                                      }}
                                      className="flex items-center justify-between px-2 py-1 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800/80 cursor-pointer"
                                    >
                                      <div
                                        onClick={() => toggleChapter(chap.id)}
                                        className="flex items-center gap-1.5 truncate flex-1"
                                      >
                                        {isChapExpanded ? (
                                          <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
                                        ) : (
                                          <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
                                        )}
                                        <Folder className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                                        <span className="truncate">{chap.name}</span>
                                      </div>

                                      <div className="flex items-center gap-0.5">
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setActiveTopicModalChapter({
                                              subjectId: sub.id,
                                              id: chap.id,
                                              name: chap.name,
                                            });
                                          }}
                                          title="Add Topic"
                                          className="p-1 hover:bg-slate-300/60 dark:hover:bg-slate-700 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                                        >
                                          <Plus className="w-3 h-3" />
                                        </button>
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setDeleteConfirm({
                                              type: 'chapter',
                                              id: chap.id,
                                              name: chap.name,
                                              subjectId: sub.id,
                                            });
                                          }}
                                          title="Delete Chapter"
                                          className="p-1 hover:bg-rose-100 dark:hover:bg-rose-950/70 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>

                                    {/* Topics under Chapter */}
                                    {isChapExpanded && (
                                      <div className="pl-4 space-y-0.5 border-l-2 border-slate-200/60 dark:border-slate-800 ml-2">
                                        {topics.length === 0 ? (
                                          <div className="px-2 py-1 text-[10px] text-slate-400 italic">
                                            No topics yet.
                                          </div>
                                        ) : (
                                          topics.map((top) => {
                                            const isTopicActive = pathname === `/topic/${top.id}`;

                                            return (
                                              <div
                                                key={top.id}
                                                className={`flex items-center justify-between px-2 py-1 text-xs truncate transition-colors group ${
                                                  isTopicActive
                                                    ? 'bg-indigo-600 text-white font-bold shadow-xs'
                                                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                                                }`}
                                                style={{
                                                  borderRadius: 'var(--user-border-radius, 0.75rem)',
                                                }}
                                              >
                                                <Link
                                                  href={`/topic/${top.id}`}
                                                  onClick={onCloseMobile}
                                                  className="flex items-center gap-1.5 truncate flex-1"
                                                >
                                                  <FileText className="w-3 h-3 shrink-0" />
                                                  <span className="truncate">{top.name}</span>
                                                </Link>
                                                <button
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    setDeleteConfirm({
                                                      type: 'topic',
                                                      id: top.id,
                                                      name: top.name,
                                                      chapterId: chap.id,
                                                    });
                                                  }}
                                                  title="Delete Topic"
                                                  className={`p-0.5 rounded opacity-70 group-hover:opacity-100 ${
                                                    isTopicActive
                                                      ? 'hover:bg-indigo-700 text-white'
                                                      : 'hover:bg-rose-100 dark:hover:bg-rose-950/70 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400'
                                                  }`}
                                                >
                                                  <Trash2 className="w-3 h-3" />
                                                </button>
                                              </div>
                                            );
                                          })
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

          </div>

          {/* 📅 Planner Section */}
          <div className="space-y-1">
            <div
              onClick={() => setPlannerOpen(!plannerOpen)}
              className="flex items-center justify-between px-2 py-1 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider cursor-pointer hover:text-slate-700 dark:hover:text-slate-200"
            >
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-amber-500" /> Planner
              </span>
              {plannerOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </div>

            {plannerOpen && (
              <div className="pl-2 space-y-0.5">
                <Link
                  href="/calendar"
                  onClick={onCloseMobile}
                  style={{
                    backgroundColor: pathname === '/calendar' ? 'var(--accent-color, #4F46E5)' : undefined,
                    borderRadius: 'var(--user-border-radius, 0.75rem)',
                  }}
                  className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium transition-colors ${
                    pathname === '/calendar'
                      ? 'text-white font-bold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Calendar</span>
                </Link>
                <Link
                  href="/reminders"
                  onClick={onCloseMobile}
                  style={{
                    backgroundColor: pathname === '/reminders' ? 'var(--accent-color, #4F46E5)' : undefined,
                    borderRadius: 'var(--user-border-radius, 0.75rem)',
                  }}
                  className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium transition-colors ${
                    pathname === '/reminders'
                      ? 'text-white font-bold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Reminders</span>
                </Link>
              </div>
            )}
          </div>

          {/* ⏱ Study Section */}
          <div className="space-y-1">
            <div
              onClick={() => setTimerOpen(!timerOpen)}
              className="flex items-center justify-between px-2 py-1 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider cursor-pointer hover:text-slate-700 dark:hover:text-slate-200"
            >
              <span className="flex items-center gap-1.5">
                <Timer className="w-3.5 h-3.5 text-emerald-500" /> Study System
              </span>
              {timerOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </div>

            {timerOpen && (
              <div className="pl-2 space-y-0.5">
                <Link
                  href="/timer"
                  onClick={onCloseMobile}
                  style={{
                    backgroundColor: pathname === '/timer' ? 'var(--accent-color, #4F46E5)' : undefined,
                    borderRadius: 'var(--user-border-radius, 0.75rem)',
                  }}
                  className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium transition-colors ${
                    pathname === '/timer'
                      ? 'text-white font-bold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Timer className="w-3.5 h-3.5" />
                  <span>Study Timer</span>
                </Link>
                <Link
                  href="/tracker"
                  onClick={onCloseMobile}
                  style={{
                    backgroundColor: pathname === '/tracker' ? 'var(--accent-color, #4F46E5)' : undefined,
                    borderRadius: 'var(--user-border-radius, 0.75rem)',
                  }}
                  className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium transition-colors ${
                    pathname === '/tracker'
                      ? 'text-white font-bold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>Study Tracker</span>
                </Link>
              </div>
            )}
          </div>

          {/* ⭐ Favorites & 🕘 Recent */}
          <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-0.5">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-400 dark:text-slate-500 cursor-not-allowed">
              <Star className="w-3.5 h-3.5 text-amber-400" />
              <span>Favorites</span>
            </div>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-400 dark:text-slate-500 cursor-not-allowed">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>Recent</span>
            </div>
          </div>
        </div>

        {/* Footer Settings & Profile Dropdown */}
        <div className="p-3 border-t border-slate-200/80 dark:border-slate-800 space-y-1">
          <Link
            href="/settings"
            onClick={onCloseMobile}
            style={{
              backgroundColor: pathname === '/settings' ? 'var(--accent-color, #4F46E5)' : undefined,
              borderRadius: 'var(--user-border-radius, 0.75rem)',
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold transition-colors ${
              pathname === '/settings'
                ? 'text-white'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Settings</span>
          </Link>

          {/* Profile Card / Sign Out */}
          <div className="relative pt-1">
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors text-left"
            >
              <div className="flex items-center gap-2.5 truncate">
                <div
                  className="w-7 h-7 rounded-lg text-white flex items-center justify-center font-bold text-xs shadow-sm"
                  style={{ backgroundColor: 'var(--accent-color, #4F46E5)' }}
                >
                  {userDisplayName.charAt(0).toUpperCase()}
                </div>
                <div className="truncate">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                    {userDisplayName}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">{userEmail}</div>
                </div>
              </div>
            </button>

            {showProfileMenu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowProfileMenu(false)} />
                <div className="absolute bottom-12 left-0 w-full bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-2 z-20 space-y-1 text-xs">
                  <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-700">
                    <div className="font-bold text-slate-900 dark:text-slate-100">{userDisplayName}</div>
                    <div className="text-[11px] text-slate-400 truncate">{userEmail}</div>
                  </div>
                  <Link
                    href="/settings"
                    onClick={() => {
                      setShowProfileMenu(false);
                      onCloseMobile?.();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 font-medium"
                  >
                    <UserIcon className="w-3.5 h-3.5 text-slate-400" /> Settings & Theme
                  </Link>
                  <button
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 font-medium text-left"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sign Out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </aside>

      {/* Chapter Creation Modal */}
      {activeChapterModalSubject && (
        <CreateChapterModal
          isOpen={Boolean(activeChapterModalSubject)}
          onClose={() => setActiveChapterModalSubject(null)}
          subjectId={activeChapterModalSubject.id}
          subjectName={activeChapterModalSubject.name}
          onCreated={(newChap) => {
            setSubjectChapters((prev) => ({
              ...prev,
              [activeChapterModalSubject.id]: [...(prev[activeChapterModalSubject.id] || []), newChap],
            }));
            setExpandedSubjects((prev) => ({ ...prev, [activeChapterModalSubject.id]: true }));
          }}
        />
      )}

      {/* Topic Creation Modal */}
      {activeTopicModalChapter && (
        <CreateTopicModal
          isOpen={Boolean(activeTopicModalChapter)}
          onClose={() => setActiveTopicModalChapter(null)}
          subjectId={activeTopicModalChapter.subjectId}
          chapterId={activeTopicModalChapter.id}
          chapterName={activeTopicModalChapter.name}
          onCreated={(newTop) => {
            setChapterTopics((prev) => ({
              ...prev,
              [activeTopicModalChapter.id]: [...(prev[activeTopicModalChapter.id] || []), newTop],
            }));
            setExpandedChapters((prev) => ({ ...prev, [activeTopicModalChapter.id]: true }));
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 capitalize">
              Delete {deleteConfirm.type}?
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Delete &quot;<span className="font-semibold text-slate-900 dark:text-slate-100">{deleteConfirm.name}</span>&quot;? This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow-xs"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

