import type { Question } from '../../types';

export type Subject = Question['subject'];

export const SUBJECT_IDS: readonly Subject[] = [
  'science', 'math', 'geography', 'vocabulary', 'spelling', 'computerScience', 'brainBee',
];

export function isSubject(value: string | undefined | null): value is Subject {
  return !!value && (SUBJECT_IDS as readonly string[]).includes(value);
}

export function isQuestion(q: unknown): q is Question {
  return typeof q === 'object' && q !== null && typeof (q as Question).id === 'string';
}

// One JSON file per subject. Vite turns each into its own chunk, downloaded only when that subject is used.
const modules = import.meta.glob<{ default: unknown }>('./*.json');
const cache = new Map<Subject, Promise<Question[]>>();

/** The built-in questions for one subject. Loaded once per page visit, then cached. */
export function loadBuiltIn(subject: Subject): Promise<Question[]> {
  let pending = cache.get(subject);
  if (!pending) {
    const load = modules[`./${subject}.json`];
    pending = (load ? load() : Promise.resolve({ default: [] })).then(m =>
      Array.isArray(m.default) ? m.default.filter(isQuestion) : [],
    );
    pending.catch(() => cache.delete(subject)); // a failed download can be retried
    cache.set(subject, pending);
  }
  return pending;
}
