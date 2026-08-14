export interface Profile {
  id: string;
  email: string;
  display_name: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Subject {
  id: string;
  user_id: string;
  name: string;
  icon: string;
  color: string;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface Chapter {
  id: string;
  subject_id: string;
  user_id: string;
  name: string;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface Topic {
  id: string;
  chapter_id: string;
  subject_id: string;
  user_id: string;
  name: string;
  position: number;
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
}

export interface TopicDocument {
  id: string;
  topic_id: string;
  user_id: string;
  content: string;
  word_count: number;
  created_at: string;
  updated_at: string;
}

export type RepeatType = 'none' | 'daily' | 'weekly' | 'monthly';

export interface Reminder {
  id: string;
  user_id: string;
  title: string;
  description?: string | null;
  reminder_date: string; // YYYY-MM-DD
  reminder_time?: string | null; // HH:MM
  repeat_type: RepeatType;
  subject_id?: string | null;
  chapter_id?: string | null;
  topic_id?: string | null;
  completed: boolean;
  created_at: string;
  updated_at: string;
}

export type SessionType = 'focus' | 'short_break' | 'long_break';

export interface StudySession {
  id: string;
  user_id: string;
  subject_id?: string | null;
  chapter_id?: string | null;
  topic_id?: string | null;
  started_at: string;
  ended_at: string;
  duration_minutes: number;
  session_type: SessionType;
  completed: boolean;
  created_at: string;
}

export interface TrackerStats {
  todayMinutes: number;
  weekMinutes: number;
  totalSessions: number;
  currentStreak: number;
  topicsStudiedCount: number;
  subjectsStudiedCount: number;
}

export type ThemeMode = 'light' | 'dark' | 'system';
export type BackgroundType = 'default' | 'custom';
export type SidebarStyle = 'solid' | 'glass' | 'transparent' | 'auto';
export type ContentStyle = 'solid' | 'glass' | 'transparent';
export type EditorWidth = 'narrow' | 'comfortable' | 'wide';
export type FontFamily = 'inter' | 'system' | 'serif' | 'mono';
export type FontSize = 'small' | 'medium' | 'large';
export type BorderRadius = 'sharp' | 'medium' | 'rounded';

export interface UserSettings {
  id: string;
  user_id: string;
  theme_mode: ThemeMode;
  background_type: BackgroundType;
  background_image: string;
  background_overlay: number; // 0 to 1
  background_blur: number; // 0 to 20
  background_opacity: number; // 0 to 1
  accent_color: string;
  sidebar_style: SidebarStyle;
  content_style: ContentStyle;
  editor_width: EditorWidth;
  font_family: FontFamily;
  font_size: FontSize;
  border_radius: BorderRadius;
  editor_opacity: number;
  focus_duration?: number;
  short_break_duration?: number;
  long_break_duration?: number;
  created_at: string;
  updated_at: string;
}

export interface BreadcrumbPath {
  subject?: Subject;
  chapter?: Chapter;
  topic?: Topic;
}

export interface SearchResult {
  topic: Topic;
  chapter: Chapter;
  subject: Subject;
  snippet?: string;
}

export interface BackupData {
  version: number;
  exportedAt: string;
  subjects: Subject[];
  chapters: Chapter[];
  topics: Topic[];
  documents: TopicDocument[];
  reminders?: Reminder[];
  study_sessions?: StudySession[];
  settings?: UserSettings | null;
}

export interface Attachment {
  id: string;
  user_id: string;
  subject_id?: string | null;
  chapter_id?: string | null;
  topic_id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  storage_path: string;
  url: string;
  created_at: string;
  updated_at: string;
}

export type StickyNoteColor = 'yellow' | 'blue' | 'green' | 'pink' | 'purple' | 'slate';

export interface StickyNote {
  id: string;
  user_id: string;
  subject_id?: string | null;
  chapter_id?: string | null;
  topic_id?: string | null;
  title?: string | null;
  content: string;
  color: StickyNoteColor;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
}

