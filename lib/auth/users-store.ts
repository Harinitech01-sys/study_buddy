import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export interface LocalUser {
  id: string;
  email: string;
  password_hash: string;
  display_name: string;
  created_at: string;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

function ensureDataFile() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(USERS_FILE)) {
      fs.writeFileSync(USERS_FILE, JSON.stringify([]), 'utf-8');
    }
  } catch {
    // Catch EROFS safely in serverless environments
  }
}

export function getLocalUsers(): LocalUser[] {
  try {
    ensureDataFile();
    if (!fs.existsSync(USERS_FILE)) return [];
    const content = fs.readFileSync(USERS_FILE, 'utf-8');
    return JSON.parse(content || '[]');
  } catch {
    return [];
  }
}

export function saveLocalUser(user: Omit<LocalUser, 'id' | 'created_at'>): LocalUser {
  const users = getLocalUsers();

  const newUser: LocalUser = {
    id: crypto.randomUUID(),
    email: user.email.toLowerCase().trim(),
    password_hash: user.password_hash,
    display_name: user.display_name,
    created_at: new Date().toISOString(),
  };

  users.push(newUser);
  try {
    ensureDataFile();
    fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf-8');
  } catch {
    // Catch EROFS safely in serverless environments
  }
  return newUser;
}

export function findLocalUserByEmail(email: string): LocalUser | null {
  const users = getLocalUsers();
  const cleanEmail = email.toLowerCase().trim();
  return users.find((u) => u.email === cleanEmail) || null;
}
