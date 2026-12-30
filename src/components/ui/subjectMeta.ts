import type { SubjectId } from '@/types';

/** Three-letter hardware codes used as quiet subject identifiers in the rail, index and ledgers. */
export const SUBJECT_CODES: Readonly<Record<SubjectId, string>> = {
  physics: 'PHY',
  chemistry: 'CHE',
  botany: 'BOT',
  zoology: 'ZOO',
};
