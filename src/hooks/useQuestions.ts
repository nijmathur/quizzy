import { useEffect, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type { Question } from '../types';
import { isQuestion, loadBuiltIn, SUBJECT_IDS, type Subject } from '../data/bank';
import { mergeChanges, normalizeImport, type ImportResult } from '../changesCsv';
import { writeStorage } from '../storage';

/**
 * Built-in questions are NOT kept in browser storage. They are loaded from the site (one file per subject)
 * every visit, so corrections and new questions reach everyone automatically. Browser storage only keeps
 * the user's own changes:
 *  - custom:  questions they added (or built-in ones they moved to another subject)
 *  - edited:  their edited copy of a built-in question, by id
 *  - deleted: ids of built-in questions they deleted
 */
export const CHANGES_KEY = 'quiz_user_questions';
// Old storage from before this change: the whole bank was copied into the browser.
const LEGACY_QUESTIONS_KEY = 'quiz_questions';
const LEGACY_VERSION_KEY = 'quiz_seed_version';

export type UserChanges = { custom: Question[]; edited: Record<string, Question>; deleted: string[] };
const NO_CHANGES: UserChanges = { custom: [], edited: {}, deleted: [] };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parseChanges(raw: unknown): UserChanges {
  if (typeof raw !== 'object' || raw === null) return NO_CHANGES;
  const r = raw as Partial<Record<keyof UserChanges, unknown>>;
  const custom = Array.isArray(r.custom) ? r.custom.filter(isQuestion) : [];
  const edited: Record<string, Question> = {};
  if (typeof r.edited === 'object' && r.edited !== null && !Array.isArray(r.edited)) {
    for (const [id, q] of Object.entries(r.edited)) if (isQuestion(q)) edited[id] = q;
  }
  const deleted = Array.isArray(r.deleted) ? r.deleted.filter((id): id is string => typeof id === 'string') : [];
  return { custom, edited, deleted };
}

/** One-time move from the old storage format: keep only what the user added or edited, then free the space. */
function migrateLegacy(): UserChanges | null {
  const stored = localStorage.getItem(LEGACY_QUESTIONS_KEY);
  if (stored === null) return null;
  let changes = NO_CHANGES;
  try {
    const parsed: unknown = JSON.parse(stored);
    if (Array.isArray(parsed)) {
      const list = parsed.filter(isQuestion);
      const strip = (q: Question): Question => {
        const copy = { ...q } as Question & { userEdited?: boolean };
        delete copy.userEdited;
        return copy;
      };
      changes = {
        custom: list.filter(q => UUID_RE.test(q.id)).map(strip),
        edited: Object.fromEntries(
          list.filter(q => !UUID_RE.test(q.id) && (q as { userEdited?: boolean }).userEdited).map(q => [q.id, strip(q)]),
        ),
        deleted: [],
      };
    }
  } catch {
    // corrupt old data: nothing worth keeping
  }
  localStorage.removeItem(LEGACY_QUESTIONS_KEY);
  localStorage.removeItem(LEGACY_VERSION_KEY);
  return changes;
}

function readChanges(): UserChanges {
  try {
    const migrated = migrateLegacy();
    if (migrated) {
      writeChanges(migrated);
      return migrated;
    }
    const stored = localStorage.getItem(CHANGES_KEY);
    return stored ? parseChanges(JSON.parse(stored)) : NO_CHANGES;
  } catch {
    return NO_CHANGES; // storage unavailable or corrupt: built-in questions still work
  }
}

function writeChanges(changes: UserChanges) {
  // If storage is full or unavailable, changes last for this visit only and the page shows a warning.
  writeStorage(CHANGES_KEY, JSON.stringify(changes));
}

export function mergeQuestions(builtIn: Question[], changes: UserChanges, scope: Subject | 'all'): Question[] {
  const deleted = new Set(changes.deleted);
  const inScope = (q: Question) => scope === 'all' || q.subject === scope;
  const base = builtIn.filter(q => !deleted.has(q.id)).map(q => changes.edited[q.id] ?? q);
  return [...base, ...changes.custom].filter(inScope);
}

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

/**
 * Questions for one subject, or for all subjects ('all', used by Admin). Built-in questions load
 * asynchronously, so check `status` before relying on `questions`.
 */
export function useQuestions(scope?: Subject | 'all') {
  const [changes, setChanges] = useState<UserChanges>(readChanges);
  const [loaded, setLoaded] = useState<{ scope: Subject | 'all'; questions: Question[] } | null>(null);
  const [failedScope, setFailedScope] = useState<Subject | 'all' | null>(null);

  useEffect(() => {
    if (!scope) return;
    let active = true;
    const subjects = scope === 'all' ? SUBJECT_IDS : [scope];
    Promise.all(subjects.map(loadBuiltIn)).then(
      lists => { if (active) setLoaded({ scope, questions: lists.flat() }); },
      () => { if (active) setFailedScope(scope); },
    );
    return () => { active = false; };
  }, [scope]);

  useEffect(() => {
    writeChanges(changes);
  }, [changes]);

  const ready = !!scope && loaded?.scope === scope;
  const status: LoadStatus = !scope ? 'idle' : ready ? 'ready' : failedScope === scope ? 'error' : 'loading';
  const builtIn = ready ? loaded.questions : [];
  const questions = ready ? mergeQuestions(builtIn, changes, scope) : [];

  function addQuestion(q: Omit<Question, 'id'>) {
    setChanges(c => ({ ...c, custom: [...c.custom, { ...q, id: uuidv4() }] }));
  }

  function updateQuestion(id: string, updates: Partial<Omit<Question, 'id'>>) {
    setChanges(c => {
      if (c.custom.some(q => q.id === id)) {
        return { ...c, custom: c.custom.map(q => (q.id === id ? { ...q, ...updates } : q)) };
      }
      const original = builtIn.find(q => q.id === id);
      if (!original) return c;
      const updated = { ...(c.edited[id] ?? original), ...updates };
      if (updated.subject !== original.subject) {
        // Moving a built-in question to another subject: hide the original and keep the user's copy.
        const edited = { ...c.edited };
        delete edited[id];
        return { custom: [...c.custom, updated], edited, deleted: [...new Set([...c.deleted, id])] };
      }
      return { ...c, edited: { ...c.edited, [id]: updated } };
    });
  }

  function deleteQuestion(id: string) {
    setChanges(c => {
      if (c.custom.some(q => q.id === id)) return { ...c, custom: c.custom.filter(q => q.id !== id) };
      const edited = { ...c.edited };
      delete edited[id];
      return { ...c, edited, deleted: [...new Set([...c.deleted, id])] };
    });
  }

  /** Adds changes read from an imported file to the user's current changes. */
  function importChanges(incoming: UserChanges): ImportResult {
    const result = normalizeImport(incoming, changes, builtIn);
    setChanges(c => mergeChanges(c, result.changes));
    return result;
  }

  function resetToDefaults() {
    setChanges(NO_CHANGES);
  }

  function getTopics(subject: string, level: string): string[] {
    return [...new Set(questions.filter(q => q.subject === subject && q.level === level).map(q => q.topic))];
  }

  function getByTopic(subject: string, level: string, topic: string): Question[] {
    return questions.filter(q => q.subject === subject && q.level === level && q.topic === topic);
  }

  return { status, questions, changes, addQuestion, updateQuestion, deleteQuestion, importChanges, resetToDefaults, getTopics, getByTopic };
}
