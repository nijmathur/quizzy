import type { Question } from '../../types';

export type Subject = Question['subject'];

export const SUBJECT_IDS: readonly Subject[] = [
  'science', 'math', 'geography', 'vocabulary', 'spelling', 'computerScience', 'brainBee',
];

export function isSubject(value: string | undefined | null): value is Subject {
  return !!value && (SUBJECT_IDS as readonly string[]).includes(value);
}

/** True only for a complete, usable question. Anything else (corrupt or hand-edited storage) is dropped. */
export function isQuestion(q: unknown): q is Question {
  if (typeof q !== 'object' || q === null) return false;
  const x = q as Record<string, unknown>;
  return (
    typeof x.id === 'string' && x.id !== '' &&
    typeof x.subject === 'string' && isSubject(x.subject) &&
    typeof x.level === 'string' && typeof x.gradeRange === 'string' && typeof x.topic === 'string' &&
    typeof x.question === 'string' && typeof x.explanation === 'string' &&
    Array.isArray(x.options) && x.options.length >= 2 && x.options.every(o => typeof o === 'string') &&
    Number.isInteger(x.correctIndex) && (x.correctIndex as number) >= 0 && (x.correctIndex as number) < x.options.length
  );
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
