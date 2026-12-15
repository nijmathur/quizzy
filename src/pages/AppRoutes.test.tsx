import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Layout from '../components/Layout';
import HomePage from './HomePage';
import DisclaimerPage from './DisclaimerPage';
import App from '../App';

describe('HomePage', () => {
  it('walks subject -> level -> topic using the bundled question bank', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><HomePage /></MemoryRouter>);

    for (const label of ['Science', 'Math', 'Geography', 'Vocabulary', 'Spelling', 'Computer Science', 'Neuroscience']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    await user.click(screen.getByText('Science', { selector: 'div' }));
    await user.click(screen.getByRole('button', { name: /^JSC/ }));
    expect(screen.getByText('Select Topic')).toBeInTheDocument();
    expect(await screen.findByText('Plants')).toBeInTheDocument();
  });
});

describe('disclaimer', () => {
  it('is shown in a footer on every page and links to the full disclaimer', () => {
    render(<MemoryRouter><Layout><div>content</div></Layout></MemoryRouter>);
    expect(screen.getByText(/provided “as is”, without warranty/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Disclaimer & terms of use/ })).toHaveAttribute('href', '/disclaimer');
  });

  it('renders the full DISCLAIMER.md text with its key clauses', () => {
    render(<MemoryRouter><DisclaimerPage /></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 1, name: /Disclaimer and Terms of Use/ })).toBeInTheDocument();
    expect(screen.getByText(/AS IS/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Assumption of risk and limitation of liability/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Governing law/ })).toBeInTheDocument();
    expect(screen.getByText(/Not affiliated|not affiliated/i)).toBeInTheDocument();
  });

  it('shows the app logo in the navigation as a decorative image', () => {
    const { container } = render(<MemoryRouter><Layout><div>content</div></Layout></MemoryRouter>);
    const logo = container.querySelector('nav img');
    expect(logo).toHaveAttribute('src', '/icon-192.png');
    expect(logo).toHaveAttribute('alt', '');
  });

  it('footer also links to the privacy notice', () => {
    render(<MemoryRouter><Layout><div>content</div></Layout></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Privacy notice' })).toHaveAttribute('href', '/privacy');
  });

  it('the /privacy route renders PRIVACY.md, including its bullet lists', () => {
    window.history.pushState({}, '', '/privacy');
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: /Privacy Notice/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Children/ })).toBeInTheDocument();
    expect(screen.getByText(/It sets no cookies/)).toBeInTheDocument();
    expect(document.querySelectorAll('article li').length).toBeGreaterThan(3);
    window.history.pushState({}, '', '/');
  });

  it('the /disclaimer route is reachable from the app', () => {
    window.history.pushState({}, '', '/disclaimer');
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: /Disclaimer and Terms of Use/ })).toBeInTheDocument();
    window.history.pushState({}, '', '/');
  });
});

describe('progress and history pages', () => {
  function saveAttemptFor(subject: string, level: string, topic: string) {
    const attempt = {
      id: `id-${subject}`, date: '2026-01-01T00:00:00.000Z', subject, level, gradeRange: 'Grades 1-3',
      topic, score: 1, total: 2, answers: [0, 1],
      questions: [],
    };
    return attempt;
  }

  it('label each subject by its own name, not "Math"', async () => {
    const attempts = [
      saveAttemptFor('geography', 'JGB', 'Maps'),
      saveAttemptFor('vocabulary', 'JSB', 'Words'),
      saveAttemptFor('science', 'JSC', 'Plants'),
    ];
    localStorage.setItem('quiz_history', JSON.stringify(attempts));
    const { default: ProgressPage } = await import('./ProgressPage');
    const { default: HistoryPage } = await import('./HistoryPage');

    const progress = render(<MemoryRouter><ProgressPage /></MemoryRouter>);
    for (const label of ['Geography', 'Vocabulary', 'Science']) {
      expect(screen.getByRole('heading', { name: label })).toBeInTheDocument();
    }
    expect(screen.queryByText('Math')).not.toBeInTheDocument();
    progress.unmount();

    render(<MemoryRouter><HistoryPage /></MemoryRouter>);
    expect(screen.getByText('Geography')).toBeInTheDocument();
    expect(screen.getByText('Vocabulary')).toBeInTheDocument();
    expect(screen.queryByText('Math')).not.toBeInTheDocument();
  });
});

describe('screens use words, not emoji or symbols', () => {
  it('Home shows no emoji, arrows or check marks', () => {
    const { container } = render(<MemoryRouter><HomePage /></MemoryRouter>);
    expect(container.textContent ?? '').not.toMatch(/[→←✓✗\u{1F300}-\u{1FAFF}]/u);
  });
});
