import fs from 'fs';
import path from 'path';

export interface LocalNoteDoc {
  id: string;
  topic_id: string;
  user_id: string;
  content: string;
  word_count: number;
  created_at: string;
  updated_at: string;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const NOTES_FILE = path.join(DATA_DIR, 'notes.json');

function ensureNotesFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(NOTES_FILE)) {
    fs.writeFileSync(NOTES_FILE, JSON.stringify([]), 'utf-8');
  }
}

export function getLocalNotes(): LocalNoteDoc[] {
  try {
    ensureNotesFile();
    const content = fs.readFileSync(NOTES_FILE, 'utf-8');
    return JSON.parse(content || '[]');
  } catch {
    return [];
  }
}

export function getLocalNoteByTopic(topicId: string, userId: string): LocalNoteDoc | null {
  const notes = getLocalNotes();
  return notes.find((n) => n.topic_id === topicId && n.user_id === userId) || null;
}

export function saveLocalNote(topicId: string, userId: string, content: string, wordCount: number): LocalNoteDoc {
  ensureNotesFile();
  const notes = getLocalNotes();
  const existingIndex = notes.findIndex((n) => n.topic_id === topicId && n.user_id === userId);

  const now = new Date().toISOString();

  if (existingIndex >= 0) {
    notes[existingIndex].content = content;
    notes[existingIndex].word_count = wordCount;
    notes[existingIndex].updated_at = now;
    fs.writeFileSync(NOTES_FILE, JSON.stringify(notes, null, 2), 'utf-8');
    return notes[existingIndex];
  } else {
    const newDoc: LocalNoteDoc = {
      id: `note-${Date.now()}`,
      topic_id: topicId,
      user_id: userId,
      content,
      word_count: wordCount,
      created_at: now,
      updated_at: now,
    };
    notes.push(newDoc);
    fs.writeFileSync(NOTES_FILE, JSON.stringify(notes, null, 2), 'utf-8');
    return newDoc;
  }
}
