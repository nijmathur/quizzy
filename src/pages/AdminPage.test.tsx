import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminPage from './AdminPage';
import { CHANGES_KEY } from '../hooks/useQuestions';

const HEADER = 'change,id,subject,level,gradeRange,topic,question,optionA,optionB,optionC,optionD,correctAnswer,explanation\n';

describe('Admin export and import', () => {
  beforeEach(() => localStorage.clear());

  it('imports questions from a CSV file and saves them in the browser', async () => {
    render(<AdminPage />);
    await screen.findByText(/total questions/);
    const csv = HEADER + 'added,imp-1,math,MB1,Grades K-3,Addition,Imported question?,1,2,3,4,C,Because three.\nadded,imp-2,cooking,MB1,Grades K-3,Addition,Bad row?,1,2,3,4,A,No\n';
    await userEvent.upload(screen.getByLabelText('Choose a CSV file to import'), new File([csv], 'mine.csv', { type: 'text/csv' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Imported 1 changes. Skipped 1 rows (row 3: unknown subject "cooking").');
    const saved = JSON.parse(localStorage.getItem(CHANGES_KEY) ?? '{}');
    expect(saved.custom.map((c: { id: string }) => c.id)).toEqual(['imp-1']);
  });

  it('explains why a file could not be imported and changes nothing', async () => {
    render(<AdminPage />);
    await screen.findByText(/total questions/);
    await userEvent.upload(screen.getByLabelText('Choose a CSV file to import'), new File(['a,b\n1,2'], 'x.csv', { type: 'text/csv' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Import failed: Columns missing');
  });

  it('exports the current changes as a CSV download', async () => {
    localStorage.setItem(CHANGES_KEY, JSON.stringify({ custom: [], edited: {}, deleted: ['m1-add-1'] }));
    const make = vi.fn(() => 'blob:fake');
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: make, revokeObjectURL: revoke });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<AdminPage />);
    await screen.findByText(/total questions/);
    await userEvent.click(screen.getByRole('button', { name: /Export my changes/ }));
    expect(make).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledWith('blob:fake');
    expect(await screen.findByRole('status')).toHaveTextContent('Exported 1 changes');
  });
});
