import { describe, expect, it } from 'vitest';
import { getSeenIds, markSeen, pickQuizQuestions, QUESTIONS_PER_QUIZ, SEEN_KEY, topicKey } from './quizSelection';
import type { Question } from './types';

function bank(n: number): Question[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `q${i}`, subject: 'math', level: 'MB1', gradeRange: 'Grades K-3', topic: 'T',
    question: `Q${i}?`, options: ['a', 'b'], correctIndex: 0, explanation: 'e',
  }));
}

// Small deterministic random generator so tests do not depend on luck.
function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

function runSessions(pool: Question[], sessions: number, random = seeded(1)) {
  const key = topicKey('math', 'MB1', 'T');
  const picked: string[][] = [];
  for (let i = 0; i < sessions; i++) {
    const ids = pickQuizQuestions(pool, getSeenIds(key), QUESTIONS_PER_QUIZ, random).map(q => q.id);
    markSeen(key, ids);
    picked.push(ids);
  }
  return picked;
}

describe('pickQuizQuestions', () => {
  it('picks 15 questions, all different, from a larger topic', () => {
    const ids = pickQuizQuestions(bank(60), [], 15, seeded(2)).map(q => q.id);
    expect(ids).toHaveLength(15);
    expect(new Set(ids).size).toBe(15);
  });

  it('returns every question when a topic has fewer than 15', () => {
    expect(pickQuizQuestions(bank(7), [], 15, seeded(3))).toHaveLength(7);
  });

  it('never repeats a question until the whole topic has been used (60 questions = 4 sessions)', () => {
    const sessions = runSessions(bank(60), 4);
    const all = sessions.flat();
    expect(all).toHaveLength(60);
    expect(new Set(all).size).toBe(60);
  });

  it('after the topic is used up, brings back the questions seen longest ago first', () => {
    const sessions = runSessions(bank(60), 5);
    expect(new Set(sessions[4])).toEqual(new Set(sessions[0]));
  });

  it('with an uneven topic size, fills the last session with the oldest seen questions', () => {
    const sessions = runSessions(bank(20), 2);
    const second = new Set(sessions[1]);
    const unseenAfterFirst = bank(20).map(q => q.id).filter(id => !sessions[0].includes(id));
    for (const id of unseenAfterFirst) expect(second.has(id)).toBe(true); // all 5 unseen are used
    expect(second.size).toBe(15);
  });

  it('ignores seen ids that are no longer in the topic', () => {
    expect(pickQuizQuestions(bank(5), ['gone-1', 'gone-2'], 15, seeded(4))).toHaveLength(5);
  });
});

describe('seen-question storage', () => {
  it('keeps a separate list per topic and moves re-shown questions to the end', () => {
    markSeen('a', ['1', '2', '3']);
    markSeen('b', ['9']);
    markSeen('a', ['2']);
    expect(getSeenIds('a')).toEqual(['1', '3', '2']);
    expect(getSeenIds('b')).toEqual(['9']);
  });

  it('starts fresh when the stored data is corrupt or the wrong shape', () => {
    localStorage.setItem(SEEN_KEY, '{not json');
    expect(getSeenIds('a')).toEqual([]);
    localStorage.setItem(SEEN_KEY, JSON.stringify({ a: 'not a list', b: [1, 'x'] }));
    expect(getSeenIds('a')).toEqual([]);
    expect(getSeenIds('b')).toEqual(['x']);
  });
});
