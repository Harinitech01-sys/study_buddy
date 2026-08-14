import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Subject, Chapter, Topic, TopicDocument, Reminder, StudySession, Attachment, StickyNote, StickyNoteColor } from '@/types/index';


const DATA_DIR = path.join(process.cwd(), 'data');

function ensureDataDir() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  } catch {
    // Catch EROFS in serverless environment
  }
}

function readJsonFile<T>(filename: string, defaultValue: T): T {
  try {
    ensureDataDir();
    const filePath = path.join(DATA_DIR, filename);
    if (!fs.existsSync(filePath)) {
      try {
        fs.writeFileSync(filePath, JSON.stringify(defaultValue, null, 2), 'utf-8');
      } catch {
        // ignore EROFS write failure
      }
      return defaultValue;
    }
    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(content || JSON.stringify(defaultValue));
  } catch (err) {
    return defaultValue;
  }
}

function writeJsonFile<T>(filename: string, data: T) {
  try {
    ensureDataDir();
    const filePath = path.join(DATA_DIR, filename);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    // Catch EROFS in serverless environment
  }
}

// === SUBJECTS ===
export function getLocalSubjects(userId: string): Subject[] {
  const all = readJsonFile<Subject[]>('subjects.json', []);
  return all.filter((s) => s.user_id === userId).sort((a, b) => a.position - b.position);
}

export function getLocalSubjectById(userId: string, id: string): Subject | null {
  const all = readJsonFile<Subject[]>('subjects.json', []);
  return all.find((s) => s.id === id && s.user_id === userId) || null;
}

export function saveLocalSubject(userId: string, name: string, icon = '📚', color = '#4F46E5'): Subject {
  const all = readJsonFile<Subject[]>('subjects.json', []);
  const userSubs = all.filter((s) => s.user_id === userId);
  const now = new Date().toISOString();
  const newSubject: Subject = {
    id: crypto.randomUUID(),
    user_id: userId,
    name: name.trim(),
    icon,
    color,
    position: userSubs.length,
    created_at: now,
    updated_at: now,
  };
  all.push(newSubject);
  writeJsonFile('subjects.json', all);
  return newSubject;
}

// === CHAPTERS ===
export function getLocalChapters(userId: string, subjectId?: string): Chapter[] {
  const all = readJsonFile<Chapter[]>('chapters.json', []);
  let filtered = all.filter((c) => c.user_id === userId);
  if (subjectId) {
    filtered = filtered.filter((c) => c.subject_id === subjectId);
  }
  return filtered.sort((a, b) => a.position - b.position);
}

export function getLocalChapterById(userId: string, id: string): Chapter | null {
  const all = readJsonFile<Chapter[]>('chapters.json', []);
  return all.find((c) => c.id === id && c.user_id === userId) || null;
}

export function saveLocalChapter(userId: string, subjectId: string, name: string): Chapter {
  const all = readJsonFile<Chapter[]>('chapters.json', []);
  const now = new Date().toISOString();
  const newChapter: Chapter = {
    id: crypto.randomUUID(),
    user_id: userId,
    subject_id: subjectId,
    name: name.trim(),
    position: all.filter((c) => c.subject_id === subjectId).length,
    created_at: now,
    updated_at: now,
  };
  all.push(newChapter);
  writeJsonFile('chapters.json', all);
  return newChapter;
}

// === TOPICS ===
export function getLocalTopics(userId: string, chapterId?: string): Topic[] {
  const all = readJsonFile<Topic[]>('topics.json', []);
  let filtered = all.filter((t) => t.user_id === userId);
  if (chapterId) {
    filtered = filtered.filter((t) => t.chapter_id === chapterId);
  }
  return filtered.sort((a, b) => a.position - b.position);
}

export function getLocalTopicById(userId: string, id: string): Topic | null {
  const all = readJsonFile<Topic[]>('topics.json', []);
  return all.find((t) => t.id === id && t.user_id === userId) || null;
}

export function saveLocalTopic(userId: string, subjectId: string, chapterId: string, name: string): Topic {
  const all = readJsonFile<Topic[]>('topics.json', []);
  const now = new Date().toISOString();
  const newTopic: Topic = {
    id: crypto.randomUUID(),
    user_id: userId,
    subject_id: subjectId,
    chapter_id: chapterId,
    name: name.trim(),
    position: all.filter((t) => t.chapter_id === chapterId).length,
    is_favorite: false,
    created_at: now,
    updated_at: now,
  };
  all.push(newTopic);
  writeJsonFile('topics.json', all);
  return newTopic;
}

// === DOCUMENTS / NOTES ===
export function getLocalDocument(topicId: string, userId: string): TopicDocument | null {
  const all = readJsonFile<TopicDocument[]>('documents.json', []);
  return all.find((d) => d.topic_id === topicId && d.user_id === userId) || null;
}

export function saveLocalDocument(topicId: string, userId: string, content: string): TopicDocument {
  const all = readJsonFile<TopicDocument[]>('documents.json', []);
  const now = new Date().toISOString();
  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  const existingIndex = all.findIndex((d) => d.topic_id === topicId && d.user_id === userId);
  if (existingIndex >= 0) {
    all[existingIndex] = {
      ...all[existingIndex],
      content,
      word_count: wordCount,
      updated_at: now,
    };
    writeJsonFile('documents.json', all);
    return all[existingIndex];
  }

  const newDoc: TopicDocument = {
    id: crypto.randomUUID(),
    topic_id: topicId,
    user_id: userId,
    content,
    word_count: wordCount,
    created_at: now,
    updated_at: now,
  };
  all.push(newDoc);
  writeJsonFile('documents.json', all);
  return newDoc;
}

// === REMINDERS ===
export function getLocalReminders(userId: string): Reminder[] {
  const all = readJsonFile<Reminder[]>('reminders.json', []);
  return all.filter((r) => r.user_id === userId).sort((a, b) => a.reminder_date.localeCompare(b.reminder_date));
}

export function saveLocalReminder(userId: string, data: Partial<Reminder>): Reminder {
  const all = readJsonFile<Reminder[]>('reminders.json', []);
  const now = new Date().toISOString();
  const newReminder: Reminder = {
    id: crypto.randomUUID(),
    user_id: userId,
    title: data.title || 'Untitled Reminder',
    description: data.description || null,
    reminder_date: data.reminder_date || new Date().toISOString().split('T')[0],
    reminder_time: data.reminder_time || null,
    repeat_type: data.repeat_type || 'none',
    subject_id: data.subject_id || null,
    chapter_id: data.chapter_id || null,
    topic_id: data.topic_id || null,
    completed: false,
    created_at: now,
    updated_at: now,
  };
  all.push(newReminder);
  writeJsonFile('reminders.json', all);
  return newReminder;
}

// === STUDY SESSIONS ===
export function getLocalStudySessions(userId: string): StudySession[] {
  const all = readJsonFile<StudySession[]>('study_sessions.json', []);
  return all.filter((s) => s.user_id === userId).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function saveLocalStudySession(userId: string, durationMinutes: number, sessionType: 'focus' | 'short_break' | 'long_break' = 'focus'): StudySession {
  const all = readJsonFile<StudySession[]>('study_sessions.json', []);
  const now = new Date().toISOString();
  const newSession: StudySession = {
    id: crypto.randomUUID(),
    user_id: userId,
    started_at: new Date(Date.now() - durationMinutes * 60 * 1000).toISOString(),
    ended_at: now,
    duration_minutes: durationMinutes,
    session_type: sessionType,
    completed: true,
    created_at: now,
  };
  all.push(newSession);
  writeJsonFile('study_sessions.json', all);
  return newSession;
}

// === DELETE FUNCTIONS (CASCADING) ===
export function deleteLocalTopic(userId: string, topicId: string): boolean {
  const allTopics = readJsonFile<Topic[]>('topics.json', []);
  const filteredTopics = allTopics.filter((t) => !(t.id === topicId && t.user_id === userId));
  writeJsonFile('topics.json', filteredTopics);

  // Delete associated document in documents.json and notes.json
  const allDocs = readJsonFile<TopicDocument[]>('documents.json', []);
  const filteredDocs = allDocs.filter((d) => !(d.topic_id === topicId && d.user_id === userId));
  writeJsonFile('documents.json', filteredDocs);

  const allNotes = readJsonFile<any[]>('notes.json', []);
  const filteredNotes = allNotes.filter((n) => !(n.topic_id === topicId && n.user_id === userId));
  writeJsonFile('notes.json', filteredNotes);

  return true;
}

export function deleteLocalChapter(userId: string, chapterId: string): boolean {
  const allChapters = readJsonFile<Chapter[]>('chapters.json', []);
  const filteredChapters = allChapters.filter((c) => !(c.id === chapterId && c.user_id === userId));
  writeJsonFile('chapters.json', filteredChapters);

  // Find topics under this chapter to cascade
  const allTopics = readJsonFile<Topic[]>('topics.json', []);
  const topicsToDelete = allTopics.filter((t) => t.chapter_id === chapterId && t.user_id === userId);

  topicsToDelete.forEach((t) => {
    deleteLocalTopic(userId, t.id);
  });

  return true;
}

export function deleteLocalSubject(userId: string, subjectId: string): boolean {
  const allSubjects = readJsonFile<Subject[]>('subjects.json', []);
  const filteredSubjects = allSubjects.filter((s) => !(s.id === subjectId && s.user_id === userId));
  writeJsonFile('subjects.json', filteredSubjects);

  // Find chapters under this subject to cascade
  const allChapters = readJsonFile<Chapter[]>('chapters.json', []);
  const chaptersToDelete = allChapters.filter((c) => c.subject_id === subjectId && c.user_id === userId);

  chaptersToDelete.forEach((c) => {
    deleteLocalChapter(userId, c.id);
  });

  return true;
}

// === ATTACHMENTS ===
export function getLocalAttachments(userId: string, topicId?: string): Attachment[] {
  const all = readJsonFile<Attachment[]>('attachments.json', []);
  let filtered = all.filter((a) => a.user_id === userId);
  if (topicId) {
    filtered = filtered.filter((a) => a.topic_id === topicId);
  }
  return filtered.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function saveLocalAttachment(data: {
  user_id: string;
  topic_id: string;
  subject_id?: string | null;
  chapter_id?: string | null;
  file_name: string;
  file_type: string;
  file_size: number;
  storage_path: string;
  url: string;
}): Attachment {
  const all = readJsonFile<Attachment[]>('attachments.json', []);
  const now = new Date().toISOString();
  const newAttachment: Attachment = {
    id: crypto.randomUUID(),
    user_id: data.user_id,
    subject_id: data.subject_id || null,
    chapter_id: data.chapter_id || null,
    topic_id: data.topic_id,
    file_name: data.file_name,
    file_type: data.file_type,
    file_size: data.file_size,
    storage_path: data.storage_path,
    url: data.url,
    created_at: now,
    updated_at: now,
  };
  all.push(newAttachment);
  writeJsonFile('attachments.json', all);
  return newAttachment;
}

export function deleteLocalAttachment(userId: string, attachmentId: string): Attachment | null {
  const all = readJsonFile<Attachment[]>('attachments.json', []);
  const target = all.find((a) => a.id === attachmentId && a.user_id === userId);
  if (!target) return null;

  const filtered = all.filter((a) => !(a.id === attachmentId && a.user_id === userId));
  writeJsonFile('attachments.json', filtered);
  return target;
}

// === STICKY NOTES ===
export function getLocalStickyNotes(userId: string, topicId?: string): StickyNote[] {
  const all = readJsonFile<StickyNote[]>('sticky_notes.json', []);
  const userNotes = all.filter((n) => n.user_id === userId);
  
  if (topicId) {
    // Return both global notes (topic_id is null/empty) and topic-specific notes
    return userNotes.filter((n) => !n.topic_id || n.topic_id === topicId);
  }
  
  return userNotes;
}

export function saveLocalStickyNote(userId: string, data: {
  id?: string;
  topic_id?: string | null;
  subject_id?: string | null;
  chapter_id?: string | null;
  title?: string | null;
  content: string;
  color?: StickyNoteColor;
  is_pinned?: boolean;
}): StickyNote {
  const all = readJsonFile<StickyNote[]>('sticky_notes.json', []);
  const now = new Date().toISOString();

  if (data.id) {
    const existingIndex = all.findIndex((n) => n.id === data.id && n.user_id === userId);
    if (existingIndex >= 0) {
      all[existingIndex] = {
        ...all[existingIndex],
        title: data.title !== undefined ? data.title : all[existingIndex].title,
        content: data.content !== undefined ? data.content : all[existingIndex].content,
        color: data.color || all[existingIndex].color,
        is_pinned: data.is_pinned !== undefined ? data.is_pinned : all[existingIndex].is_pinned,
        updated_at: now,
      };
      writeJsonFile('sticky_notes.json', all);
      return all[existingIndex];
    }
  }

  const newNote: StickyNote = {
    id: crypto.randomUUID(),
    user_id: userId,
    topic_id: data.topic_id || null,
    subject_id: data.subject_id || null,
    chapter_id: data.chapter_id || null,
    title: data.title || null,
    content: data.content || '',
    color: data.color || 'yellow',
    is_pinned: data.is_pinned || false,
    created_at: now,
    updated_at: now,
  };

  all.push(newNote);
  writeJsonFile('sticky_notes.json', all);
  return newNote;
}

export function deleteLocalStickyNote(userId: string, noteId: string): boolean {
  const all = readJsonFile<StickyNote[]>('sticky_notes.json', []);
  const filtered = all.filter((n) => !(n.id === noteId && n.user_id === userId));
  writeJsonFile('sticky_notes.json', filtered);
  return true;
}


