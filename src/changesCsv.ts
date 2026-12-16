import { v4 as uuidv4 } from 'uuid';
import { isSubject } from './data/bank';
import type { UserChanges } from './hooks/useQuestions';
import type { Question } from './types';

/**
 * Export and import of the user's own changes as a CSV file that opens in any spreadsheet.
 * One row per change. The "change" column says what the row is:
 *  - added:   a question the user added (a blank id gets a new one)
 *  - edited:  the user's edited copy of a built-in question
 *  - deleted: a built-in question the user deleted (only the id is needed)
 */
export const CSV_COLUMNS = [
  'change', 'id', 'subject', 'level', 'gradeRange', 'topic', 'question',
  'optionA', 'optionB', 'optionC', 'optionD', 'correctAnswer', 'explanation',
] as const;

export const MAX_CSV_BYTES = 2 * 1024 * 1024;
export const MAX_CSV_ROWS = 5000;

const FORMULA_START = /^[=+\-@\t\r]/;

/** Spreadsheets run text that starts with = + - @ as a formula. A leading apostrophe stops that. */
function guardFormula(value: string): string {
  return FORMULA_START.test(value) ? `'${value}` : value;
}
function unguardFormula(value: string): string {
  return value.startsWith("'") && FORMULA_START.test(value.slice(1)) ? value.slice(1) : value;
}

function csvCell(value: string): string {
  const text = guardFormula(value);
  return /[",\r\n]|^\s|\s$/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function changesToCsv(changes: UserChanges): string {
  const rows: string[][] = [[...CSV_COLUMNS]];
  const questionRow = (change: string, q: Question) => [
    change, q.id, q.subject, q.level, q.gradeRange, q.topic, q.question,
    q.options[0] ?? '', q.options[1] ?? '', q.options[2] ?? '', q.options[3] ?? '',
    'ABCD'[q.correctIndex] ?? 'A', q.explanation,
  ];
  for (const q of changes.custom) rows.push(questionRow('added', q));
  for (const q of Object.values(changes.edited)) rows.push(questionRow('edited', q));
  for (const id of changes.deleted) rows.push(['deleted', id, '', '', '', '', '', '', '', '', '', '', '']);
  // A byte order mark and CRLF line ends make Excel read the file as UTF-8 and split rows correctly.
  return '\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** Splits CSV text into rows of cells. Handles quoted cells, doubled quotes and line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else cell += ch;
    } else if (ch === '"' && cell === '') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell); cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      rows.push(row); row = [];
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length > 0) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim() !== ''));
}

export type SkippedRow = { row: number; reason: string };
export type ParsedImport = { changes: UserChanges; skipped: SkippedRow[]; error?: string };

const EMPTY: UserChanges = { custom: [], edited: {}, deleted: [] };

export function csvToChanges(text: string, newId: () => string = uuidv4): ParsedImport {
  if (text.length > MAX_CSV_BYTES) return { changes: EMPTY, skipped: [], error: 'The file is too big (2 MB is the limit).' };
  const rows = parseCsv(text);
  if (rows.length === 0) return { changes: EMPTY, skipped: [], error: 'The file is empty.' };
  const header = rows[0].map(h => h.trim().toLowerCase());
  const col = (name: string) => header.indexOf(name.toLowerCase());
  const missing = CSV_COLUMNS.filter(name => col(name) < 0);
  if (missing.length) return { changes: EMPTY, skipped: [], error: `Columns missing: ${missing.join(', ')}.` };
  if (rows.length - 1 > MAX_CSV_ROWS) return { changes: EMPTY, skipped: [], error: `Too many rows (${MAX_CSV_ROWS} is the limit).` };

  const custom: Question[] = [];
  const edited: Record<string, Question> = {};
  const deleted: string[] = [];
  const skipped: SkippedRow[] = [];

  rows.slice(1).forEach((cells, i) => {
    const rowNumber = i + 2; // row 1 is the header
    const get = (name: string) => unguardFormula((cells[col(name)] ?? '').trim());
    const change = get('change').toLowerCase();
    const id = get('id');
    if (change === 'deleted') {
      if (id) deleted.push(id); else skipped.push({ row: rowNumber, reason: 'a deleted row needs an id' });
      return;
    }
    if (change !== '' && change !== 'added' && change !== 'edited') {
      skipped.push({ row: rowNumber, reason: `unknown change "${change}"` });
      return;
    }
    const subject = get('subject');
    const answer = get('correctAnswer').toUpperCase();
    const options = ['optionA', 'optionB', 'optionC', 'optionD'].map(get);
    const problem =
      !isSubject(subject) ? `unknown subject "${subject}"`
      : !get('level') || !get('gradeRange') || !get('topic') ? 'level, gradeRange and topic are required'
      : !get('question') || !get('explanation') ? 'question and explanation are required'
      : options.some(o => o === '') ? 'all four options are required'
      : new Set(options.map(o => o.toLowerCase())).size < 4 ? 'the four options must be different'
      : !['A', 'B', 'C', 'D'].includes(answer) ? 'correctAnswer must be A, B, C or D'
      : change === 'edited' && !id ? 'an edited row needs an id'
      : '';
    if (problem || !isSubject(subject)) {
      skipped.push({ row: rowNumber, reason: problem });
      return;
    }
    const q: Question = {
      id: id || newId(), subject, level: get('level'), gradeRange: get('gradeRange'), topic: get('topic'),
      question: get('question'), options, correctIndex: 'ABCD'.indexOf(answer), explanation: get('explanation'),
    };
    if (change === 'edited') edited[q.id] = q; else custom.push(q);
  });
  return { changes: { custom, edited, deleted }, skipped };
}

/** Adds the imported changes to the current ones. Nothing the user already has is thrown away unless the file overrides it. */
export function mergeChanges(current: UserChanges, incoming: UserChanges): UserChanges {
  const gone = new Set(incoming.deleted);
  const custom = new Map(current.custom.filter(q => !gone.has(q.id)).map(q => [q.id, q]));
  const edited: Record<string, Question> = {};
  for (const [id, q] of Object.entries(current.edited)) if (!gone.has(id)) edited[id] = q;
  for (const q of incoming.custom) custom.set(q.id, q);
  Object.assign(edited, incoming.edited);
  return { custom: [...custom.values()], edited, deleted: [...new Set([...current.deleted, ...incoming.deleted])] };
}

export type ImportResult = { changes: UserChanges; ignored: number };

/**
 * Makes imported rows fit how the app stores changes. A row marked "added" that uses a built-in question's id is
 * really an edit of that question. An "edited" row only makes sense for a built-in question or one the user added;
 * any other id is ignored and counted.
 */
export function normalizeImport(incoming: UserChanges, current: UserChanges, builtIn: Question[]): ImportResult {
  const original = new Map(builtIn.map(q => [q.id, q]));
  const customIds = new Set([...current.custom, ...incoming.custom].map(q => q.id));
  const custom: Question[] = [];
  const edited: Record<string, Question> = {};
  const deleted = [...incoming.deleted];
  let ignored = 0;
  for (const q of incoming.custom) {
    const base = original.get(q.id);
    if (!base) custom.push(q);
    else if (base.subject === q.subject) edited[q.id] = q;
    else { custom.push(q); deleted.push(q.id); } // moved to another subject: same rule as editing in Admin
  }
  for (const [id, q] of Object.entries(incoming.edited)) {
    if (original.has(id)) edited[id] = q;
    else if (customIds.has(id)) custom.push(q);
    else ignored++;
  }
  return { changes: { custom, edited, deleted }, ignored };
}

export function countChanges(c: UserChanges): number {
  return c.custom.length + Object.keys(c.edited).length + c.deleted.length;
}
