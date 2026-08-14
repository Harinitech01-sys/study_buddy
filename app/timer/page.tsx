'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Sidebar } from '@/components/sidebar/Sidebar';
import { Header } from '@/components/layout/Header';
import { Subject, Chapter, Topic, SessionType } from '@/types/index';
import { createClient } from '@/lib/supabase/client';
import {
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  Timer as TimerIcon,
  Coffee,
  Sparkles,
  CheckCircle2,
  Tag,
} from 'lucide-react';

export default function TimerPage() {
  const [sessionType, setSessionType] = useState<SessionType>('focus');
  const [focusDuration] = useState(25);
  const [shortBreakDuration] = useState(5);
  const [longBreakDuration] = useState(15);

  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [selectedChapterId, setSelectedChapterId] = useState<string>('');
  const [selectedTopicId, setSelectedTopicId] = useState<string>('');

  const [sessionSuccess, setSessionSuccess] = useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState('');
  const [userDisplayName, setUserDisplayName] = useState('');

  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<Date | null>(null);
  const supabase = createClient();

  useEffect(() => {
    async function loadData() {
      try {
        const meRes = await fetch('/api/auth/me');
        const meData = await meRes.json();

        if (!meRes.ok || !meData.authenticated || !meData.user) return;

        const activeUser = meData.user;
        setUserId(activeUser.id);
        setUserEmail(activeUser.email);
        setUserDisplayName(activeUser.displayName || activeUser.email.split('@')[0]);

        // Fetch user-isolated metadata
        const { data: subData } = await supabase.from('subjects').select('*').eq('user_id', activeUser.id);
        const { data: chapData } = await supabase.from('chapters').select('*').eq('user_id', activeUser.id);
        const { data: topData } = await supabase.from('topics').select('*').eq('user_id', activeUser.id);

        if (subData) setSubjects(subData as Subject[]);
        if (chapData) setChapters(chapData as Chapter[]);
        if (topData) setTopics(topData as Topic[]);
      } catch (err) {
        console.error('Failed loading timer data:', err);
      }
    }
    loadData();
  }, []);

  // Update timer left seconds when mode or settings change
  useEffect(() => {
    let mins = focusDuration;
    if (sessionType === 'short_break') mins = shortBreakDuration;
    if (sessionType === 'long_break') mins = longBreakDuration;

    setTimeLeft(mins * 60);
    setIsRunning(false);
    if (intervalRef.current) clearInterval(intervalRef.current);
  }, [sessionType, focusDuration, shortBreakDuration, longBreakDuration]);

  // Main countdown loop
  useEffect(() => {
    if (isRunning) {
      if (!startTimeRef.current) startTimeRef.current = new Date();

      intervalRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(intervalRef.current!);
            handleCompleteSession();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning]);

  const handleCompleteSession = async () => {
    setIsRunning(false);
    const endedAt = new Date();
    const startedAt = startTimeRef.current || new Date(endedAt.getTime() - focusDuration * 60000);
    const mins = sessionType === 'focus' ? focusDuration : sessionType === 'short_break' ? shortBreakDuration : longBreakDuration;

    try {
      if (!userId) return;

      await supabase.from('study_sessions').insert({
        user_id: userId,
        subject_id: selectedSubjectId || null,
        chapter_id: selectedChapterId || null,
        topic_id: selectedTopicId || null,
        started_at: startedAt.toISOString(),
        ended_at: endedAt.toISOString(),
        duration_minutes: mins,
        session_type: sessionType,
        completed: true,
      });

      const subName = subjects.find((s) => s.id === selectedSubjectId)?.name || 'Study';
      setSessionSuccess(`Completed ${mins}m ${sessionType} session (${subName})! Saved to study tracker.`);
      setTimeout(() => setSessionSuccess(null), 5000);
    } catch (err) {
      console.error('Failed saving study session:', err);
    } finally {
      startTimeRef.current = null;
    }
  };

  const handleStartPause = () => {
    if (!isRunning) {
      startTimeRef.current = new Date();
    }
    setIsRunning(!isRunning);
  };

  const handleReset = () => {
    setIsRunning(false);
    let mins = focusDuration;
    if (sessionType === 'short_break') mins = shortBreakDuration;
    if (sessionType === 'long_break') mins = longBreakDuration;
    setTimeLeft(mins * 60);
  };

  const handleSkip = () => {
    if (sessionType === 'focus') setSessionType('short_break');
    else if (sessionType === 'short_break') setSessionType('focus');
    else setSessionType('focus');
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const filteredChapters = chapters.filter((c) => c.subject_id === selectedSubjectId);
  const filteredTopics = topics.filter((t) => t.chapter_id === selectedChapterId);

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

        <main className="flex-1 overflow-y-auto p-6 md:p-10 flex flex-col justify-center items-center">
          <div className="max-w-2xl w-full mx-auto space-y-8 text-center">
            {/* Mode Selector Tabs */}
            <div className="inline-flex items-center gap-1.5 p-1.5 surface-card surface-glass rounded-3xl shadow-sm">
              <button
                onClick={() => setSessionType('focus')}
                style={{
                  backgroundColor: sessionType === 'focus' ? 'var(--accent-color, #4F46E5)' : undefined,
                }}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold transition-all ${
                  sessionType === 'focus'
                    ? 'text-white shadow-md'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Sparkles className="w-4 h-4" /> Focus ({focusDuration}m)
              </button>
              <button
                onClick={() => setSessionType('short_break')}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold transition-all ${
                  sessionType === 'short_break'
                    ? 'bg-amber-500 text-white shadow-md'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Coffee className="w-4 h-4" /> Short Break ({shortBreakDuration}m)
              </button>
              <button
                onClick={() => setSessionType('long_break')}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold transition-all ${
                  sessionType === 'long_break'
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <TimerIcon className="w-4 h-4" /> Long Break ({longBreakDuration}m)
              </button>
            </div>

            {/* Completion Success Notification */}
            {sessionSuccess && (
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 font-bold flex items-center justify-center gap-2 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>{sessionSuccess}</span>
              </div>
            )}

            {/* Topic Tagging Selector before starting Focus session */}
            {sessionType === 'focus' && subjects.length > 0 && (
              <div className="surface-card surface-glass rounded-3xl p-4 shadow-sm space-y-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center justify-center gap-1">
                  <Tag className="w-3.5 h-3.5 text-indigo-500" /> Select Topic to Study
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={selectedSubjectId}
                    onChange={(e) => {
                      setSelectedSubjectId(e.target.value);
                      setSelectedChapterId('');
                      setSelectedTopicId('');
                    }}
                    className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                  >
                    <option value="">-- Subject --</option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.icon} {s.name}
                      </option>
                    ))}
                  </select>

                  <select
                    disabled={!selectedSubjectId}
                    value={selectedChapterId}
                    onChange={(e) => {
                      setSelectedChapterId(e.target.value);
                      setSelectedTopicId('');
                    }}
                    className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:outline-none disabled:opacity-50"
                  >
                    <option value="">-- Chapter --</option>
                    {filteredChapters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  <select
                    disabled={!selectedChapterId}
                    value={selectedTopicId}
                    onChange={(e) => setSelectedTopicId(e.target.value)}
                    className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:outline-none disabled:opacity-50"
                  >
                    <option value="">-- Topic --</option>
                    {filteredTopics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Giant Countdown Clock Face */}
            <div className="surface-card surface-glass rounded-3xl p-10 md:p-16 shadow-xl relative overflow-hidden flex flex-col items-center justify-center space-y-8">
              <div className="text-7xl md:text-8xl font-extrabold tracking-tight font-mono text-slate-900 dark:text-slate-100 drop-shadow-sm">
                {formatTime(timeLeft)}
              </div>

              {/* Timer Control Buttons */}
              <div className="flex items-center gap-4">
                <button
                  onClick={handleReset}
                  className="p-3.5 bg-slate-100/80 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-2xl transition-all shadow-sm"
                  title="Reset Timer"
                >
                  <RotateCcw className="w-5 h-5" />
                </button>

                <button
                  onClick={handleStartPause}
                  style={{
                    backgroundColor: isRunning ? '#d97706' : 'var(--accent-color, #4F46E5)',
                  }}
                  className="px-8 py-4 text-white text-base font-bold rounded-2xl shadow-lg transition-all flex items-center gap-3"
                >
                  {isRunning ? (
                    <>
                      <Pause className="w-6 h-6" /> Pause
                    </>
                  ) : (
                    <>
                      <Play className="w-6 h-6" /> Start Focus Session
                    </>
                  )}
                </button>

                <button
                  onClick={handleSkip}
                  className="p-3.5 bg-slate-100/80 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-2xl transition-all shadow-sm"
                  title="Skip Mode"
                >
                  <SkipForward className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
