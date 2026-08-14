'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Attachment } from '@/types/index';
import {
  Paperclip,
  Search,
  FileText,
  FileSpreadsheet,
  FileImage,
  FileArchive,
  FileCode,
  File as FileIcon,
  Download,
  Trash2,
  Eye,
  Loader2,
  X,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Filter,
} from 'lucide-react';

import { useThemeContext } from '@/lib/theme/ThemeContext';

interface FileOrganizerProps {
  topicId: string;
  subjectId?: string | null;
  chapterId?: string | null;
}

type CategoryFilter = 'All' | 'PDF' | 'Documents' | 'Images' | 'Spreadsheets' | 'Other';

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function getFileCategory(fileName: string, mimeType: string): CategoryFilter {
  const ext = fileName.toLowerCase().split('.').pop() || '';
  if (ext === 'pdf' || mimeType.includes('pdf')) return 'PDF';
  if (['doc', 'docx', 'txt', 'rtf', 'odt', 'ppt', 'pptx'].includes(ext) || mimeType.includes('word') || mimeType.includes('presentation') || mimeType.includes('text')) {
    return 'Documents';
  }
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext) || mimeType.startsWith('image/')) {
    return 'Images';
  }
  if (['xls', 'xlsx', 'csv', 'ods'].includes(ext) || mimeType.includes('spreadsheet') || mimeType.includes('excel') || mimeType.includes('csv')) {
    return 'Spreadsheets';
  }
  return 'Other';
}

function getFileIcon(fileName: string, mimeType: string) {
  const category = getFileCategory(fileName, mimeType);
  switch (category) {
    case 'PDF':
      return <FileText className="w-5 h-5 text-rose-500 shrink-0" />;
    case 'Documents':
      return <FileText className="w-5 h-5 text-blue-500 shrink-0" />;
    case 'Images':
      return <FileImage className="w-5 h-5 text-emerald-500 shrink-0" />;
    case 'Spreadsheets':
      return <FileSpreadsheet className="w-5 h-5 text-emerald-600 shrink-0" />;
    default:
      const ext = fileName.toLowerCase().split('.').pop();
      if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext || '')) {
        return <FileArchive className="w-5 h-5 text-amber-500 shrink-0" />;
      }
      return <FileIcon className="w-5 h-5 text-slate-400 shrink-0" />;
  }
}

export function FileOrganizer({ topicId, subjectId, chapterId }: FileOrganizerProps) {
  const { settings } = useThemeContext();
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('All');
  
  // Deletion modal state
  const [fileToDelete, setFileToDelete] = useState<Attachment | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Preview modal state
  const [previewFile, setPreviewFile] = useState<Attachment | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  let surfaceClass = 'surface-glass bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl';
  if (settings.content_style === 'solid') {
    surfaceClass = 'surface-solid bg-white dark:bg-slate-900';
  } else if (settings.content_style === 'transparent') {
    surfaceClass = 'surface-transparent bg-transparent';
  }

  const fetchAttachments = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/attachments?topicId=${encodeURIComponent(topicId)}`);
      const data = await res.json();
      if (data.success && data.attachments) {
        setAttachments(data.attachments);
      }
    } catch (err) {
      console.error('Failed fetching attachments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (topicId) {
      fetchAttachments();
    }
  }, [topicId]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('file', file);
      formData.append('topicId', topicId);
      if (subjectId) formData.append('subjectId', subjectId);
      if (chapterId) formData.append('chapterId', chapterId);

      const res = await fetch('/api/attachments', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (data.success && data.attachment) {
        setAttachments((prev) => [data.attachment, ...prev]);
      } else {
        alert(data.error || 'Failed to upload attachment.');
      }
    } catch (err) {
      console.error('Upload failed:', err);
      alert('Failed to upload file.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteConfirm = async () => {
    if (!fileToDelete) return;
    try {
      setIsDeleting(true);
      const res = await fetch(`/api/attachments?id=${encodeURIComponent(fileToDelete.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        setAttachments((prev) => prev.filter((item) => item.id !== fileToDelete.id));
      }
    } catch (err) {
      console.error('Failed to delete attachment:', err);
    } finally {
      setIsDeleting(false);
      setFileToDelete(null);
    }
  };

  // Filter attachments based on search query and category tab
  const filteredAttachments = attachments.filter((file) => {
    const matchesSearch = file.file_name.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;

    if (categoryFilter === 'All') return true;
    return getFileCategory(file.file_name, file.file_type) === categoryFilter;
  });

  return (
    <div className={`w-full max-w-4xl border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-md space-y-6 ${surfaceClass}`}>
      {/* Top Title & Attach Button Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <Paperclip className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              Files & Attachments
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
              {attachments.length}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Store syllabus, question papers, PDFs, assignments, and slides for this topic.
          </p>
        </div>

        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold rounded-2xl shadow-sm transition-all shrink-0 cursor-pointer"
        >
          {uploading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Uploading...
            </>
          ) : (
            <>
              <Paperclip className="w-4 h-4" /> Attach File
            </>
          )}
        </button>

        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search files..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filter Category Chips */}
        <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {(['All', 'PDF', 'Documents', 'Images', 'Spreadsheets', 'Other'] as CategoryFilter[]).map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                categoryFilter === cat
                  ? 'bg-indigo-600 text-white font-semibold shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* File List Grid */}
      {loading ? (
        <div className="py-12 flex items-center justify-center text-slate-400 gap-2 text-xs">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading attachments...
        </div>
      ) : filteredAttachments.length === 0 ? (
        <div className="py-10 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <Paperclip className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            {searchQuery || categoryFilter !== 'All'
              ? 'No matching files found'
              : 'No files attached yet'}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Attach PDFs, question papers, notes, or spreadsheets for quick reference.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filteredAttachments.map((file) => {
            const category = getFileCategory(file.file_name, file.file_type);
            const isPreviewableable = category === 'Images' || category === 'PDF';

            return (
              <div
                key={file.id}
                className="group relative flex items-center justify-between p-3.5 bg-slate-50/80 dark:bg-slate-800/50 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-700/60 rounded-2xl transition-all shadow-xs"
              >
                <div className="flex items-center gap-3 min-w-0 pr-2">
                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-700/60 shrink-0 shadow-2xs">
                    {getFileIcon(file.file_name, file.file_type)}
                  </div>

                  <div className="min-w-0">
                    <h4
                      className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors"
                      title={file.file_name}
                    >
                      {file.file_name}
                    </h4>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                      <span className="uppercase font-mono font-semibold tracking-wider text-[10px] text-indigo-600 dark:text-indigo-400">
                        {file.file_name.split('.').pop() || 'FILE'}
                      </span>
                      <span>•</span>
                      <span>{formatFileSize(file.file_size)}</span>
                    </div>
                  </div>
                </div>

                {/* Actions Button Row */}
                <div className="flex items-center gap-1 shrink-0">
                  {isPreviewableable && (
                    <button
                      onClick={() => setPreviewFile(file)}
                      className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-200/60 dark:hover:bg-slate-700 rounded-lg transition-all"
                      title="Open / Preview"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  )}

                  <a
                    href={file.url}
                    download={file.file_name}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-200/60 dark:hover:bg-slate-700 rounded-lg transition-all"
                    title="Download File"
                  >
                    <Download className="w-4 h-4" />
                  </a>

                  <button
                    onClick={() => setFileToDelete(file)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg transition-all"
                    title="Delete File"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {fileToDelete && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Delete file?
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Are you sure you want to delete &quot;<span className="font-semibold text-slate-900 dark:text-slate-100">{fileToDelete.file_name}</span>&quot;? This cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setFileToDelete(null)}
                className="px-4 py-2 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteConfirm}
                disabled={isDeleting}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow-xs flex items-center gap-1.5"
              >
                {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Lightbox Modal */}
      {previewFile && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex flex-col items-center justify-center p-4">
          <div className="w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2 min-w-0 pr-4">
                {getFileIcon(previewFile.file_name, previewFile.file_type)}
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  {previewFile.file_name}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewFile.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 text-xs font-semibold flex items-center gap-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open Tab
                </a>
                <button
                  onClick={() => setPreviewFile(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-slate-950/10 dark:bg-slate-950/40">
              {getFileCategory(previewFile.file_name, previewFile.file_type) === 'Images' ? (
                <img
                  src={previewFile.url}
                  alt={previewFile.file_name}
                  className="max-w-full max-h-[70vh] object-contain rounded-xl shadow-md"
                />
              ) : (
                <iframe
                  src={previewFile.url}
                  title={previewFile.file_name}
                  className="w-full h-[70vh] rounded-xl border border-slate-200 dark:border-slate-800"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
