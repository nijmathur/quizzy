import { useState, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type { Question } from '../types';
import { seedQuestions as rawSeedQuestions } from '../data/seedQuestions';

const STORAGE_KEY = 'quiz_questions';
export const SEED_VERSION_KEY = 'quiz_seed_version';

/**
 * Bump this whenever EXISTING seed questions are corrected, changed or removed
 * in src/data/*. Returning users only receive brand-new seed ids automatically;
 * a version bump makes loadQuestions() re-sync stored seed questions with the
 * current source (see syncWithSeed). Adding new questions does not require a bump.
 */
export const SEED_VERSION = 4; // history: 1 = initial sync logic; 2 = fixed 19 duplicate-option questions; 3 = fixed 40 questions; 4 = removed 600 questions whose reuse rights could not be confirmed

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isQuestion(q: unknown): q is Question {
  return typeof q === 'object' && q !== null && typeof (q as Question).id === 'string';
}

// Defensive: drop holes/null/undefined from the bundled data (a stray `,,` in a data
// file once put `undefined` in here and crashed the app on load).
const seedQuestions: Question[] = rawSeedQuestions.filter(isQuestion);

function readStoredQuestions(): Question[] | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed.filter(isQuestion) : null;
  } catch {
    return null; // corrupted storage - fall back to the seed bank
  }
}

function readSeedVersion(): number {
  try {
    return Number(localStorage.getItem(SEED_VERSION_KEY)) || 0;
  } catch {
    return 0;
  }
}

function writeSeedVersion() {
  try {
    localStorage.setItem(SEED_VERSION_KEY, String(SEED_VERSION));
  } catch {
    // storage unavailable/full - the next load will simply re-run the sync
  }
}

/**
 * Re-sync stored questions with the current seed bank, keeping user work:
 *  - user-created questions (uuid ids) and seed questions edited in Admin
 *    (`userEdited`) are kept untouched;
 *  - other seed questions are replaced by the current source version, or dropped
 *    if they no longer exist in the source;
 *  - seed questions that are not stored yet are appended.
 */
function syncWithSeed(stored: Question[]): Question[] {
  const seedById = new Map(seedQuestions.map(q => [q.id, q]));
  const kept: Question[] = [];
  for (const q of stored) {
    if (q.userEdited || UUID_RE.test(q.id)) {
      kept.push(q);
    } else {
      const fresh = seedById.get(q.id);
      if (fresh) kept.push(fresh);
    }
  }
  const keptIds = new Set(kept.map(q => q.id));
  return [...kept, ...seedQuestions.filter(q => !keptIds.has(q.id))];
}

function loadQuestions(): Question[] {
  const stored = readStoredQuestions();
  if (!stored) {
    saveQuestions(seedQuestions);
    writeSeedVersion();
    return seedQuestions;
  }
  if (readSeedVersion() < SEED_VERSION) {
    const synced = syncWithSeed(stored);
    saveQuestions(synced);
    writeSeedVersion();
    return synced;
  }
  // Same seed version: only append seed questions the user doesn't have yet.
  const storedIds = new Set(stored.map(q => q.id));
  const newSeedQuestions = seedQuestions.filter(q => !storedIds.has(q.id));
  if (newSeedQuestions.length > 0) {
    const merged = [...stored, ...newSeedQuestions];
    saveQuestions(merged);
    return merged;
  }
  return stored;
}

function saveQuestions(questions: Question[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(questions));
  } catch {
    // QuotaExceededError etc. - keep working in memory for this session
  }
}

export function useQuestions() {
  const [questions, setQuestions] = useState<Question[]>(loadQuestions);

  useEffect(() => {
    saveQuestions(questions);
  }, [questions]);

  function addQuestion(q: Omit<Question, 'id'>) {
    setQuestions(prev => [...prev, { ...q, id: uuidv4() }]);
  }

  function updateQuestion(id: string, updates: Partial<Omit<Question, 'id'>>) {
    setQuestions(prev =>
      prev.map(q => (q.id === id ? { ...q, ...updates, userEdited: true } : q))
    );
  }

  function deleteQuestion(id: string) {
    setQuestions(prev => prev.filter(q => q.id !== id));
  }

  function resetToDefaults() {
    writeSeedVersion();
    setQuestions(seedQuestions);
  }

  function getTopics(subject: string, level: string): string[] {
    return [...new Set(
      questions
        .filter(q => q.subject === subject && q.level === level)
        .map(q => q.topic)
    )];
  }

  function getByTopic(subject: string, level: string, topic: string): Question[] {
    return questions.filter(
      q => q.subject === subject && q.level === level && q.topic === topic
    );
  }

  return { questions, addQuestion, updateQuestion, deleteQuestion, resetToDefaults, getTopics, getByTopic };
}
