import { describe, expect, it } from 'vitest';
import { allBuiltIn as builtIn } from '../test/builtIn';
import { SUBJECT_IDS } from './bank';
import { RENAMED_TOPICS, TOPICS } from './topics';
import { KNOWN_LEAKED_EXPLANATIONS } from './knownDataIssues';
import type { Question } from '../types';

// Level -> subjects allowed to use it. Keep in sync with HomePage SUBJECTS / AdminPage LEVELS.
// (gradeRange labels are NOT pinned per level: the bank contains several historical variants, e.g. 'Grades 6-8' and
// 'Grades 6-12' for the neuroscience subject. They only need to look like 'Grades K-3' / 'Grades 4-8'.)
const LEVEL_SUBJECTS: Record<string, Question['subject'][]> = {
  JSC: ['science'], ISC: ['science'], SSC: ['science'],
  MB1: ['math'], MB2: ['math'], MB3: ['math'],
  JGB: ['geography'], SGB: ['geography'],
  JSB: ['vocabulary', 'spelling'], SSB: ['vocabulary', 'spelling'],
  CS: ['computerScience'], BB: ['brainBee'],
};
const GRADE_RANGE = /^Grades (?:K|\d{1,2})-\d{1,2}$/;

// Text that reveals the question writer thinking out loud instead of a clean explanation.
const LEAKED_REASONING =
  /\bwait\s*[,:—–.!-]|\bhmm\b|\blet me (?:re|just|restate|recalc|note|reconsider|recount|correct|fix|check)|\blet's (?:fix|say|recheck|re)|\bindex \d|\bcorrectIndex\b|\banswer says\b|\bshould be option\b|\boops\b/i;

function describeQuestion(q: Question) {
  return `${q?.id}`;
}

describe('bundled question bank', () => {
  it('contains a large bank of real question objects (no holes / undefined entries)', () => {
    expect(builtIn.length).toBeGreaterThan(5000);
    expect(builtIn.every(q => typeof q === 'object' && q !== null)).toBe(true);
  });

  it('has globally unique ids', () => {
    const seen = new Set<string>();
    const dupes: string[] = [];
    for (const q of builtIn) {
      if (seen.has(q.id)) dupes.push(q.id);
      seen.add(q.id);
    }
    expect(dupes).toEqual([]);
  });

  it('has non-empty text fields', () => {
    const bad = builtIn.filter(
      q => !q.id?.trim() || !q.topic?.trim() || !q.question?.trim() || !q.explanation?.trim(),
    );
    expect(bad.map(describeQuestion)).toEqual([]);
  });

  it('has at least 2 distinct, non-empty options and a correctIndex that points at one of them', () => {
    const bad = builtIn.filter(q => {
      if (!Array.isArray(q.options) || q.options.length < 2) return true;
      if (q.options.some(o => typeof o !== 'string' || !o.trim())) return true;
      if (new Set(q.options.map(o => o.trim().toLowerCase())).size !== q.options.length) return true;
      return !Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex >= q.options.length;
    });
    expect(bad.map(describeQuestion)).toEqual([]);
  });

  it('uses only known levels, with a matching subject and a well-formed grade range', () => {
    const bad = builtIn.filter(
      q => !LEVEL_SUBJECTS[q.level]?.includes(q.subject) || !GRADE_RANGE.test(q.gradeRange),
    );
    expect(bad.map(q => `${q.id} (${q.subject}/${q.level}/${q.gradeRange})`)).toEqual([]);
  });

  it('has no NEW explanations containing leaked reasoning (existing ones are tracked in knownDataIssues.ts)', () => {
    const known = new Set(KNOWN_LEAKED_EXPLANATIONS);
    const fresh = builtIn.filter(
      q => (LEAKED_REASONING.test(q.explanation) || LEAKED_REASONING.test(q.question)) && !known.has(q.id),
    );
    expect(fresh.map(describeQuestion)).toEqual([]);
  });

  it('knownDataIssues.ts only lists questions that still have the problem (the list may only shrink)', () => {
    const byId = new Map(builtIn.map(q => [q.id, q]));
    const stale = KNOWN_LEAKED_EXPLANATIONS.filter(id => {
      const q = byId.get(id);
      return !q || !(LEAKED_REASONING.test(q.explanation) || LEAKED_REASONING.test(q.question));
    });
    expect(stale).toEqual([]);
  });

  it('every subject is present', () => {
    const subjects = new Set(builtIn.map(q => q.subject));
    expect([...subjects].sort()).toEqual(
      ['brainBee', 'computerScience', 'geography', 'math', 'science', 'spelling', 'vocabulary'],
    );
  });

  it('each question sits in the file of its own subject, and every subject has a file', () => {
    const files = import.meta.glob<{ default: Question[] }>('./bank/*.json', { eager: true });
    const misplaced: string[] = [];
    for (const [path, mod] of Object.entries(files)) {
      const subject = path.replace('./bank/', '').replace('.json', '');
      for (const q of mod.default) if (q.subject !== subject) misplaced.push(`${q.id} is ${q.subject} but in ${path}`);
    }
    expect(misplaced).toEqual([]);
    expect(Object.keys(files).map(p => p.replace('./bank/', '').replace('.json', '')).sort()).toEqual([...SUBJECT_IDS].sort());
  });

  it('every question uses an approved topic, and every approved topic has questions', () => {
    const offList = builtIn.filter(q => !TOPICS[`${q.subject}/${q.level}`]?.includes(q.topic)).map(q => `${q.id}: ${q.subject}/${q.level}/${q.topic}`);
    expect(offList).toEqual([]);
    const used = new Set(builtIn.map(q => `${q.subject}/${q.level}/${q.topic}`));
    const empty = Object.entries(TOPICS).flatMap(([key, topics]) => topics.filter(t => !used.has(`${key}/${t}`)).map(t => `${key}/${t}`));
    expect(empty).toEqual([]);
  });

  it('every renamed topic points at an approved topic, and old names are no longer used', () => {
    const bad = Object.entries(RENAMED_TOPICS).filter(([oldKey, newTopic]) => {
      const [subject, level, oldTopic] = oldKey.split('/');
      const approved = TOPICS[`${subject}/${level}`] ?? [];
      return !approved.includes(newTopic) || approved.includes(oldTopic);
    });
    expect(bad).toEqual([]);
  });

  it('every topic has at least 60 questions, so a 15-question quiz can run several times without repeats', () => {
    const MIN_PER_TOPIC = 60;
    const counts = new Map<string, number>();
    for (const q of builtIn) {
      const key = `${q.subject}/${q.level}/${q.topic}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const short = Object.entries(TOPICS).flatMap(([pair, topics]) =>
      topics
        .map(t => ({ key: `${pair}/${t}`, n: counts.get(`${pair}/${t}`) ?? 0 }))
        .filter(x => x.n < MIN_PER_TOPIC)
        .map(x => `${x.key}: ${x.n}`),
    );
    expect(short).toEqual([]);
  });
});
