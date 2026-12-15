import type { Question } from './types';

export const SUBJECT_LABELS: Record<Question['subject'], string> = {
  science: 'Science',
  math: 'Math',
  geography: 'Geography',
  vocabulary: 'Vocabulary',
  spelling: 'Spelling',
  computerScience: 'Computer Science',
  brainBee: 'Neuroscience',
};

export function subjectLabel(subject: string): string {
  return SUBJECT_LABELS[subject as Question['subject']] ?? subject;
}
