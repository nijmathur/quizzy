import { useState, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type { QuizAttempt, TopicProgress } from '../types';

import { writeStorage } from '../storage';

const HISTORY_KEY = 'quiz_history';
// Each attempt keeps its 15 questions (about 6 KB). Without a limit the browser's storage would fill up
// after a few hundred quizzes and later saves, including Admin changes, would fail.
export const MAX_HISTORY = 100;

// Lenient on purpose: old attempts may hold questions from earlier versions of the bank. They only need to be
// shaped well enough for the results page to show them.
function isStoredQuestion(q: unknown): boolean {
  if (typeof q !== 'object' || q === null) return false;
  const x = q as Record<string, unknown>;
  return (
    typeof x.question === 'string' && typeof x.explanation === 'string' &&
    Array.isArray(x.options) && x.options.every(o => typeof o === 'string') &&
    Number.isInteger(x.correctIndex)
  );
}

function isAttempt(a: unknown): a is QuizAttempt {
  if (typeof a !== 'object' || a === null) return false;
  const x = a as Partial<QuizAttempt>;
  return (
    typeof x.id === 'string' &&
    typeof x.date === 'string' &&
    typeof x.subject === 'string' &&
    typeof x.level === 'string' &&
    typeof x.topic === 'string' &&
    typeof x.score === 'number' &&
    typeof x.total === 'number' &&
    x.total > 0 &&
    Array.isArray(x.answers) && x.answers.every(a => typeof a === 'number') &&
    Array.isArray(x.questions) && x.questions.every(isStoredQuestion)
  );
}

// Stored data can be missing, edited by hand, corrupt, or from an older version.
// Anything that does not look like an attempt is dropped instead of crashing the app.
function loadHistory(): QuizAttempt[] {
  try {
    const stored = localStorage.getItem(HISTORY_KEY);
    if (!stored) return [];
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed.filter(isAttempt).slice(0, MAX_HISTORY) : [];
  } catch {
    return [];
  }
}

function saveHistory(history: QuizAttempt[]) {
  // If storage is full or unavailable, history stays in memory for this session and the page shows a warning.
  writeStorage(HISTORY_KEY, JSON.stringify(history));
}

export function useProgress() {
  const [history, setHistory] = useState<QuizAttempt[]>(loadHistory);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  function saveAttempt(attempt: Omit<QuizAttempt, 'id' | 'date'>) {
    const full: QuizAttempt = {
      ...attempt,
      id: uuidv4(),
      date: new Date().toISOString(),
    };
    setHistory(prev => [full, ...prev].slice(0, MAX_HISTORY));
    return full;
  }

  function clearHistory() {
    setHistory([]);
  }

  function getTopicProgress(): TopicProgress[] {
    const map = new Map<string, TopicProgress>();
    for (const attempt of history) {
      const key = `${attempt.subject}|${attempt.level}|${attempt.topic}`;
      const pct = Math.round((attempt.score / attempt.total) * 100);
      if (!map.has(key)) {
        map.set(key, {
          subject: attempt.subject,
          level: attempt.level,
          gradeRange: attempt.gradeRange,
          topic: attempt.topic,
          attempts: 0,
          bestScore: 0,
          lastScore: pct,
        });
      }
      const p = map.get(key)!;
      p.attempts += 1;
      p.bestScore = Math.max(p.bestScore, pct);
      p.lastScore = pct;
    }
    return Array.from(map.values());
  }

  function getAttemptById(id: string): QuizAttempt | undefined {
    return history.find(a => a.id === id);
  }

  return { history, saveAttempt, clearHistory, getTopicProgress, getAttemptById };
}
