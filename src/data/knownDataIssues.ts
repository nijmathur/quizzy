/**
 * Question ids whose explanation/question text contains leaked generation chatter
 * ("Hmm, let me recalc…", "that's index 2", "answer says 54" …). All 40 original entries were fixed on 2026-12-15.
 *
 * The list is empty. Do not add ids to it: fix the question instead. questions.test.ts fails if any question
 * has leaked text, or if an id listed here is already clean.
 */
export const KNOWN_LEAKED_EXPLANATIONS: readonly string[] = [];
