'use client';

import React, { useState, useEffect } from 'react';
import { Sidebar } from '@/components/sidebar/Sidebar';
import { Header } from '@/components/layout/Header';
import { StudySession, Subject } from '@/types/index';
import { createClient } from '@/lib/supabase/client';
import {
  Activity,
  Flame,
  Clock,
  CheckCircle2,
  Calendar as CalendarIcon,
  BookOpen,
} from 'lucide-react';

export default function TrackerPage() {
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [userDisplayName, setUserDisplayName] = useState('');

  const supabase = createClient();

  useEffect(() => {
    async function loadTrackerData() {
      try {
        const meRes = await fetch('/api/auth/me');
        const meData = await meRes.json();

        if (!meRes.ok || !meData.authenticated || !meData.user) return;

        const activeUser = meData.user;
        setUserEmail(activeUser.email);
        setUserDisplayName(activeUser.displayName || activeUser.email.split('@')[0]);

        // Fetch user-isolated study sessions
        const { data: sessData } = await supabase
          .from('study_sessions')
          .select('*')
          .eq('user_id', activeUser.id)
          .order('created_at', { ascending: false });

        if (sessData) setSessions(sessData as StudySession[]);

        // Fetch user-isolated subjects
        const { data: subData } = await supabase
          .from('subjects')
          .select('*')
          .eq('user_id', activeUser.id);

        if (subData) setSubjects(subData as Subject[]);
      } catch (err) {
        console.error('Failed loading tracker data:', err);
      }
    }
    loadTrackerData();
  }, []);

  // Compute Metrics
  const totalMinutes = sessions.reduce((sum, s) => sum + (s.duration_minutes || 0), 0);
  const totalHours = (totalMinutes / 60).toFixed(1);
  const completedSessions = sessions.filter((s) => s.completed).length;

  const todayStr = new Date().toISOString().split('T')[0];
  const sessionDates = Array.from(
    new Set(sessions.map((s) => s.created_at.split('T')[0]))
  ).sort().reverse();

  let currentStreak = 0;
  if (sessionDates.length > 0) {
    let checkDate = new Date();
    if (!sessionDates.includes(todayStr)) {
      checkDate.setDate(checkDate.getDate() - 1);
    }
    while (true) {
      const formatted = checkDate.toISOString().split('T')[0];
      if (sessionDates.includes(formatted)) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }
  }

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
          <div className="max-w-5xl w-full mx-auto space-y-8">
            {/* Header Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 surface-card surface-glass rounded-3xl p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center font-bold text-xl">
                  <Activity className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    Study Analytics & Tracker
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Track your total study hours, session history, and learning consistency.
                  </p>
                </div>
              </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="surface-card surface-glass p-6 rounded-3xl shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Total Study Time
                  </span>
                  <div className="text-3xl font-extrabold text-slate-900 dark:text-slate-100">
                    {totalHours} hrs
                  </div>
                  <span className="text-[11px] text-slate-400 font-medium">({totalMinutes} minutes)</span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shadow-xs">
                  <Clock className="w-6 h-6" />
                </div>
              </div>

              <div className="surface-card surface-glass p-6 rounded-3xl shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Current Streak
                  </span>
                  <div className="text-3xl font-extrabold text-slate-900 dark:text-slate-100">
                    🔥 {currentStreak} Days
                  </div>
                  <span className="text-[11px] text-slate-400 font-medium">Consecutive learning days</span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950 text-amber-500 flex items-center justify-center shadow-xs">
                  <Flame className="w-6 h-6" />
                </div>
              </div>

              <div className="surface-card surface-glass p-6 rounded-3xl shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Sessions Completed
                  </span>
                  <div className="text-3xl font-extrabold text-slate-900 dark:text-slate-100">
                    {completedSessions}
                  </div>
                  <span className="text-[11px] text-slate-400 font-medium">Timer focus sessions</span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shadow-xs">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
              </div>
            </div>

            {/* Session History Table */}
            <div className="surface-card surface-glass rounded-3xl p-6 shadow-sm space-y-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-indigo-500" /> Study Log History
              </h2>

              {sessions.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400 italic">
                  No study sessions logged yet. Start a focus session in the Study Timer to track progress!
                </div>
              ) : (
                <div className="divide-y divide-slate-200/60 dark:divide-slate-800">
                  {sessions.map((sess) => {
                    const sub = subjects.find((s) => s.id === sess.subject_id);

                    return (
                      <div
                        key={sess.id}
                        className="py-3.5 flex items-center justify-between gap-4 text-xs"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                            <BookOpen className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 dark:text-slate-100">
                              {sub ? `${sub.icon || ''} ${sub.name}` : 'General Focus Session'}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {new Date(sess.started_at || sess.created_at).toLocaleDateString()} @{' '}
                              {new Date(sess.started_at || sess.created_at).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="font-bold text-indigo-600 dark:text-indigo-400 text-sm">
                            +{sess.duration_minutes} mins
                          </span>
                          <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
                            {sess.session_type}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
