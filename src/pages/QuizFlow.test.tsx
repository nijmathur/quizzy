import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import QuizPage from './QuizPage';
import ResultsPage from './ResultsPage';
import HistoryPage from './HistoryPage';
import { CHANGES_KEY } from '../hooks/useQuestions';
import type { Question } from '../types';

function mk(i: number, correctIndex: number): Question {
  return {
    id: `t-${i}`, subject: 'math', level: 'MB1', gradeRange: 'Grades K-3', topic: 'Test Topic',
    question: `Question number ${i}?`, options: ['Alpha', 'Beta', 'Gamma'], correctIndex,
    explanation: `Because ${i}.`,
  };
}

// Two questions whose key is option A, one whose key is option B. Always clicking option A scores 2/3
// regardless of the (random) shuffle order.
function seedTopic() {
  localStorage.setItem(CHANGES_KEY, JSON.stringify({ custom: [mk(1, 0), mk(2, 0), mk(3, 1)], edited: {}, deleted: [] }));
}

function renderApp(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/quiz/:subject/:level/:topic" element={<QuizPage />} />
        <Route path="/results/:id" element={<ResultsPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/" element={<div>home</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('quiz flow', () => {
  it('runs a whole quiz, shows feedback, saves the attempt and shows the results', async () => {
    seedTopic();
    const user = userEvent.setup();
    renderApp('/quiz/math/MB1/Test%20Topic');

    for (let n = 1; n <= 3; n++) {
      expect(await screen.findByText(`Question ${n} of 3`)).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /A\.\s*Alpha/ }));
      expect(screen.getByText(/Correct!|Not quite\./)).toBeInTheDocument(); // explanation is revealed
      await user.click(screen.getByRole('button', { name: n < 3 ? /Next Question/ : /See Results/ }));
    }

    expect(await screen.findByText('67%')).toBeInTheDocument();
    expect(screen.getByText(/2 \/ 3 correct/)).toBeInTheDocument();

    const saved = JSON.parse(localStorage.getItem('quiz_history') ?? '[]');
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ subject: 'math', level: 'MB1', topic: 'Test Topic', score: 2, total: 3 });
  });

  it('does not accept a second answer for the same question', async () => {
    seedTopic();
    const user = userEvent.setup();
    renderApp('/quiz/math/MB1/Test%20Topic');
    await screen.findByText('Question 1 of 3');
    await user.click(screen.getByRole('button', { name: /A\.\s*Alpha/ }));
    await user.click(screen.getByRole('button', { name: /B\.\s*Beta/ }));
    // still on question 1 of 3, and the answer revealed once
    expect(await screen.findByText('Question 1 of 3')).toBeInTheDocument();
    expect(screen.getAllByText(/Correct!|Not quite\./)).toHaveLength(1);
  });

  it('shows a friendly message when a topic has no questions', async () => {
    seedTopic();
    renderApp('/quiz/math/MB1/Nope');
    expect(await screen.findByText('No questions found for this topic.')).toBeInTheDocument();
  });

  it('shows "Attempt not found" for an unknown results id', async () => {
    renderApp('/results/does-not-exist');
    expect(screen.getByText('Attempt not found.')).toBeInTheDocument();
  });

  it('does not crash on a malformed URL escape in the topic', async () => {
    seedTopic();
    renderApp('/quiz/math/MB1/%E0%A4%A');
    expect(await screen.findByText('No questions found for this topic.')).toBeInTheDocument();
  });

  it('shows 15 questions from a bigger topic, and the next quiz on that topic picks different ones', async () => {
    const many = Array.from({ length: 30 }, (_, i) => mk(100 + i, 0));
    localStorage.setItem(CHANGES_KEY, JSON.stringify({ custom: many, edited: {}, deleted: [] }));

    const first = renderApp('/quiz/math/MB1/Test%20Topic');
    expect(await screen.findByText('Question 1 of 15')).toBeInTheDocument();
    const seenAfterFirst: string[] = JSON.parse(localStorage.getItem('quiz_seen') ?? '{}')['math|MB1|Test Topic'];
    expect(seenAfterFirst).toHaveLength(15);
    first.unmount();

    renderApp('/quiz/math/MB1/Test%20Topic');
    await screen.findByText('Question 1 of 15');
    const seenAfterSecond: string[] = JSON.parse(localStorage.getItem('quiz_seen') ?? '{}')['math|MB1|Test Topic'];
    expect(new Set(seenAfterSecond).size).toBe(30); // the second quiz used the other 15
  });

  it('an old link to a topic that was folded into another one still opens a quiz', async () => {
    renderApp('/quiz/science/ISC/Cells');
    expect(await screen.findByText(/Question 1 of 15/)).toBeInTheDocument();
    expect(screen.getByText(/Cell Biology - ISC/)).toBeInTheDocument();
  });
});
