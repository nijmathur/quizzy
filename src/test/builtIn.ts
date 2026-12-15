import type { Question } from '../types';
import { isQuestion } from '../data/bank';

// Test-only: every built-in question, read synchronously from the per-subject files.
const files = import.meta.glob<{ default: unknown }>('../data/bank/*.json', { eager: true });
export const allBuiltIn: Question[] = Object.values(files).flatMap(m => (Array.isArray(m.default) ? m.default.filter(isQuestion) : []));
