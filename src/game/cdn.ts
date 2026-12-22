/**
 * Verde · files the game loads from its own repo instead of carrying them: the music and the events' pictures.
 * Each comes from jsDelivr, pinned to the commit that added it (files at a commit never change, so a
 * Chromebook can keep them), through the same hosts the launcher uses. No imports here: music.ts loads early.
 */
const REPO = 'covf3f3/verde';

export function hosts(): string[] {
  try {
    const boot = (parent as unknown as { VERDE_BOOT?: { hosts?: string[] } }).VERDE_BOOT;
    if (boot?.hosts?.length) return boot.hosts;
  } catch { /* a frame from another place */ }
  return ['https://cdn.jsdelivr.net', 'https://fastly.jsdelivr.net', 'https://gcore.jsdelivr.net'];
}

export const cdnUrl = (host: string, ref: string, file: string) => `${host}/gh/${REPO}@${ref}/${file}`;
