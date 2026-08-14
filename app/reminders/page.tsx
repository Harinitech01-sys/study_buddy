'use client';

import React, { useState, useEffect } from 'react';
import { Sidebar } from '@/components/sidebar/Sidebar';
import { Header } from '@/components/layout/Header';
import { ReminderModal } from '@/components/planner/ReminderModal';
import { Reminder, Subject, Chapter, Topic } from '@/types/index';
import { createClient } from '@/lib/supabase/client';
import {
  Bell,
  Plus,
  CheckCircle2,
  Circle,
  Calendar,
  Clock,
  Edit2,
  Trash2,
  Tag,
} from 'lucide-react';

export default function RemindersPage() {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);

  const [filter, setFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [showModal, setShowModal] = useState(false);
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [userDisplayName, setUserDisplayName] = useState('');

  const supabase = createClient();

  const loadData = async () => {
    try {
      const meRes = await fetch('/api/auth/me');
      const meData = await meRes.json();

      if (!meRes.ok || !meData.authenticated || !meData.user) return;

      const activeUser = meData.user;
      setUserEmail(activeUser.email);
      setUserDisplayName(activeUser.displayName || activeUser.email.split('@')[0]);

      // Fetch user-isolated reminders
      const { data: remData } = await supabase
        .from('reminders')
        .select('*')
        .eq('user_id', activeUser.id)
        .order('reminder_date', { ascending: true });

      if (remData) setReminders(remData as Reminder[]);

      // Fetch user-isolated hierarchy metadata
      const { data: subData } = await supabase.from('subjects').select('*').eq('user_id', activeUser.id);
      const { data: chapData } = await supabase.from('chapters').select('*').eq('user_id', activeUser.id);
      const { data: topData } = await supabase.from('topics').select('*').eq('user_id', activeUser.id);

      if (subData) setSubjects(subData as Subject[]);
      if (chapData) setChapters(chapData as Chapter[]);
      if (topData) setTopics(topData as Topic[]);
    } catch (err) {
      console.error('Error loading reminders:', err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleToggleComplete = async (reminder: Reminder) => {
    try {
      const nextState = !reminder.completed;
      setReminders((prev) =>
        prev.map((r) => (r.id === reminder.id ? { ...r, completed: nextState } : r))
      );

      await supabase
        .from('reminders')
        .update({ completed: nextState, updated_at: new Date().toISOString() })
        .eq('id', reminder.id);
    } catch (err) {
      console.error('Failed toggling complete status:', err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this reminder?')) return;
    try {
      setReminders((prev) => prev.filter((r) => r.id !== id));
      await supabase.from('reminders').delete().eq('id', id);
    } catch (err) {
      console.error('Failed deleting reminder:', err);
    }
  };

  const filteredReminders = reminders.filter((r) => {
    if (filter === 'pending') return !r.completed;
    if (filter === 'completed') return r.completed;
    return true;
  });

  return (
    <div className="flex h-screen w-screen overflow-hidden text-slate-900 dark:text-slate-100 font-sans">
      <Sidebar
        subjects={subjects}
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
          <div className="max-w-4xl w-full mx-auto space-y-6">
            {/* Header & Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 surface-card surface-glass rounded-3xl p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center font-bold text-xl">
                  🔔
                </div>
                <div>
                  <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    Study Reminders
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Schedule learning tasks, exam deadlines, and study reviews.
                  </p>
                </div>
              </div>

              <button
                onClick={() => {
                  setEditingReminder(null);
                  setShowModal(true);
                }}
                className="flex items-center justify-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-2xl text-xs shadow-md transition-all shrink-0"
              >
                <Plus className="w-4 h-4" /> New Reminder
              </button>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setFilter('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    filter === 'all'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                  }`}
                >
                  All ({reminders.length})
                </button>
                <button
                  onClick={() => setFilter('pending')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    filter === 'pending'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                  }`}
                >
                  Pending ({reminders.filter((r) => !r.completed).length})
                </button>
                <button
                  onClick={() => setFilter('completed')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    filter === 'completed'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                  }`}
                >
                  Completed ({reminders.filter((r) => r.completed).length})
                </button>
              </div>
            </div>

            {/* Reminders List */}
            {filteredReminders.length === 0 ? (
              <div className="surface-card surface-glass rounded-3xl p-12 text-center space-y-4 shadow-sm">
                <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-500 flex items-center justify-center mx-auto text-xl">
                  🔔
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    No reminders found
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                    {filter === 'all'
                      ? 'You have no scheduled study reminders yet. Click + New Reminder to add your first task.'
                      : `No ${filter} reminders right now.`}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setEditingReminder(null);
                    setShowModal(true);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-2xl text-xs shadow transition-all"
                >
                  <Plus className="w-4 h-4" /> Create Reminder
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredReminders.map((r) => {
                  const tagSubject = subjects.find((s) => s.id === r.subject_id);
                  const tagChapter = chapters.find((c) => c.id === r.chapter_id);
                  const tagTopic = topics.find((t) => t.id === r.topic_id);

                  return (
                    <div
                      key={r.id}
                      className={`group p-4 md:p-5 rounded-2xl surface-card surface-glass transition-all flex items-start justify-between gap-4 ${
                        r.completed ? 'opacity-60' : 'shadow-sm hover:border-indigo-500/50'
                      }`}
                    >
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        <button
                          onClick={() => handleToggleComplete(r)}
                          className="mt-0.5 text-slate-400 hover:text-indigo-600 transition-colors shrink-0"
                        >
                          {r.completed ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                          ) : (
                            <Circle className="w-5 h-5" />
                          )}
                        </button>

                        <div className="min-w-0 space-y-1 flex-1">
                          <h3
                            className={`font-bold text-sm text-slate-900 dark:text-slate-100 ${
                              r.completed ? 'line-through text-slate-400 dark:text-slate-500' : ''
                            }`}
                          >
                            {r.title}
                          </h3>

                          {r.description && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                              {r.description}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                              {new Date(r.reminder_date).toLocaleDateString()}
                            </span>

                            {r.reminder_time && (
                              <span className="flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-indigo-500" />
                                {r.reminder_time}
                              </span>
                            )}

                            {r.repeat_type !== 'none' && (
                              <span className="px-2 py-0.5 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-semibold rounded-md uppercase text-[10px]">
                                {r.repeat_type}
                              </span>
                            )}

                            {tagSubject && (
                              <span className="flex items-center gap-1 px-2 py-0.5 bg-slate-100/80 dark:bg-slate-800/80 rounded-md font-medium text-slate-700 dark:text-slate-300">
                                <Tag className="w-3 h-3 text-slate-400" />
                                {tagSubject.icon} {tagSubject.name}
                                {tagChapter ? ` > ${tagChapter.name}` : ''}
                                {tagTopic ? ` > ${tagTopic.name}` : ''}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-1 opacity-90 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => {
                            setEditingReminder(r);
                            setShowModal(true);
                          }}
                          title="Edit Reminder"
                          className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(r.id)}
                          title="Delete Reminder"
                          className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Reminder Create/Edit Modal */}
      <ReminderModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onSaved={loadData}
        editReminder={editingReminder}
        subjects={subjects}
        chapters={chapters}
        topics={topics}
      />
    </div>
  );
}
