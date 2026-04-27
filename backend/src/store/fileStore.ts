import fs from 'fs';
import path from 'path';

const DB_PATH = path.join(__dirname, '../../../data/files.json');

export interface FileRecord {
  _id: string;
  userId: string;
  pdfName: string;
  audioUrl: string;
  language: string;
  voice: string;
  textPreview: string;
  summary?: string;
  createdAt: string;
}

function ensureDB() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(DB_PATH)) fs.writeFileSync(DB_PATH, '[]', 'utf-8');
}

function readAll(): FileRecord[] {
  ensureDB();
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
}

function writeAll(records: FileRecord[]) {
  ensureDB();
  fs.writeFileSync(DB_PATH, JSON.stringify(records, null, 2), 'utf-8');
}

export function saveFile(record: Omit<FileRecord, '_id' | 'createdAt'>): FileRecord {
  const records = readAll();
  const newRecord: FileRecord = {
    ...record,
    _id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    createdAt: new Date().toISOString(),
  };
  records.unshift(newRecord);
  writeAll(records);
  return newRecord;
}

export function getFilesByUser(userId: string): FileRecord[] {
  return readAll().filter(r => r.userId === userId);
}

export function deleteFileById(id: string, userId: string): FileRecord | null {
  const records = readAll();
  const idx = records.findIndex(r => r._id === id && r.userId === userId);
  if (idx === -1) return null;
  const [deleted] = records.splice(idx, 1);
  writeAll(records);
  return deleted;
}
