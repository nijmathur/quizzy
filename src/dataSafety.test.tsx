import { beforeEach, describe, expect, it } from 'vitest';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { isQuestion } from './data/bank';
import { allBuiltIn } from './test/builtIn';
import { CHANGES_KEY, useQuestions } from './hooks/useQuestions';
import { MAX_HISTORY, useProgress } from './hooks/useProgress';
import QuizPage from './pages/QuizPage';
import AdminPage from './pages/AdminPage';
import ResultsPage from './pages/ResultsPage';
import type { Question, QuizAttempt } from './types';

const good: Question = {
  id: 'q1', subject: 'math', level: 'MB1', gradeRange: 'Grades K-3', topic: 'Addition',
  question: 'What is 1 + 1?', options: ['1', '2', '3'], correctIndex: 1, explanation: 'One and one make two.',
};

function attempt(n: number, questions: unknown[] = [good]): unknown {
  return {
    id: `a${n}`, date: new Date(2026, 0, 1, 0, n).toISOString(), subject: 'math', level: 'MB1', gradeRange: 'Grades K-3',
    topic: 'Addition', score: 1, total: 1, answers: [1], questions,
  };
}

describe('isQuestion', () => {
  it('accepts every built-in question, so none is silently dropped when loading', () => {
    expect(allBuiltIn.filter(q => !isQuestion(q as unknown)).map(q => q.id)).toEqual([]);
  });
  it('accepts a complete question', () => expect(isQuestion(good)).toBe(true));
  it.each([
    ['only an id', { id: 'x' }],
    ['no options', { ...good, options: undefined }],
    ['options that are not text', { ...good, options: [1, 2] }],
    ['a single option', { ...good, options: ['a'] }],
    ['a correct answer outside the options', { ...good, correctIndex: 3 }],
    ['a fractional correct answer', { ...good, correctIndex: 0.5 }],
    ['an unknown subject', { ...good, subject: 'cooking' }],
    ['an empty id', { ...good, id: '' }],
    ['no question text', { ...good, question: undefined }],
    ['null', null],
    ['a string', 'question'],
  ])('rejects %s', (_label, value) => expect(isQuestion(value)).toBe(false));
});

describe('damaged browser storage', () => {
  beforeEach(() => localStorage.clear());

  it('drops incomplete stored questions but keeps good ones', async () => {
    localStorage.setItem(CHANGES_KEY, JSON.stringify({
      custom: [{ id: 'only-an-id' }, good], edited: { a: { id: 'a' }, b: null }, deleted: ['x', 5],
    }));
    const hook = renderHook(() => useQuestions('math'));
    await waitFor(() => expect(hook.result.current.status).toBe('ready'));
    expect(hook.result.current.changes.custom).toEqual([good]);
    expect(hook.result.current.changes.edited).toEqual({});
    expect(hook.result.current.changes.deleted).toEqual(['x']);
  });

  it('the quiz page still loads when stored questions are damaged', async () => {
    localStorage.setItem(CHANGES_KEY, JSON.stringify({ custom: [{ id: 'bad', subject: 'math', level: 'MB1', topic: 'Addition' }], edited: {}, deleted: [] }));
    render(
      <MemoryRouter initialEntries={['/quiz/math/MB1/Addition']}>
        <Routes><Route path="/quiz/:subject/:level/:topic" element={<QuizPage />} /></Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText(/Question 1 of/)).toBeInTheDocument();
  });

  it('the Admin page still loads when stored questions are damaged', async () => {
    localStorage.setItem(CHANGES_KEY, JSON.stringify({ custom: [{ id: 'bad' }, 'junk', null], edited: { z: { id: 'z' } }, deleted: [] }));
    render(<AdminPage />);
    expect(await screen.findByText(/total questions/)).toBeInTheDocument();
  });

  it('ignores history attempts whose questions are broken, and the results page copes with the rest', async () => {
    localStorage.setItem('quiz_history', JSON.stringify([attempt(1, [{ id: 'x' }]), attempt(2), attempt(3, ['junk'])]));
    const hook = renderHook(() => useProgress());
    expect(hook.result.current.history.map(a => a.id)).toEqual(['a2']);
    render(
      <MemoryRouter initialEntries={['/results/a2']}>
        <Routes><Route path="/results/:id" element={<ResultsPage />} /></Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText(/What is 1 \+ 1\?/)).toBeInTheDocument();
  });
});

describe('history limit', () => {
  beforeEach(() => localStorage.clear());

  it('keeps only the newest attempts when saving', () => {
    localStorage.setItem('quiz_history', JSON.stringify(Array.from({ length: MAX_HISTORY }, (_, i) => attempt(i))));
    const hook = renderHook(() => useProgress());
    let saved: QuizAttempt | undefined;
    act(() => { saved = hook.result.current.saveAttempt({ subject: 'math', level: 'MB1', gradeRange: 'Grades K-3', topic: 'Addition', score: 1, total: 1, answers: [1], questions: [good] }); });
    expect(hook.result.current.history).toHaveLength(MAX_HISTORY);
    expect(hook.result.current.history[0].id).toBe(saved?.id);
    expect(JSON.parse(localStorage.getItem('quiz_history') ?? '[]')).toHaveLength(MAX_HISTORY);
  });

  it('trims an oversized stored history when loading', () => {
    localStorage.setItem('quiz_history', JSON.stringify(Array.from({ length: MAX_HISTORY + 40 }, (_, i) => attempt(i))));
    const hook = renderHook(() => useProgress());
    expect(hook.result.current.history).toHaveLength(MAX_HISTORY);
  });
});
