'use client';

import React, { useState } from 'react';
import { X, Plus, FilePlus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Topic } from '@/types/index';

interface CreateTopicModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjectId: string;
  chapterId: string;
  chapterName: string;
  onCreated: (newTopic: Topic) => void;
}

export function CreateTopicModal({
  isOpen,
  onClose,
  subjectId,
  chapterId,
  chapterName,
  onCreated,
}: CreateTopicModalProps) {
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const supabase = createClient();

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || submitting) return;

    try {
      setSubmitting(true);
      const meRes = await fetch('/api/auth/me');
      const meData = await meRes.json();
      if (!meData.authenticated || !meData.user) return;

      let createdTopic: Topic | null = null;

      try {
        const { data, error } = await supabase
          .from('topics')
          .insert({
            user_id: meData.user.id,
            subject_id: subjectId,
            chapter_id: chapterId,
            name: name.trim(),
            position: 0,
            is_favorite: false,
          })
          .select()
          .single();

        if (!error && data) createdTopic = data as Topic;
      } catch {
        // ignore Supabase error
      }

      if (!createdTopic) {
        const res = await fetch('/api/topics', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subjectId, chapterId, name: name.trim() }),
        });
        if (res.ok) {
          const d = await res.json();
          if (d.topic) createdTopic = d.topic;
        }
      }

      if (createdTopic) {
        onCreated(createdTopic);
        setName('');
        onClose();
      }
    } catch (err) {
      console.error('Failed creating topic:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <FilePlus className="w-5 h-5 text-indigo-500" /> New Topic in {chapterName}
          </h2>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
              Topic Name
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Matrix Multiplication, Gradient Descent..."
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim() || submitting}
              className="px-5 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl shadow transition-colors flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> {submitting ? 'Creating...' : 'Create Topic'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
