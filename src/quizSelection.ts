import type { Question } from './types';
import { writeStorage } from './storage';

export const QUESTIONS_PER_QUIZ = 15;
export const SEEN_KEY = 'quiz_seen';

// Per topic, the ids of questions already shown, oldest first.
type SeenMap = Record<string, string[]>;

export function topicKey(subject: string, level: string, topic: string): string {
  return `${subject}|${level}|${topic}`;
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Picks the questions for one quiz session. Questions the student has not seen yet come first (in random
 * order). Only when fewer than `count` are unseen does it reuse seen ones, oldest first, so a topic is
 * used up completely before anything repeats.
 */
export function pickQuizQuestions(
  pool: Question[],
  seenIds: readonly string[],
  count = QUESTIONS_PER_QUIZ,
  random: () => number = Math.random,
): Question[] {
  const seenOrder = new Map(seenIds.map((id, i) => [id, i]));
  const unseen = pool.filter(q => !seenOrder.has(q.id));
  const seen = pool
    .filter(q => seenOrder.has(q.id))
    .sort((a, b) => seenOrder.get(a.id)! - seenOrder.get(b.id)!);
  const picked = [...shuffle(unseen, random), ...seen].slice(0, count);
  return shuffle(picked, random);
}

function readSeen(): SeenMap {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '{}');
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
    const result: SeenMap = {};
    for (const [key, ids] of Object.entries(parsed)) {
      if (Array.isArray(ids)) result[key] = ids.filter((id): id is string => typeof id === 'string');
    }
    return result;
  } catch {
    return {}; // corrupt storage: start fresh rather than break the quiz
  }
}

export function getSeenIds(key: string): string[] {
  return readSeen()[key] ?? [];
}

/** Records that these questions were shown. They move to the end (newest) of the topic's list. */
export function markSeen(key: string, ids: readonly string[]): void {
  const all = readSeen();
  const shown = new Set(ids);
  all[key] = [...(all[key] ?? []).filter(id => !shown.has(id)), ...ids];
  // If storage is full or unavailable the quiz still works; questions may just repeat sooner.
  writeStorage(SEEN_KEY, JSON.stringify(all));
}
