import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useProgress } from './useProgress';
import type { Question } from '../types';

const q: Question = {
  id: 'q1', subject: 'math', level: 'MB1', gradeRange: 'Grades K-3', topic: 'Addition',
  question: '1+1?', options: ['1', '2'], correctIndex: 1, explanation: 'Two.',
};

function attempt(score: number, total = 4, topic = 'Addition') {
  return {
    subject: 'math', level: 'MB1', gradeRange: 'Grades K-3', topic,
    score, total, answers: [1, 1, 1, 1].slice(0, total), questions: [q],
  };
}

describe('useProgress', () => {
  it('starts empty', () => {
    const { result } = renderHook(() => useProgress());
    expect(result.current.history).toEqual([]);
    expect(result.current.getTopicProgress()).toEqual([]);
  });

  it('saves an attempt with a generated id and ISO date, newest first, and persists it', () => {
    const { result } = renderHook(() => useProgress());
    let first!: ReturnType<typeof result.current.saveAttempt>;
    act(() => { first = result.current.saveAttempt(attempt(2)); });
    act(() => { result.current.saveAttempt(attempt(3)); });
    expect(first.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(new Date(first.date).toISOString()).toBe(first.date);
    expect(result.current.history.map(a => a.score)).toEqual([3, 2]);
    expect(JSON.parse(localStorage.getItem('quiz_history') ?? '[]')).toHaveLength(2);
    expect(result.current.getAttemptById(first.id)?.score).toBe(2);
    expect(result.current.getAttemptById('missing')).toBeUndefined();
  });

  it('aggregates best and last score per topic', () => {
    const { result } = renderHook(() => useProgress());
    act(() => { result.current.saveAttempt(attempt(1)); });   // 25%
    act(() => { result.current.saveAttempt(attempt(4)); });   // 100%
    act(() => { result.current.saveAttempt(attempt(2)); });   // 50% (most recent)
    act(() => { result.current.saveAttempt(attempt(3, 4, 'Subtraction')); });
    const progress = result.current.getTopicProgress();
    const add = progress.find(p => p.topic === 'Addition');
    expect(add).toMatchObject({ attempts: 3, bestScore: 100 });
    expect(progress.find(p => p.topic === 'Subtraction')).toMatchObject({ attempts: 1, bestScore: 75, lastScore: 75 });
  });

  it('clears history', () => {
    const { result } = renderHook(() => useProgress());
    act(() => { result.current.saveAttempt(attempt(1)); });
    act(() => result.current.clearHistory());
    expect(result.current.history).toEqual([]);
    expect(localStorage.getItem('quiz_history')).toBe('[]');
  });

  it('loads previously saved history', () => {
    const first = renderHook(() => useProgress());
    act(() => { first.result.current.saveAttempt(attempt(2)); });
    const second = renderHook(() => useProgress());
    expect(second.result.current.history).toHaveLength(1);
  });

  it('starts empty when stored history is corrupt JSON', () => {
    localStorage.setItem('quiz_history', '{not json');
    const { result } = renderHook(() => useProgress());
    expect(result.current.history).toEqual([]);
  });

  it('drops stored entries that are not valid attempts and keeps the good ones', () => {
    const good = { ...attempt(2), id: 'a1', date: '2026-01-01T00:00:00.000Z' };
    localStorage.setItem(
      'quiz_history',
      JSON.stringify([null, 42, 'x', { id: 'broken' }, { ...good, total: 0 }, good]),
    );
    const { result } = renderHook(() => useProgress());
    expect(result.current.history.map(a => a.id)).toEqual(['a1']);
  });

  it('ignores stored data that is not an array', () => {
    localStorage.setItem('quiz_history', JSON.stringify({ not: 'a list' }));
    const { result } = renderHook(() => useProgress());
    expect(result.current.history).toEqual([]);
  });

  it('keeps working in memory when the browser refuses to store data', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    const { result } = renderHook(() => useProgress());
    act(() => { result.current.saveAttempt(attempt(2)); });
    expect(result.current.history).toHaveLength(1);
    spy.mockRestore();
  });
});
