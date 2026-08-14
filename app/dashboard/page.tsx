'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Sidebar } from '@/components/sidebar/Sidebar';
import { Header } from '@/components/layout/Header';
import { ReminderModal } from '@/components/planner/ReminderModal';
import { CreateChapterModal } from '@/components/modals/CreateChapterModal';
import { CreateTopicModal } from '@/components/modals/CreateTopicModal';
import { Plus, Sparkles, BookMarked, ArrowRight, Flame, Clock, Calendar, Bell, Play, FolderPlus, FileText } from 'lucide-react';
import { Subject, Chapter, Topic, Reminder, StudySession } from '@/types/index';
import { createClient } from '@/lib/supabase/client';

export default function DashboardPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [upcomingReminders, setUpcomingReminders] = useState<Reminder[]>([]);

  const [todayMinutes, setTodayMinutes] = useState(0);
  const [currentStreak, setCurrentStreak] = useState(0);

  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState('');
  const [userDisplayName, setUserDisplayName] = useState('');

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showCreateSubjectModal, setShowCreateSubjectModal] = useState(false);
  const [showCreateReminderModal, setShowCreateReminderModal] = useState(false);

  const [activeChapterModalSubject, setActiveChapterModalSubject] = useState<{ id: string; name: string } | null>(null);
  const [activeTopicModalChapter, setActiveTopicModalChapter] = useState<{ subjectId: string; id: string; name: string } | null>(null);

  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectIcon] = useState('📚');
  const [submitting, setSubmitting] = useState(false);

  const supabase = createClient();

  const loadDashboardData = async () => {
    try {
      const meRes = await fetch('/api/auth/me');
      const meData = await meRes.json();

      if (!meRes.ok || !meData.authenticated || !meData.user) return;

      const activeUser = meData.user;
      setUserId(activeUser.id);
      setUserEmail(activeUser.email);
      setUserDisplayName(activeUser.displayName || activeUser.email.split('@')[0]);

      // Fetch user-isolated subjects, chapters, topics (Supabase + Local fallback)
      let subList: Subject[] = [];
      let chapList: Chapter[] = [];
      let topList: Topic[] = [];

      try {
        const { data: subData } = await supabase.from('subjects').select('*').eq('user_id', activeUser.id).order('position');
        const { data: chapData } = await supabase.from('chapters').select('*').eq('user_id', activeUser.id);
        const { data: topData } = await supabase.from('topics').select('*').eq('user_id', activeUser.id);

        if (subData && subData.length > 0) subList = subData as Subject[];
        if (chapData && chapData.length > 0) chapList = chapData as Chapter[];
        if (topData && topData.length > 0) topList = topData as Topic[];
      } catch {
        // ignore
      }

      if (subList.length === 0) {
        const res = await fetch('/api/subjects');
        if (res.ok) {
          const d = await res.json();
          if (d.subjects) subList = d.subjects;
        }
      }

      if (chapList.length === 0) {
        const res = await fetch('/api/chapters');
        if (res.ok) {
          const d = await res.json();
          if (d.chapters) chapList = d.chapters;
        }
      }

      if (topList.length === 0) {
        const res = await fetch('/api/topics');
        if (res.ok) {
          const d = await res.json();
          if (d.topics) topList = d.topics;
        }
      }

      setSubjects(subList);
      setChapters(chapList);
      setTopics(topList);

      // Reminders fetch
      let remList: Reminder[] = [];
      try {
        const todayStr = new Date().toISOString().split('T')[0];
        const { data: remData } = await supabase
          .from('reminders')
          .select('*')
          .eq('user_id', activeUser.id)
          .eq('completed', false)
          .gte('reminder_date', todayStr)
          .order('reminder_date', { ascending: true })
          .limit(3);

        if (remData && remData.length > 0) remList = remData as Reminder[];
      } catch {
        // ignore
      }

      if (remList.length === 0) {
        const res = await fetch('/api/reminders');
        if (res.ok) {
          const d = await res.json();
          if (d.reminders) remList = d.reminders.slice(0, 3);
        }
      }

      setUpcomingReminders(remList);

      // Study sessions metrics
      let sessList: StudySession[] = [];
      try {
        const { data: sessData } = await supabase
          .from('study_sessions')
          .select('*')
          .eq('user_id', activeUser.id)
          .order('created_at', { ascending: false });

        if (sessData) sessList = sessData as StudySession[];
      } catch {
        // ignore
      }

      const todayStr = new Date().toISOString().split('T')[0];
      const todayMins = sessList
        .filter((s) => s.created_at.split('T')[0] === todayStr)
        .reduce((sum, s) => sum + (s.duration_minutes || 0), 0);

      setTodayMinutes(todayMins);

      // Streak Calculation
      const sessionDates = Array.from(
        new Set(sessList.map((s) => s.created_at.split('T')[0]))
      ).sort().reverse();

      let streak = 0;
      if (sessionDates.length > 0) {
        let checkDate = new Date();
        if (!sessionDates.includes(todayStr)) {
          checkDate.setDate(checkDate.getDate() - 1);
        }
        while (true) {
          const formatted = checkDate.toISOString().split('T')[0];
          if (sessionDates.includes(formatted)) {
            streak++;
            checkDate.setDate(checkDate.getDate() - 1);
          } else {
            break;
          }
        }
      }
      setCurrentStreak(streak);
    } catch (err) {
      console.error('Failed loading dashboard widgets:', err);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjectName.trim() || submitting || !userId) return;

    try {
      setSubmitting(true);
      let createdSub: Subject | null = null;

      try {
        const { data, error } = await supabase
          .from('subjects')
          .insert({
            user_id: userId,
            name: newSubjectName.trim(),
            icon: newSubjectIcon,
            color: '#4F46E5',
            position: subjects.length,
          })
          .select()
          .single();

        if (!error && data) createdSub = data as Subject;
      } catch {
        // ignore Supabase error
      }

      if (!createdSub) {
        const res = await fetch('/api/subjects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: newSubjectName.trim(), icon: newSubjectIcon }),
        });
        if (res.ok) {
          const d = await res.json();
          if (d.subject) createdSub = d.subject;
        }
      }

      if (createdSub) {
        setSubjects((prev) => [...prev, createdSub!]);
        setNewSubjectName('');
        setShowCreateSubjectModal(false);
      }
    } catch (err) {
      console.error('Error creating subject:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden text-slate-900 dark:text-slate-100 font-sans">
      <Sidebar
        subjects={subjects}
        onOpenCreateSubjectModal={() => setShowCreateSubjectModal(true)}
        userEmail={userEmail}
        userDisplayName={userDisplayName}
        isOpenMobile={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header
          onToggleSidebar={() => setMobileSidebarOpen(!mobileSidebarOpen)}
          userEmail={userEmail}
          userDisplayName={userDisplayName}
        />

        <main className="flex-1 overflow-y-auto p-6 md:p-10">
          <div className="max-w-5xl w-full mx-auto space-y-8">
            {/* Welcome Header Banner */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-700 rounded-3xl p-6 md:p-8 text-white shadow-xl">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-xs font-semibold backdrop-blur-md mb-3">
                  <Sparkles className="w-3.5 h-3.5" /> Personal Workspace
                </span>
                <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
                  Welcome to your study space.
                </h1>
                <p className="text-indigo-100 text-sm mt-1 max-w-lg">
                  Organize subjects, chapters, and write study notes.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-start md:self-auto">
                <button
                  onClick={() => setShowCreateSubjectModal(true)}
                  className="flex items-center gap-2 px-5 py-3 bg-white text-indigo-700 hover:bg-indigo-50 font-bold rounded-2xl text-sm shadow-md transition-all"
                >
                  <Plus className="w-4 h-4" /> Create Subject
                </button>
              </div>
            </div>

            {/* Quick Metrics Bar */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="surface-card surface-glass p-5 rounded-3xl shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Today&apos;s Study Time
                  </span>
                  <div className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                    {todayMinutes} mins
                  </div>
                </div>
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <Clock className="w-5 h-5" />
                </div>
              </div>

              <div className="surface-card surface-glass p-5 rounded-3xl shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Current Streak
                  </span>
                  <div className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                    🔥 {currentStreak} Days
                  </div>
                </div>
                <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950 text-amber-500 flex items-center justify-center">
                  <Flame className="w-5 h-5" />
                </div>
              </div>

              <Link
                href="/timer"
                className="surface-card surface-glass p-5 rounded-3xl shadow-sm flex items-center justify-between hover:border-indigo-500 transition-all group"
              >
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 block mb-1">
                    Focus Timer
                  </span>
                  <div className="text-sm font-bold text-indigo-900 dark:text-indigo-100 flex items-center gap-1.5">
                    Start Session <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
                <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-md">
                  <Play className="w-5 h-5 fill-white" />
                </div>
              </Link>
            </div>

            {/* Upcoming Reminders Section */}
            <div className="surface-card surface-glass p-6 rounded-3xl shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Bell className="w-4 h-4 text-amber-500" /> Upcoming Reminders
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowCreateReminderModal(true)}
                    className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    + Add Reminder
                  </button>
                  <Link href="/reminders" className="text-xs font-semibold text-slate-400 hover:underline">
                    View All &rarr;
                  </Link>
                </div>
              </div>

              {upcomingReminders.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No upcoming reminders scheduled.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {upcomingReminders.map((r) => (
                    <div
                      key={r.id}
                      className="p-3.5 rounded-2xl bg-slate-50/70 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 flex items-start justify-between"
                    >
                      <div>
                        <div className="font-bold text-xs text-slate-900 dark:text-slate-100">{r.title}</div>
                        <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-indigo-500" /> {new Date(r.reminder_date).toLocaleDateString()}
                          {r.reminder_time ? ` @ ${r.reminder_time}` : ''}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Subjects, Chapters & Topics Breakdown Section */}
            {subjects.length === 0 ? (
              <div className="surface-card surface-glass rounded-3xl p-10 md:p-16 text-center space-y-5 shadow-sm">
                <div className="w-16 h-16 rounded-3xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto text-2xl shadow-inner">
                  🧠
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    Welcome to your study space.
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                    Create your first subject to start writing study notes.
                  </p>
                </div>
                <button
                  onClick={() => setShowCreateSubjectModal(true)}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-2xl text-sm shadow-md transition-all"
                >
                  <Plus className="w-4 h-4" /> Create Subject
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <BookMarked className="w-5 h-5 text-indigo-500" /> Your Subjects & Study Notes ({subjects.length})
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {subjects.map((sub) => {
                    const subChaps = chapters.filter((c) => c.subject_id === sub.id);

                    return (
                      <div
                        key={sub.id}
                        className="surface-card surface-glass p-6 rounded-3xl shadow-sm space-y-4"
                      >
                        {/* Subject Header */}
                        <div className="flex items-center justify-between pb-3 border-b border-slate-200/60 dark:border-slate-800">
                          <div className="flex items-center gap-3">
                            <span className="text-2xl p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950">
                              {sub.icon || '📚'}
                            </span>
                            <div>
                              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">
                                {sub.name}
                              </h3>
                              <span className="text-xs text-slate-400">
                                {subChaps.length} chapter(s)
                              </span>
                            </div>
                          </div>

                          <button
                            onClick={() => setActiveChapterModalSubject({ id: sub.id, name: sub.name })}
                            className="flex items-center gap-1 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 font-semibold rounded-xl text-xs hover:bg-indigo-100 transition-colors"
                          >
                            <FolderPlus className="w-3.5 h-3.5" /> + Chapter
                          </button>
                        </div>

                        {/* Chapters and Topics */}
                        {subChaps.length === 0 ? (
                          <p className="text-xs text-slate-400 italic">No chapters created yet. Click + Chapter to add one.</p>
                        ) : (
                          <div className="space-y-3">
                            {subChaps.map((chap) => {
                              const chapTops = topics.filter((t) => t.chapter_id === chap.id);

                              return (
                                <div
                                  key={chap.id}
                                  className="p-3.5 rounded-2xl bg-slate-50/60 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/60 space-y-2"
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                      📂 {chap.name}
                                    </span>
                                    <button
                                      onClick={() =>
                                        setActiveTopicModalChapter({
                                          subjectId: sub.id,
                                          id: chap.id,
                                          name: chap.name,
                                        })
                                      }
                                      className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                                    >
                                      + Topic
                                    </button>
                                  </div>

                                  {/* Topics list */}
                                  {chapTops.length === 0 ? (
                                    <p className="text-[11px] text-slate-400 italic pl-2">No topics yet.</p>
                                  ) : (
                                    <div className="grid grid-cols-1 gap-1.5 pl-2">
                                      {chapTops.map((top) => (
                                        <Link
                                          key={top.id}
                                          href={`/topic/${top.id}`}
                                          className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 hover:border-indigo-500 transition-all flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 group"
                                        >
                                          <span className="flex items-center gap-2 truncate">
                                            <FileText className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                                            <span className="truncate">{top.name}</span>
                                          </span>
                                          <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
                                        </Link>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Quick Create Subject Modal */}
      {showCreateSubjectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-5">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Plus className="w-5 h-5 text-indigo-500" /> Create Subject
            </h2>
            <form onSubmit={handleCreateSubject} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                  Subject Name
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newSubjectName}
                  onChange={(e) => setNewSubjectName(e.target.value)}
                  placeholder="e.g. Mathematics, History, Physics..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateSubjectModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newSubjectName.trim() || submitting}
                  className="px-5 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl shadow transition-colors"
                >
                  {submitting ? 'Creating...' : 'Create Subject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Chapter Creation Modal */}
      {activeChapterModalSubject && (
        <CreateChapterModal
          isOpen={Boolean(activeChapterModalSubject)}
          onClose={() => setActiveChapterModalSubject(null)}
          subjectId={activeChapterModalSubject.id}
          subjectName={activeChapterModalSubject.name}
          onCreated={(newChap) => {
            setChapters((prev) => [...prev, newChap]);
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
            setTopics((prev) => [...prev, newTop]);
          }}
        />
      )}

      {/* Shared Reminder Modal */}
      <ReminderModal
        isOpen={showCreateReminderModal}
        onClose={() => setShowCreateReminderModal(false)}
        onSaved={loadDashboardData}
        subjects={subjects}
        chapters={chapters}
        topics={topics}
      />
    </div>
  );
}
