'use client';

import React, { useState, useEffect } from 'react';
import { StickyNote, StickyNoteColor } from '@/types/index';
import {
  Pin,
  Plus,
  Trash2,
  X,
  StickyNote as StickyIcon,
  Sparkles,
  Check,
  Globe,
  BookOpen,
  Loader2,
} from 'lucide-react';

interface StickyNotesPanelProps {
  topicId?: string;
  topicTitle?: string;
  isOpen: boolean;
  onClose: () => void;
}

const COLOR_OPTIONS: { id: StickyNoteColor; label: string; bgClass: string; dotClass: string }[] = [
  { id: 'yellow', label: 'Yellow', bgClass: 'sticky-yellow', dotClass: 'bg-amber-400' },
  { id: 'blue', label: 'Blue', bgClass: 'sticky-blue', dotClass: 'bg-sky-400' },
  { id: 'green', label: 'Green', bgClass: 'sticky-green', dotClass: 'bg-emerald-400' },
  { id: 'pink', label: 'Pink', bgClass: 'sticky-pink', dotClass: 'bg-pink-400' },
  { id: 'purple', label: 'Purple', bgClass: 'sticky-purple', dotClass: 'bg-purple-400' },
  { id: 'slate', label: 'Slate', bgClass: 'sticky-slate', dotClass: 'bg-slate-400' },
];

export function StickyNotesPanel({ topicId, topicTitle, isOpen, onClose }: StickyNotesPanelProps) {
  const [notes, setNotes] = useState<StickyNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'all' | 'topic' | 'global'>('all');
  const [noteToDelete, setNoteToDelete] = useState<string | null>(null);

  const fetchNotes = async () => {
    try {
      setLoading(true);
      const url = topicId
        ? `/api/sticky-notes?topicId=${encodeURIComponent(topicId)}`
        : '/api/sticky-notes';
      const res = await fetch(url);
      const data = await res.json();
      if (data.success && data.notes) {
        setNotes(data.notes);
      }
    } catch (err) {
      console.error('Failed fetching sticky notes:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchNotes();
    }
  }, [isOpen, topicId]);

  const handleAddNote = async (isTopicSpecific = false) => {
    try {
      const payload = {
        topicId: isTopicSpecific ? topicId : null,
        title: '',
        content: '',
        color: 'yellow' as StickyNoteColor,
        isPinned: false,
      };

      const res = await fetch('/api/sticky-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success && data.note) {
        setNotes((prev) => [data.note, ...prev]);
      }
    } catch (err) {
      console.error('Failed adding sticky note:', err);
    }
  };

  const handleUpdateNote = async (
    id: string,
    updates: Partial<{ title: string; content: string; color: StickyNoteColor; isPinned: boolean }>
  ) => {
    // Optimistic UI update
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, ...updates, is_pinned: updates.isPinned !== undefined ? updates.isPinned : n.is_pinned } : n))
    );

    try {
      await fetch('/api/sticky-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...updates }),
      });
    } catch (err) {
      console.error('Failed updating sticky note:', err);
    }
  };

  const handleDeleteNote = async (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    setNoteToDelete(null);
    try {
      await fetch(`/api/sticky-notes?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch (err) {
      console.error('Failed deleting sticky note:', err);
    }
  };

  if (!isOpen) return null;

  // Filter notes by active tab
  const filteredNotes = notes.filter((note) => {
    if (activeTab === 'global') return !note.topic_id;
    if (activeTab === 'topic') return note.topic_id === topicId;
    return true;
  });

  // Sort pinned notes to top
  const sortedNotes = [...filteredNotes].sort((a, b) => {
    if (a.is_pinned && !b.is_pinned) return -1;
    if (!a.is_pinned && b.is_pinned) return 1;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full max-w-sm bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col transition-all duration-300 transform translate-x-0">
      {/* Panel Header */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
            📌
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Sticky Notes</h3>
            <p className="text-[11px] text-slate-400">Quick study formulas & scratchpad</p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tabs Row */}
      <div className="p-3 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-900/30 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl w-full">
          <button
            onClick={() => setActiveTab('all')}
            className={`flex-1 py-1 px-2 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'all'
                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-2xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
            }`}
          >
            All
          </button>
          {topicId && (
            <button
              onClick={() => setActiveTab('topic')}
              className={`flex-1 py-1 px-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1 ${
                activeTab === 'topic'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
              }`}
            >
              <BookOpen className="w-3 h-3" /> Topic
            </button>
          )}
          <button
            onClick={() => setActiveTab('global')}
            className={`flex-1 py-1 px-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1 ${
              activeTab === 'global'
                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-2xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
            }`}
          >
            <Globe className="w-3 h-3" /> Global
          </button>
        </div>
      </div>

      {/* Add New Note Buttons */}
      <div className="p-3 flex gap-2 border-b border-slate-200/60 dark:border-slate-800">
        <button
          onClick={() => handleAddNote(false)}
          className="flex-1 py-2 px-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" /> + Global Note
        </button>

        {topicId && (
          <button
            onClick={() => handleAddNote(true)}
            className="flex-1 py-2 px-3 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/80 dark:hover:bg-indigo-900/80 text-indigo-700 dark:text-indigo-300 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> + Topic Note
          </button>
        )}
      </div>

      {/* Notes List Scroll Container */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {loading ? (
          <div className="py-12 flex items-center justify-center text-slate-400 gap-2 text-xs">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading sticky notes...
          </div>
        ) : sortedNotes.length === 0 ? (
          <div className="py-12 text-center text-slate-400 space-y-2">
            <StickyIcon className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="text-xs font-medium">No sticky notes found</p>
            <p className="text-[11px] text-slate-400">
              Click &quot;+ Add Sticky Note&quot; to save quick points or formulas.
            </p>
          </div>
        ) : (
          sortedNotes.map((note) => {
            const colorConfig =
              COLOR_OPTIONS.find((c) => c.id === note.color) || COLOR_OPTIONS[0];

            return (
              <div
                key={note.id}
                className={`relative rounded-2xl p-4 border shadow-sm transition-all space-y-3 ${colorConfig.bgClass}`}
              >
                {/* Note Card Header: Scope Badge, Color Picker & Actions */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {note.topic_id ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-black/10 dark:bg-white/10 opacity-80">
                        Topic
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-black/10 dark:bg-white/10 opacity-80">
                        Global
                      </span>
                    )}
                  </div>

                  {/* Color Selector Dots */}
                  <div className="flex items-center gap-1">
                    {COLOR_OPTIONS.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => handleUpdateNote(note.id, { color: c.id })}
                        className={`w-3.5 h-3.5 rounded-full ${c.dotClass} transition-transform ${
                          note.color === c.id ? 'scale-125 ring-2 ring-black/20 dark:ring-white/40' : 'opacity-60 hover:opacity-100'
                        }`}
                        title={c.label}
                      />
                    ))}

                    <div className="w-px h-3 bg-black/10 dark:bg-white/20 mx-0.5" />

                    {/* Pin Button */}
                    <button
                      onClick={() => handleUpdateNote(note.id, { isPinned: !note.is_pinned })}
                      className={`p-1 rounded-md transition-all ${
                        note.is_pinned
                          ? 'bg-amber-500 text-white shadow-2xs font-bold'
                          : 'opacity-50 hover:opacity-100'
                      }`}
                      title={note.is_pinned ? 'Unpin note' : 'Pin note to top'}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>

                    {/* Delete Button */}
                    <button
                      onClick={() => setNoteToDelete(note.id)}
                      className="p-1 opacity-50 hover:opacity-100 hover:text-rose-600 transition-all"
                      title="Delete note"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Optional Title Input */}
                <input
                  type="text"
                  value={note.title || ''}
                  onChange={(e) => handleUpdateNote(note.id, { title: e.target.value })}
                  placeholder="Title (Optional)..."
                  className="w-full bg-transparent font-bold text-xs focus:outline-none placeholder-current placeholder-opacity-50 border-b border-black/10 dark:border-white/10 pb-1"
                />

                {/* Content Textarea */}
                <textarea
                  value={note.content || ''}
                  onChange={(e) => handleUpdateNote(note.id, { content: e.target.value })}
                  placeholder="Write quick study points, formulas, definitions..."
                  rows={3}
                  className="w-full bg-transparent text-xs leading-relaxed focus:outline-none resize-none placeholder-current placeholder-opacity-50"
                />
              </div>
            );
          })
        )}
      </div>

      {/* Delete Confirmation Modal for Sticky Note */}
      {noteToDelete && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 max-w-xs w-full space-y-3 shadow-2xl">
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Delete sticky note?
            </h4>
            <p className="text-xs text-slate-500">
              This quick note will be permanently removed.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={() => setNoteToDelete(null)}
                className="px-3 py-1.5 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeleteNote(noteToDelete)}
                className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow-xs"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
