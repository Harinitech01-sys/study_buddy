'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Highlight from '@tiptap/extension-highlight';
import Link from '@tiptap/extension-link';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Placeholder from '@tiptap/extension-placeholder';
import { CustomImage } from '@/lib/editor/tiptap-image-extension';
import { useThemeContext } from '@/lib/theme/ThemeContext';
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  CheckSquare,
  Quote,
  Code,
  Minus,
  Undo,
  Redo,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Download,
  Image as ImageIcon,
} from 'lucide-react';

interface TiptapEditorProps {
  topicId: string;
  topicTitle: string;
}

export function TiptapEditor({ topicId, topicTitle }: TiptapEditorProps) {
  const { settings } = useThemeContext();
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Determine surface card background class
  let surfaceClass = 'surface-glass bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl';
  if (settings.content_style === 'solid') {
    surfaceClass = 'surface-solid bg-white dark:bg-slate-900';
  } else if (settings.content_style === 'transparent') {
    surfaceClass = 'surface-transparent bg-transparent';
  }

  // Handle Save / Upsert Document
  const handleSave = async (htmlContent: string) => {
    try {
      setSaveStatus('saving');

      const res = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicId,
          content: htmlContent,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setSaveStatus('error');
        return;
      }

      setSaveStatus('saved');
      setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      console.error('Save failed:', err);
      setSaveStatus('error');
    }
  };

  // Upload image to server and insert into editor
  const uploadAndInsertImage = useCallback(
    async (file: File) => {
      try {
        setIsUploadingImage(true);
        setSaveStatus('saving');

        const formData = new FormData();
        formData.append('file', file);
        formData.append('topicId', topicId);

        const res = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        });

        const data = await res.json();

        if (data.success && data.url) {
          if (editor && !editor.isDestroyed) {
            editor.chain().focus().setImage({ src: data.url, alt: file.name }).run();
            handleSave(editor.getHTML());
          }
        } else {
          console.error('Upload failed:', data.error);
          setSaveStatus('error');
        }
      } catch (err) {
        console.error('Image upload error:', err);
        setSaveStatus('error');
      } finally {
        setIsUploadingImage(false);
      }
    },
    [topicId]
  );

  // Load existing document for this topic
  const loadDocument = useCallback(async (currentEditor: any) => {
    if (!currentEditor || currentEditor.isDestroyed) return;
    try {
      const res = await fetch(`/api/notes?topicId=${encodeURIComponent(topicId)}`);
      const data = await res.json();

      if (currentEditor && !currentEditor.isDestroyed) {
        if (data.success && data.note && data.note.content) {
          currentEditor.commands.setContent(data.note.content);
        } else {
          currentEditor.commands.setContent('');
        }
      }
    } catch (err) {
      console.error('Failed loading topic document:', err);
    }
  }, [topicId]);

  const handleDownloadPDF = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const handleImageFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      uploadAndInsertImage(file);
      e.target.value = '';
    }
  };

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      CustomImage,
      Highlight.configure({ multicolor: true }),
      Link.configure({ openOnClick: false }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({
        placeholder: 'Start writing your study notes here... (Paste or upload images anytime)',
      }),
    ],
    content: '',
    editorProps: {
      handlePaste: (view, event) => {
        const items = Array.from(event.clipboardData?.items || []);
        const imageItem = items.find((item) => item.type.startsWith('image/'));

        if (imageItem) {
          event.preventDefault();
          const file = imageItem.getAsFile();
          if (file) {
            uploadAndInsertImage(file);
          }
          return true;
        }
        return false;
      },
      handleDrop: (view, event) => {
        const files = Array.from(event.dataTransfer?.files || []);
        const imageFile = files.find((file) => file.type.startsWith('image/'));

        if (imageFile) {
          event.preventDefault();
          uploadAndInsertImage(imageFile);
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor }) => {
      setSaveStatus('saving');
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);

      saveTimeoutRef.current = setTimeout(() => {
        handleSave(editor.getHTML());
      }, 750);
    },
  });

  useEffect(() => {
    if (editor) {
      loadDocument(editor);
    }
  }, [editor, loadDocument]);

  if (!editor) return null;


  return (
    <div className="w-full flex flex-col items-center">
      <div
        className={`w-full max-w-4xl border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 md:p-10 shadow-lg space-y-6 print-container ${surfaceClass}`}
        style={{
          maxWidth: 'var(--user-editor-width, 48rem)',
          borderRadius: 'var(--user-border-radius, 0.75rem)',
        }}
      >
        {/* Topic Title, PDF Download & Save Status Indicator */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-slate-800 print:border-none">
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
            {topicTitle}
          </h1>

          <div className="flex items-center gap-3 text-xs font-semibold shrink-0 print:hidden">
            <button
              onClick={handleDownloadPDF}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow transition-all"
              title="Download as PDF"
            >
              <Download className="w-3.5 h-3.5" /> Download PDF
            </button>

            {isUploadingImage && (
              <span className="flex items-center gap-1.5 text-indigo-500 font-medium">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Uploading image...
              </span>
            )}
            {!isUploadingImage && saveStatus === 'saving' && (
              <span className="flex items-center gap-1.5 text-amber-500 font-medium">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving...
              </span>
            )}
            {!isUploadingImage && saveStatus === 'saved' && (
              <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Saved {lastSavedTime ? `@ ${lastSavedTime}` : 'just now'}</span>
              </span>
            )}
            {!isUploadingImage && saveStatus === 'error' && (
              <button
                onClick={() => handleSave(editor.getHTML())}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:underline"
              >
                <AlertCircle className="w-3.5 h-3.5" /> Save failed — Retry
              </button>
            )}
          </div>
        </div>

        {/* Tiptap Rich Text Toolbar */}
        <div className="flex flex-wrap items-center gap-1 p-2 bg-slate-100/80 dark:bg-slate-800/80 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 shadow-xs print:hidden">
          <button
            onClick={() => editor.chain().focus().toggleBold().run()}
            className={`p-2 rounded-xl transition-all ${
              editor.isActive('bold')
                ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-700'
            }`}
            title="Bold"
          >
            <Bold className="w-4 h-4" />
          </button>

          <button
            onClick={() => editor.chain().focus().toggleItalic().run()}
            className={`p-2 rounded-xl transition-all ${
              editor.isActive('italic')
                ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-700'
            }`}
            title="Italic"
          >
            <Italic className="w-4 h-4" />
          </button>

          <button
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            className={`p-2 rounded-xl transition-all ${
              editor.isActive('underline')
                ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-700'
            }`}
            title="Underline"
          >
            <UnderlineIcon className="w-4 h-4" />
          </button>

          <div className="w-px h-5 bg-slate-300 dark:bg-slate-700 mx-1" />

          <button
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
            className={`p-2 rounded-xl transition-all ${
              editor.isActive('heading', { level: 1 })
                ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-700'
            }`}
            title="Heading 1"
          >
            <Heading1 className="w-4 h-4" />
          </button>

          <button
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            className={`p-2 rounded-xl transition-all ${
              editor.isActive('heading', { level: 2 })
                ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-700'
            }`}
            title="Heading 2"
          >
            <Heading2 className="w-4 h-4" />
          </button>

          <button
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            className={`p-2 rounded-xl transition-all ${
              editor.isActive('heading', { level: 3 })
                ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-700'
            }`}
            title="Heading 3"
          >
            <Heading3 className="w-4 h-4" />
          </button>

          <div className="w-px h-5 bg-slate-300 dark:bg-slate-700 mx-1" />

          <button
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className={`p-2 rounded-xl transition-all ${
              editor.isActive('bulletList')
                ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-700'
            }`}
            title="Bullet List"
          >
            <List className="w-4 h-4" />
          </button>

          <button
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            className={`p-2 rounded-xl transition-all ${
              editor.isActive('orderedList')
                ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-700'
            }`}
            title="Numbered List"
          >
            <ListOrdered className="w-4 h-4" />
          </button>

          <button
            onClick={() => editor.chain().focus().toggleTaskList().run()}
            className={`p-2 rounded-xl transition-all ${
              editor.isActive('taskList')
                ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-700'
            }`}
            title="Checklist"
          >
            <CheckSquare className="w-4 h-4" />
          </button>

          <div className="w-px h-5 bg-slate-300 dark:bg-slate-700 mx-1" />

          <button
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            className={`p-2 rounded-xl transition-all ${
              editor.isActive('blockquote')
                ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-700'
            }`}
            title="Quote"
          >
            <Quote className="w-4 h-4" />
          </button>

          <button
            onClick={() => editor.chain().focus().toggleCodeBlock().run()}
            className={`p-2 rounded-xl transition-all ${
              editor.isActive('codeBlock')
                ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-700'
            }`}
            title="Code Block"
          >
            <Code className="w-4 h-4" />
          </button>

          <button
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
            className="p-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-all"
            title="Divider"
          >
            <Minus className="w-4 h-4" />
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploadingImage}
            className="p-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-700 disabled:opacity-40 transition-all"
            title="Upload Image"
          >
            <ImageIcon className="w-4 h-4 text-indigo-500" />
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImageFileSelect}
            accept="image/*"
            className="hidden"
          />

          <div className="w-px h-5 bg-slate-300 dark:bg-slate-700 mx-1" />

          <button
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            className="p-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-700 disabled:opacity-40 transition-all"
            title="Undo"
          >
            <Undo className="w-4 h-4" />
          </button>

          <button
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            className="p-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-700 disabled:opacity-40 transition-all"
            title="Redo"
          >
            <Redo className="w-4 h-4" />
          </button>
        </div>

        {/* Tiptap Canvas */}
        <div className="pt-2">
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  );
}

