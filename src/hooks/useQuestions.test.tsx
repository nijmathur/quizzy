import { describe, expect, it } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { CHANGES_KEY, useQuestions } from './useQuestions';
import { allBuiltIn } from '../test/builtIn';
import type { Question } from '../types';

const science = allBuiltIn.filter(q => q.subject === 'science');
const custom: Question = {
  id: '3f2b8c1e-9d4a-4b6e-8a1c-2f5d7e9b0a11', subject: 'science', level: 'JSC', gradeRange: 'Grades 1-3',
  topic: 'My Topic', question: 'What do plants need?', options: ['Light', 'Plastic'], correctIndex: 0, explanation: 'Light.',
};

function storedChanges() {
  return JSON.parse(localStorage.getItem(CHANGES_KEY) ?? '{}');
}

async function loaded(scope: Parameters<typeof useQuestions>[0]) {
  const hook = renderHook(() => useQuestions(scope));
  await waitFor(() => expect(hook.result.current.status).toBe('ready'));
  return hook;
}

describe('useQuestions - loading built-in questions', () => {
  it('is idle without a subject and loads only the requested subject', async () => {
    expect(renderHook(() => useQuestions()).result.current.status).toBe('idle');
    const { result } = await loaded('science');
    expect(result.current.questions).toHaveLength(science.length);
    expect(result.current.questions.every(q => q.subject === 'science')).toBe(true);
  });

  it("'all' loads every subject (used by Admin)", async () => {
    const { result } = await loaded('all');
    expect(result.current.questions).toHaveLength(allBuiltIn.length);
  });

  it('does not copy built-in questions into browser storage', async () => {
    await loaded('science');
    expect(localStorage.getItem('quiz_questions')).toBeNull();
    expect(storedChanges()).toEqual({ custom: [], edited: {}, deleted: [] });
  });

  it('getTopics / getByTopic filter by subject, level and topic', async () => {
    const { result } = await loaded('science');
    expect(result.current.getTopics('science', 'JSC')).toContain('Plants');
    const plants = result.current.getByTopic('science', 'JSC', 'Plants');
    expect(plants.length).toBeGreaterThan(0);
    expect(plants.every(q => q.level === 'JSC' && q.topic === 'Plants')).toBe(true);
  });
});

describe('useQuestions - the user\'s own changes', () => {
  it('adds a question with a generated id and keeps it in storage', async () => {
    const { result } = await loaded('science');
    const { id: _id, ...draft } = custom;
    void _id;
    act(() => result.current.addQuestion(draft));
    expect(result.current.getByTopic('science', 'JSC', 'My Topic')).toHaveLength(1);
    expect(storedChanges().custom).toHaveLength(1);
  });

  it('keeps an edited copy of a built-in question, which survives a reload', async () => {
    const target = science[3];
    const first = await loaded('science');
    act(() => first.result.current.updateQuestion(target.id, { explanation: 'changed' }));
    expect(first.result.current.questions.find(q => q.id === target.id)?.explanation).toBe('changed');
    first.unmount();
    const again = await loaded('science');
    expect(again.result.current.questions.find(q => q.id === target.id)?.explanation).toBe('changed');
  });

  it('moving a built-in question to another subject hides the original and keeps the copy there', async () => {
    const target = science[4];
    const { result } = await loaded('science');
    act(() => result.current.updateQuestion(target.id, { subject: 'math', level: 'MB1' }));
    expect(result.current.questions.some(q => q.id === target.id)).toBe(false);
    const math = await loaded('math');
    expect(math.result.current.questions.find(q => q.id === target.id)?.subject).toBe('math');
  });

  it('deleting a built-in question is permanent (it used to come back on the next load)', async () => {
    const target = science[5];
    const first = await loaded('science');
    act(() => first.result.current.deleteQuestion(target.id));
    first.unmount();
    const again = await loaded('science');
    expect(again.result.current.questions.some(q => q.id === target.id)).toBe(false);
  });

  it('resetToDefaults removes every change', async () => {
    const { result } = await loaded('science');
    act(() => result.current.deleteQuestion(science[6].id));
    act(() => result.current.resetToDefaults());
    expect(result.current.questions).toHaveLength(science.length);
    expect(storedChanges()).toEqual({ custom: [], edited: {}, deleted: [] });
  });

  it('ignores corrupt or wrongly shaped stored changes', async () => {
    localStorage.setItem(CHANGES_KEY, '{not json');
    expect((await loaded('science')).result.current.questions).toHaveLength(science.length);
    localStorage.setItem(CHANGES_KEY, JSON.stringify({ custom: [null, 3], edited: [], deleted: 'x' }));
    expect((await loaded('science')).result.current.questions).toHaveLength(science.length);
  });
});

describe('useQuestions - moving from the old storage format', () => {
  it('keeps added and edited questions, drops the copied bank, and frees the old keys', async () => {
    const edited = { ...science[0], explanation: 'MY EDIT', userEdited: true };
    localStorage.setItem('quiz_questions', JSON.stringify([science[1], edited, custom, null]));
    localStorage.setItem('quiz_seed_version', '4');
    const { result } = await loaded('science');
    expect(localStorage.getItem('quiz_questions')).toBeNull();
    expect(localStorage.getItem('quiz_seed_version')).toBeNull();
    expect(result.current.questions.find(q => q.id === science[0].id)?.explanation).toBe('MY EDIT');
    expect(result.current.questions.some(q => q.id === custom.id)).toBe(true);
    expect(result.current.questions).toHaveLength(science.length + 1);
    const changes = storedChanges();
    expect(changes.custom).toHaveLength(1);
    expect(Object.keys(changes.edited)).toEqual([science[0].id]);
    expect('userEdited' in changes.edited[science[0].id]).toBe(false);
  });
});
