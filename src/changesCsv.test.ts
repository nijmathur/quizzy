import { describe, expect, it } from 'vitest';
import { changesToCsv, csvToChanges, mergeChanges, parseCsv } from './changesCsv';
import type { UserChanges } from './hooks/useQuestions';
import type { Question } from './types';

const q = (id: string, over: Partial<Question> = {}): Question => ({
  id, subject: 'math', level: 'MB1', gradeRange: 'Grades K-3', topic: 'Addition',
  question: 'What is 2 + 2?', options: ['3', '4', '5', '6'], correctIndex: 1, explanation: 'Two and two make four.', ...over,
});
const none: UserChanges = { custom: [], edited: {}, deleted: [] };

describe('CSV export and import of the user changes', () => {
  it('round trips added, edited and deleted rows', () => {
    const changes: UserChanges = {
      custom: [q('11111111-1111-4111-8111-111111111111')],
      edited: { 'm1-add-1': q('m1-add-1', { question: 'Edited?' }) },
      deleted: ['m1-add-2'],
    };
    const back = csvToChanges(changesToCsv(changes));
    expect(back.skipped).toEqual([]);
    expect(back.changes).toEqual(changes);
  });

  it('keeps commas, quotes and line breaks inside a question', () => {
    const tricky = q('x1', { question: 'He said, "hello".\nWhat now?', explanation: 'Because, "reasons".' });
    const back = csvToChanges(changesToCsv({ ...none, custom: [tricky] }));
    expect(back.changes.custom[0]).toEqual(tricky);
  });

  it('protects text that a spreadsheet would run as a formula, and restores it on import', () => {
    const risky = q('x2', { question: '=1+1 is what?', options: ['-5', '+3', '@home', '4'] });
    const csv = changesToCsv({ ...none, custom: [risky] });
    expect(csv).toContain("'=1+1 is what?");
    expect(csv).not.toMatch(/(^|,)=1\+1/m);
    expect(csvToChanges(csv).changes.custom[0]).toEqual(risky);
  });

  it('reads a CSV saved by a spreadsheet (BOM, CRLF, blank id adds a question)', () => {
    const csv = '\uFEFFchange,id,subject,level,gradeRange,topic,question,optionA,optionB,optionC,optionD,correctAnswer,explanation\r\n' +
      ',,math,MB1,Grades K-3,Addition,1 + 1?,1,2,3,4,b,Adding one and one.\r\n';
    const r = csvToChanges(csv, () => 'new-id');
    expect(r.changes.custom).toEqual([q('new-id', { question: '1 + 1?', options: ['1', '2', '3', '4'], explanation: 'Adding one and one.' })]);
  });

  it('skips bad rows with a reason and keeps the good ones', () => {
    const head = 'change,id,subject,level,gradeRange,topic,question,optionA,optionB,optionC,optionD,correctAnswer,explanation\n';
    const csv = head +
      'added,a1,math,MB1,Grades K-3,Addition,Good?,1,2,3,4,A,Yes\n' +
      'added,a2,cooking,MB1,Grades K-3,Addition,Bad subject?,1,2,3,4,A,No\n' +
      'added,a3,math,MB1,Grades K-3,Addition,Bad answer?,1,2,3,4,E,No\n' +
      'added,a4,math,MB1,Grades K-3,Addition,Same options?,1,1,3,4,A,No\n' +
      'deleted,,,,,,,,,,,,\n';
    const r = csvToChanges(csv);
    expect(r.changes.custom.map(c => c.id)).toEqual(['a1']);
    expect(r.skipped.map(s => s.row)).toEqual([3, 4, 5, 6]);
  });

  it('rejects files with missing columns, no rows or too much data', () => {
    expect(csvToChanges('a,b\n1,2').error).toMatch(/Columns missing/);
    expect(csvToChanges('').error).toBe('The file is empty.');
    expect(csvToChanges('x'.repeat(2 * 1024 * 1024 + 1)).error).toMatch(/too big/);
  });

  it('parseCsv handles quoted cells and ignores blank lines', () => {
    expect(parseCsv('a,"b,c"\n\n"d""e",f\n')).toEqual([['a', 'b,c'], ['d"e', 'f']]);
  });

  it('merging adds to what the user already has and lets deleted rows win', () => {
    const current: UserChanges = { custom: [q('c1'), q('c2')], edited: { e1: q('e1') }, deleted: ['d1'] };
    const incoming: UserChanges = { custom: [q('c3'), q('c1', { question: 'Changed?' })], edited: { e2: q('e2') }, deleted: ['c2', 'd2'] };
    const merged = mergeChanges(current, incoming);
    expect(merged.custom.map(c => c.id).sort()).toEqual(['c1', 'c3']);
    expect(merged.custom.find(c => c.id === 'c1')?.question).toBe('Changed?');
    expect(Object.keys(merged.edited).sort()).toEqual(['e1', 'e2']);
    expect(merged.deleted.sort()).toEqual(['c2', 'd1', 'd2']);
  });
});
