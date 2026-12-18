/**
 * Verde · the teacher code check, kept apart from the screens so tests reach it.
 *
 * The game holds only a salted fingerprint (SHA-256) of the passphrase, never the passphrase. The
 * check ignores capitals and extra spaces. The repo is public, so tests use their own phrase.
 */
import { sha256 } from './sha256';

export const TEACHER_HASH = '5b87621f8efc81545564190b3c7560bdb374ca18086d246a34e7f4d9ba359bd9';

export function teacherFingerprint(pass: string): string {
  return sha256('verde-teacher-v1:' + pass.trim().toLowerCase().replace(/\s+/g, ' '));
}

/** True for the teacher passphrase, or (in the end-to-end test only) the test's own phrase. */
export function codeMatches(pass: string, testHash?: unknown): boolean {
  const f = teacherFingerprint(pass);
  return f === TEACHER_HASH || (typeof testHash === 'string' && testHash.length === 64 && f === testHash);
}
