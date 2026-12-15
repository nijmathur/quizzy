import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { SEED_VERSION, SEED_VERSION_KEY, useQuestions } from './useQuestions';
import { seedQuestions } from '../data/seedQuestions';
import type { Question } from '../types';

const STORED = 'quiz_questions';
const CUSTOM_UUID = '3f2b8c1e-9d4a-4b6e-8a1c-2f5d7e9b0a11';

const custom: Question = {
  id: CUSTOM_UUID,
  subject: 'math',
  level: 'MB1',
  gradeRange: 'Grades K-3',
  topic: 'My Topic',
  question: '1 + 1?',
  options: ['1', '2'],
  correctIndex: 1,
  explanation: 'Two.',
};

function stored(): Question[] {
  return JSON.parse(localStorage.getItem(STORED) ?? '[]');
}

describe('useQuestions – loading', () => {
  it('seeds a fresh browser with the whole bank and records the seed version', () => {
    const { result } = renderHook(() => useQuestions());
    expect(result.current.questions).toHaveLength(seedQuestions.length);
    expect(stored()).toHaveLength(seedQuestions.length);
    expect(localStorage.getItem(SEED_VERSION_KEY)).toBe(String(SEED_VERSION));
  });

  it('recovers from corrupt storage', () => {
    localStorage.setItem(STORED, '{not json');
    const { result } = renderHook(() => useQuestions());
    expect(result.current.questions).toHaveLength(seedQuestions.length);
  });

  it('ignores null / non-question entries in stored data', () => {
    localStorage.setItem(STORED, JSON.stringify([null, 42, 'x', seedQuestions[0]]));
    localStorage.setItem(SEED_VERSION_KEY, String(SEED_VERSION));
    const { result } = renderHook(() => useQuestions());
    expect(result.current.questions.every(q => typeof q === 'object' && q !== null)).toBe(true);
    expect(result.current.questions).toHaveLength(seedQuestions.length);
  });

  it('appends seed questions the user does not have yet (same seed version)', () => {
    localStorage.setItem(STORED, JSON.stringify(seedQuestions.slice(1)));
    localStorage.setItem(SEED_VERSION_KEY, String(SEED_VERSION));
    const { result } = renderHook(() => useQuestions());
    expect(result.current.questions).toHaveLength(seedQuestions.length);
    expect(result.current.questions.some(q => q.id === seedQuestions[0].id)).toBe(true);
  });
});

describe('useQuestions – seed re-sync when SEED_VERSION increases', () => {
  const a = seedQuestions[0];
  const b = seedQuestions[1];

  function setup() {
    localStorage.setItem(
      STORED,
      JSON.stringify([
        { ...a, explanation: 'STALE COPY' }, // outdated seed question -> must be refreshed
        { ...b, explanation: 'MY EDIT', userEdited: true }, // admin-edited seed question -> must be kept
        custom, // user-created -> must be kept
        { ...a, id: 'removed-from-seed' }, // seed question that no longer exists -> dropped
      ]),
    );
    localStorage.removeItem(SEED_VERSION_KEY); // simulate a returning user on an older seed version
    return renderHook(() => useQuestions());
  }

  it('refreshes stale seed questions, keeps edits and custom questions, drops removed ones', () => {
    const { result } = setup();
    const byId = new Map(result.current.questions.map(q => [q.id, q]));
    expect(byId.get(a.id)?.explanation).toBe(a.explanation);
    expect(byId.get(b.id)?.explanation).toBe('MY EDIT');
    expect(byId.get(CUSTOM_UUID)).toEqual(custom);
    expect(byId.has('removed-from-seed')).toBe(false);
    expect(result.current.questions).toHaveLength(seedQuestions.length + 1); // whole seed + 1 custom, no duplicates
    expect(localStorage.getItem(SEED_VERSION_KEY)).toBe(String(SEED_VERSION));
  });

  it('runs only once per version', () => {
    setup();
    localStorage.setItem(
      STORED,
      JSON.stringify([...stored().filter(q => q.id !== a.id), { ...a, explanation: 'EDITED LATER' }]),
    );
    const { result } = renderHook(() => useQuestions());
    expect(result.current.questions.find(q => q.id === a.id)?.explanation).toBe('EDITED LATER');
  });
});

describe('useQuestions – CRUD and queries', () => {
  it('adds a question with a generated uuid', () => {
    const { result } = renderHook(() => useQuestions());
    const { id: _id, ...draft } = custom;
    void _id;
    act(() => result.current.addQuestion(draft));
    const added = result.current.questions.find(q => q.topic === 'My Topic');
    expect(added?.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(stored().some(q => q.topic === 'My Topic')).toBe(true);
  });

  it('marks edited questions as userEdited and persists the edit', () => {
    const { result } = renderHook(() => useQuestions());
    const target = seedQuestions[5];
    act(() => result.current.updateQuestion(target.id, { explanation: 'changed' }));
    const updated = result.current.questions.find(q => q.id === target.id);
    expect(updated).toMatchObject({ explanation: 'changed', userEdited: true });
    expect(stored().find(q => q.id === target.id)?.userEdited).toBe(true);
  });

  it('deletes a question', () => {
    const { result } = renderHook(() => useQuestions());
    const target = seedQuestions[7];
    act(() => result.current.deleteQuestion(target.id));
    expect(result.current.questions.some(q => q.id === target.id)).toBe(false);
  });

  it('resetToDefaults restores the seed bank and discards custom questions', () => {
    const { result } = renderHook(() => useQuestions());
    const { id: _id, ...draft } = custom;
    void _id;
    act(() => result.current.addQuestion(draft));
    act(() => result.current.resetToDefaults());
    expect(result.current.questions).toHaveLength(seedQuestions.length);
    expect(result.current.questions.some(q => q.topic === 'My Topic')).toBe(false);
  });

  it('getTopics / getByTopic filter by subject, level and topic', () => {
    const { result } = renderHook(() => useQuestions());
    const topics = result.current.getTopics('science', 'JSC');
    expect(topics).toContain('Plants');
    const plants = result.current.getByTopic('science', 'JSC', 'Plants');
    expect(plants.length).toBeGreaterThan(0);
    expect(plants.every(q => q.subject === 'science' && q.level === 'JSC' && q.topic === 'Plants')).toBe(true);
    expect(result.current.getTopics('science', 'NOPE')).toEqual([]);
  });
});
