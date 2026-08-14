'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Sidebar } from '@/components/sidebar/Sidebar';
import { Header } from '@/components/layout/Header';
import { TiptapEditor } from '@/components/editor/TiptapEditor';
import { FileOrganizer } from '@/components/workspace/FileOrganizer';
import { StickyNotesPanel } from '@/components/stickynotes/StickyNotesPanel';
import { Topic, Chapter, Subject } from '@/types/index';


import { createClient } from '@/lib/supabase/client';
import { ChevronRight, Home, BookOpen, Loader2, Trash2 } from 'lucide-react';

export default function TopicPage() {
  const params = useParams();
  const router = useRouter();
  const topicId = params?.id as string;

  const [topic, setTopic] = useState<Topic | null>(null);
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [subject, setSubject] = useState<Subject | null>(null);
  const [allSubjects, setAllSubjects] = useState<Subject[]>([]);

  const [loading, setLoading] = useState(true);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showStickyNotes, setShowStickyNotes] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [userDisplayName, setUserDisplayName] = useState('');


  const supabase = createClient();

  const handleDeleteTopic = async () => {
    if (!topic) return;
    try {
      await fetch(`/api/topics?id=${encodeURIComponent(topic.id)}`, { method: 'DELETE' });
      router.push('/dashboard');
    } catch (err) {
      console.error('Failed deleting topic:', err);
    }
  };

  useEffect(() => {
    let isMounted = true;
    setTopic(null);
    setChapter(null);
    setSubject(null);
    setLoading(true);

    async function loadTopicHierarchy() {
      if (!topicId) return;

      try {
        const meRes = await fetch('/api/auth/me');
        const meData = await meRes.json();

        if (!meRes.ok || !meData.authenticated || !meData.user) {
          if (isMounted) setLoading(false);
          return;
        }

        const activeUser = meData.user;
        if (isMounted) {
          setUserEmail(activeUser.email);
          setUserDisplayName(activeUser.displayName || activeUser.email.split('@')[0]);
        }

        // Fetch all subjects for sidebar navigation
        let subList: Subject[] = [];
        try {
          const { data: subData } = await supabase.from('subjects').select('*').eq('user_id', activeUser.id);
          if (subData && subData.length > 0) subList = subData as Subject[];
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
        setAllSubjects(subList);

        // Fetch current topic by primary key ID first
        let loadedTopic: Topic | null = null;
        try {
          const { data: topData } = await supabase
            .from('topics')
            .select('*')
            .eq('id', topicId)
            .maybeSingle();

          if (topData) loadedTopic = topData as Topic;
        } catch (err) {
          console.warn('Supabase direct topic lookup notice:', err);
        }

        if (!loadedTopic) {
          const res = await fetch(`/api/topics?id=${encodeURIComponent(topicId)}`);
          if (res.ok) {
            const d = await res.json();
            if (d.topic) loadedTopic = d.topic;
          }
        }

        if (loadedTopic) {
          setTopic(loadedTopic);

          // Fetch parent chapter
          let loadedChap: Chapter | null = null;
          if (loadedTopic.chapter_id) {
            try {
              const { data: chapData } = await supabase
                .from('chapters')
                .select('*')
                .eq('id', loadedTopic.chapter_id)
                .maybeSingle();
              if (chapData) loadedChap = chapData as Chapter;
            } catch {
              // ignore
            }

            if (!loadedChap) {
              const res = await fetch(`/api/chapters?id=${loadedTopic.chapter_id}`);
              if (res.ok) {
                const d = await res.json();
                if (d.chapter) loadedChap = d.chapter;
              }
            }
            if (loadedChap) setChapter(loadedChap);
          }

          // Fetch parent subject
          let loadedSub: Subject | null = null;
          const targetSubjectId = loadedTopic.subject_id || (loadedChap ? loadedChap.subject_id : null);
          if (targetSubjectId) {
            try {
              const { data: sData } = await supabase
                .from('subjects')
                .select('*')
                .eq('id', targetSubjectId)
                .maybeSingle();
              if (sData) loadedSub = sData as Subject;
            } catch {
              // ignore
            }

            if (!loadedSub) {
              const res = await fetch(`/api/subjects?id=${targetSubjectId}`);
              if (res.ok) {
                const d = await res.json();
                if (d.subject) loadedSub = d.subject;
              }
            }
            if (loadedSub) setSubject(loadedSub);
          }
        }
      } catch (err) {
        console.error('Error loading topic details:', err);
      } finally {
        setLoading(false);
      }
    }

    loadTopicHierarchy();
  }, [topicId]);

  return (
    <div className="flex h-screen w-screen overflow-hidden text-slate-900 dark:text-slate-100 font-sans">
      <Sidebar
        subjects={allSubjects}
        activeSubjectId={subject?.id}
        userEmail={userEmail}
        userDisplayName={userDisplayName}
        isOpenMobile={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header
          onToggleSidebar={() => setMobileSidebarOpen(!mobileSidebarOpen)}
          onToggleStickyNotes={() => setShowStickyNotes(!showStickyNotes)}
          userEmail={userEmail}
          userDisplayName={userDisplayName}
        />


        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          {loading ? (
            <div className="h-full flex items-center justify-center text-slate-400 gap-2">
              <Loader2 className="w-5 h-5 animate-spin" /> Loading note space...
            </div>
          ) : !topic ? (
            <div className="h-full flex flex-col items-center justify-center space-y-4 text-center">
              <div className="text-4xl">📄</div>
              <h2 className="text-xl font-bold">Topic not found</h2>
              <p className="text-xs text-slate-400">
                This topic may have been deleted or does not belong to your account.
              </p>
              <Link
                href="/dashboard"
                className="px-4 py-2 bg-indigo-600 text-white font-semibold rounded-xl text-xs"
              >
                Back to Dashboard
              </Link>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto space-y-6">
              {/* Breadcrumbs and Action Row */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <Link href="/dashboard" className="hover:text-indigo-600 flex items-center gap-1">
                    <Home className="w-3.5 h-3.5" /> Home
                  </Link>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
                  {subject && (
                    <span className="flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5 text-indigo-500" /> {subject.name}
                    </span>
                  )}
                  {chapter && (
                    <>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
                      <span>{chapter.name}</span>
                    </>
                  )}
                  <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
                  <span className="text-slate-900 dark:text-slate-100 font-bold">{topic.name}</span>
                </div>

                <button
                  onClick={() => setShowDeleteModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/80 hover:bg-rose-100 dark:hover:bg-rose-900 transition-all"
                  title="Delete Topic"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete Topic
                </button>
              </div>

              {/* Embed Tiptap Note Editor */}
              <TiptapEditor topicId={topic.id} topicTitle={topic.name} />

              {/* Workspace File Organizer */}
              <FileOrganizer
                topicId={topic.id}
                subjectId={subject?.id}
                chapterId={chapter?.id}
              />


              {/* Delete Modal Confirmation */}
              {showDeleteModal && (
                <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-2xl">
                    <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                      Delete topic?
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      This action cannot be undone. Are you sure you want to delete &quot;<span className="font-semibold text-slate-900 dark:text-slate-100">{topic.name}</span>&quot;?
                    </p>
                    <div className="flex items-center justify-end gap-3 pt-2">
                      <button
                        onClick={() => setShowDeleteModal(false)}
                        className="px-4 py-2 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleDeleteTopic}
                        className="px-4 py-2 text-xs font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow-xs"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      <StickyNotesPanel
        topicId={topic?.id}
        topicTitle={topic?.name}
        isOpen={showStickyNotes}
        onClose={() => setShowStickyNotes(false)}
      />
    </div>
  );
}


