'use client';

import React, { useState, useEffect } from 'react';
import { Sidebar } from '@/components/sidebar/Sidebar';
import { Header } from '@/components/layout/Header';
import { ReminderModal } from '@/components/planner/ReminderModal';
import { Reminder, StudySession, Subject, Chapter, Topic } from '@/types/index';
import { createClient } from '@/lib/supabase/client';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Bell,
  Timer,
} from 'lucide-react';

type CalendarViewMode = 'month' | 'week' | 'day';

export default function CalendarPage() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');

  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [studySessions, setStudySessions] = useState<StudySession[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);

  const [showReminderModal, setShowReminderModal] = useState(false);
  const [selectedCellDate, setSelectedCellDate] = useState<string>('');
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
      const { data: remData } = await supabase.from('reminders').select('*').eq('user_id', activeUser.id);
      if (remData) setReminders(remData as Reminder[]);

      // Fetch user-isolated study sessions
      const { data: sessData } = await supabase.from('study_sessions').select('*').eq('user_id', activeUser.id);
      if (sessData) setStudySessions(sessData as StudySession[]);

      // Fetch user-isolated metadata
      const { data: subData } = await supabase.from('subjects').select('*').eq('user_id', activeUser.id);
      const { data: chapData } = await supabase.from('chapters').select('*').eq('user_id', activeUser.id);
      const { data: topData } = await supabase.from('topics').select('*').eq('user_id', activeUser.id);

      if (subData) setSubjects(subData as Subject[]);
      if (chapData) setChapters(chapData as Chapter[]);
      if (topData) setTopics(topData as Topic[]);
    } catch (err) {
      console.error('Error loading calendar data:', err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Calendar Math Helpers
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const handlePrev = () => {
    if (viewMode === 'month') {
      setCurrentDate(new Date(year, month - 1, 1));
    } else if (viewMode === 'week') {
      const prevWeek = new Date(currentDate);
      prevWeek.setDate(currentDate.getDate() - 7);
      setCurrentDate(prevWeek);
    } else {
      const prevDay = new Date(currentDate);
      prevDay.setDate(currentDate.getDate() - 1);
      setCurrentDate(prevDay);
    }
  };

  const handleNext = () => {
    if (viewMode === 'month') {
      setCurrentDate(new Date(year, month + 1, 1));
    } else if (viewMode === 'week') {
      const nextWeek = new Date(currentDate);
      nextWeek.setDate(currentDate.getDate() + 7);
      setCurrentDate(nextWeek);
    } else {
      const nextDay = new Date(currentDate);
      nextDay.setDate(currentDate.getDate() + 1);
      setCurrentDate(nextDay);
    }
  };

  const handleToday = () => setCurrentDate(new Date());

  // Generate Days for Month Grid
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const monthGridDays: { dateStr: string; dayNum: number; isCurrentMonth: boolean }[] = [];

  // Previous month trailing days
  const prevMonthDays = new Date(year, month, 0).getDate();
  for (let i = firstDayOfMonth - 1; i >= 0; i--) {
    const d = prevMonthDays - i;
    const dateObj = new Date(year, month - 1, d);
    const dateStr = dateObj.toISOString().split('T')[0];
    monthGridDays.push({ dateStr, dayNum: d, isCurrentMonth: false });
  }

  // Current month days
  for (let d = 1; d <= daysInMonth; d++) {
    const monthStr = String(month + 1).padStart(2, '0');
    const dayStr = String(d).padStart(2, '0');
    const dateStr = `${year}-${monthStr}-${dayStr}`;
    monthGridDays.push({ dateStr, dayNum: d, isCurrentMonth: true });
  }

  // Next month leading days
  const remaining = 42 - monthGridDays.length;
  for (let d = 1; d <= remaining; d++) {
    const dateObj = new Date(year, month + 1, d);
    const dateStr = dateObj.toISOString().split('T')[0];
    monthGridDays.push({ dateStr, dayNum: d, isCurrentMonth: false });
  }

  const formatMonthTitle = () => {
    return currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });
  };

  const handleCellClick = (dateStr: string) => {
    setSelectedCellDate(dateStr);
    setShowReminderModal(true);
  };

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

        <main className="flex-1 overflow-y-auto p-4 md:p-8 flex flex-col">
          <div className="max-w-6xl w-full mx-auto flex-1 flex flex-col space-y-6">
            {/* Header Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 surface-card surface-glass rounded-3xl p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center font-bold text-lg">
                  📅
                </div>
                <div>
                  <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100 leading-tight">
                    {formatMonthTitle()}
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Real-time study planner & reminders schedule
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Mode Selectors */}
                <div className="flex items-center bg-slate-100/80 dark:bg-slate-800/80 p-1 rounded-2xl">
                  {(['month', 'week', 'day'] as CalendarViewMode[]).map((mode) => (
                    <button
                      key={mode}
                      onClick={() => setViewMode(mode)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors ${
                        viewMode === mode
                          ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-xs'
                          : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={handleToday}
                    className="px-3 py-1.5 bg-slate-100/80 dark:bg-slate-800/80 hover:bg-slate-200/60 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold transition-colors"
                  >
                    Today
                  </button>
                  <button
                    onClick={handlePrev}
                    className="p-1.5 bg-slate-100/80 dark:bg-slate-800/80 hover:bg-slate-200/60 text-slate-700 dark:text-slate-300 rounded-xl transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={handleNext}
                    className="p-1.5 bg-slate-100/80 dark:bg-slate-800/80 hover:bg-slate-200/60 text-slate-700 dark:text-slate-300 rounded-xl transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <button
                  onClick={() => {
                    setSelectedCellDate(new Date().toISOString().split('T')[0]);
                    setShowReminderModal(true);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-2xl text-xs shadow transition-all"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Event
                </button>
              </div>
            </div>

            {/* Calendar Grid Container */}
            <div className="flex-1 surface-card surface-glass rounded-3xl p-4 md:p-6 shadow-sm flex flex-col min-h-[600px]">
              {/* Day Name Header */}
              <div className="grid grid-cols-7 gap-2 mb-3 text-center text-xs font-bold text-slate-400 uppercase tracking-wider">
                <div>Sun</div>
                <div>Mon</div>
                <div>Tue</div>
                <div>Wed</div>
                <div>Thu</div>
                <div>Fri</div>
                <div>Sat</div>
              </div>

              {/* Month View Grid */}
              <div className="grid grid-cols-7 grid-rows-6 gap-2 flex-1 min-h-0">
                {monthGridDays.map(({ dateStr, dayNum, isCurrentMonth }, idx) => {
                  const dayReminders = reminders.filter((r) => r.reminder_date === dateStr);
                  const daySessions = studySessions.filter(
                    (s) => s.created_at.split('T')[0] === dateStr
                  );
                  const isToday = dateStr === new Date().toISOString().split('T')[0];

                  return (
                    <div
                      key={`${dateStr}-${idx}`}
                      onClick={() => handleCellClick(dateStr)}
                      className={`p-2 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between overflow-hidden group ${
                        isCurrentMonth
                          ? 'bg-slate-50/50 dark:bg-slate-800/40 border-slate-200/60 dark:border-slate-800/60 hover:border-indigo-500/50'
                          : 'bg-slate-50/10 dark:bg-slate-900/20 border-transparent opacity-30'
                      } ${isToday ? 'ring-2 ring-indigo-500 border-indigo-500 bg-indigo-50/30 dark:bg-indigo-950/20' : ''}`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center ${
                            isToday
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {dayNum}
                        </span>
                        <Plus className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>

                      {/* Display Reminders & Sessions in Cell */}
                      <div className="space-y-1 my-1 overflow-y-auto max-h-20 scrollbar-none">
                        {dayReminders.map((r) => (
                          <div
                            key={r.id}
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold truncate flex items-center gap-1 ${
                              r.completed
                                ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 line-through'
                                : 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            <Bell className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate">{r.title}</span>
                          </div>
                        ))}

                        {daySessions.map((s) => {
                          const sub = subjects.find((sb) => sb.id === s.subject_id);
                          return (
                            <div
                              key={s.id}
                              className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 truncate flex items-center gap-1"
                            >
                              <Timer className="w-2.5 h-2.5 shrink-0 text-indigo-500" />
                              <span className="truncate">
                                {sub ? sub.name : 'Focus'} ({s.duration_minutes}m)
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      <div className="text-[9px] text-slate-400 font-medium">
                        {dayReminders.length + daySessions.length > 0 &&
                          `${dayReminders.length + daySessions.length} item(s)`}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* Shared Reminder Creation Modal */}
      <ReminderModal
        isOpen={showReminderModal}
        onClose={() => setShowReminderModal(false)}
        onSaved={loadData}
        initialDate={selectedCellDate}
        subjects={subjects}
        chapters={chapters}
        topics={topics}
      />
    </div>
  );
}
