import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Layout from './components/Layout';
import { resetStorageProblems, writeStorage } from './storage';

describe('storage warning', () => {
  beforeEach(() => { localStorage.clear(); resetStorageProblems(); });
  afterEach(() => vi.restoreAllMocks());

  it('writeStorage saves and reports success', () => {
    expect(writeStorage('k', 'v')).toBe(true);
    expect(localStorage.getItem('k')).toBe('v');
  });

  it('shows a warning when a write fails and hides it once a write works again', () => {
    render(<MemoryRouter><Layout><p>page</p></Layout></MemoryRouter>);
    expect(screen.queryByRole('alert')).toBeNull();

    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError'); });
    act(() => { expect(writeStorage('quiz_history', '[]')).toBe(false); });
    expect(screen.getByRole('alert')).toHaveTextContent(/could not save/);
    expect(screen.getByText('page')).toBeInTheDocument(); // the app keeps working

    spy.mockRestore();
    act(() => { expect(writeStorage('quiz_history', '[]')).toBe(true); });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('stays warned while any key is still failing', () => {
    render(<MemoryRouter><Layout><p>page</p></Layout></MemoryRouter>);
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    act(() => { writeStorage('a', '1'); writeStorage('b', '1'); });
    spy.mockRestore();
    act(() => { writeStorage('a', '1'); });
    expect(screen.getByRole('alert')).toBeInTheDocument();
    act(() => { writeStorage('b', '1'); });
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
