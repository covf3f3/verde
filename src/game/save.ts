/**
 * Verde · saves.
 *
 * - Every action saves to the device at once (IndexedDB), because a teacher can close the tab
 *   remotely at any moment.
 * - The student's own Google account gets the save at the end of each turn and whenever the tab
 *   is hidden (parent.VERDE_ACCOUNT, from the Apps Script launcher). Account calls take ~1 s.
 * - The newest save wins, by its number (seq), so a student can switch Chromebooks.
 * - A save code (deflate + base64url) is the backup: copy it out, paste it back.
 * - Beside the realms, one more slot ('math') keeps the student's own math (M3t, player.ts), the same two ways: on the device at
 *   every change, in the account with the realm. The launcher has room for exactly these four.
 * Saves hold the names a student typed. They go only to the device and the student's own account.
 */
import type { RulerChoice } from './data';
import { choiceProblems } from './data';
import { realmProblem, type Realm } from './realm';
import { recordOf, recordOk, type MathRecord } from './player';

export const SLOTS = ['realm-1', 'realm-2', 'realm-3'] as const;
export type Slot = (typeof SLOTS)[number];

export interface SaveData {
  v: 1;
  seq: number;
  slot: Slot;
  createdAt: number;
  savedAt: number;
  ruler: RulerChoice;
  day: number;
  /** The realm after planting (city.ts). Saves from before the city screens have none; opening one starts a fresh realm. */
  realm?: Realm;
}

export interface SlotInfo { slot: Slot; seq: number; label: string; portrait?: string; where: ('device' | 'account')[] }

/** The slot with the student's own math, beside the realms. */
const MATH = 'math';

interface AccountMeta { slot: string; seq: number; label?: string }
export interface Account {
  available: boolean;
  list(): Promise<AccountMeta[]>;
  load(slot: string): Promise<{ meta: AccountMeta; data: string | null } | null>;
  save(slot: string, data: string, info: { seq: number; label: string; game: string }): Promise<{ ok?: boolean; stale?: boolean; meta: AccountMeta }>;
  remove(slot: string): Promise<boolean>;
  /** Class codes (M3l): whether they're on, and the long code a short one stands for. Missing on a launcher from before 12/24. */
  classInfo?(code?: string): Promise<{ mode: 'off' | 'send' | 'auto'; info: string | null }>;
}

/* ---------------------------------------------------------------- save codes */

const b64url = (bytes: Uint8Array) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64url = (s: string) => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

const pack = async (x: unknown): Promise<string> => b64url(await pipe(new TextEncoder().encode(JSON.stringify(x)), new CompressionStream('deflate-raw')));
const unpack = async (code: string): Promise<unknown> => JSON.parse(new TextDecoder().decode(await pipe(unb64url(code), new DecompressionStream('deflate-raw'))));

export const toCode = (data: SaveData): Promise<string> => pack(data);

/** Reads a save code back. Returns null (never throws) for anything that isn't a whole Verde save. */
export async function fromCode(code: string): Promise<SaveData | null> {
  try {
    const clean = code.replace(/\s+/g, '');
    if (!/^[A-Za-z0-9_-]+$/.test(clean)) return null;
    const d = (await unpack(clean)) as SaveData;
    if (d.v !== 1 || !SLOTS.includes(d.slot) || !(d.seq > 0) || choiceProblems(d.ruler).length) return null;
    if (d.realm !== undefined && realmProblem(d.realm)) return null;
    return d;
  } catch {
    return null;
  }
}

/* ---------------------------------------------------------------- the device */

function db(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open('verde', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('saves');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idb<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((res, rej) => {
    const req = fn(d.transaction('saves', mode).objectStore('saves'));
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

/* ---------------------------------------------------------------- the save keeper */

export function labelOf(d: SaveData): string {
  return `${d.ruler.title} ${d.ruler.name} of ${d.ruler.realm}`;
}

export class Saves {
  private dirty = new Set<Slot>();
  /** The shared math as this device last saw it: null when there is none, undefined before anyone has looked. */
  private math: MathRecord | null | undefined;
  private mathDirty = false;
  private last = 0;
  constructor(private account: Account | null, private game = 'm1') {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void this.flush(); });
  }

  get hasAccount(): boolean { return !!this.account?.available; }

  /** Class codes, from the launcher (M3l). Null when it can't answer: no account, no connection, or a launcher from before them. */
  async classInfo(code: string): Promise<{ mode: 'off' | 'send' | 'auto'; info: string | null } | null> {
    if (!this.hasAccount || !this.account!.classInfo) return null;
    try { return await this.account!.classInfo(code); } catch { return null; }
  }

  nextSeq(): number {
    this.last = Math.max(Date.now(), this.last + 1);
    return this.last;
  }

  private async device(slot: Slot): Promise<SaveData | null> {
    try { return ((await idb('readonly', (s) => s.get(slot))) as SaveData | undefined) || null; } catch { return null; }
  }

  /** Save to the device now; the account gets it at the next flush. */
  async save(d: SaveData): Promise<void> {
    d.seq = this.nextSeq();
    d.savedAt = Date.now();
    await idb('readwrite', (s) => s.put(d, d.slot));
    this.dirty.add(d.slot);
    await this.keepMath(d.realm);
  }

  /** The student's math goes in its own slot when it's newer than what's there. A realm somebody else plays has another id, and stays out. */
  private async keepMath(r: Realm | undefined): Promise<void> {
    const rec = r ? recordOf(r) : null, now = this.math;
    if (!rec || now === undefined || (now && (now.id !== rec.id || now.at >= rec.at))) return;
    this.math = rec;
    this.mathDirty = true;
    await idb('readwrite', (s) => s.put(rec, MATH));
  }

  /** Whose math the shared copy is (player.ts). */
  get mathId(): number | undefined { return this.math?.id; }

  /** The student's own math: the newest copy, from the device or the account. Null: there is none. Undefined: the account couldn't say. */
  async player(): Promise<MathRecord | null | undefined> {
    let local: MathRecord | null = null, asked = !this.hasAccount;
    try { const x = await idb('readonly', (s) => s.get(MATH)); if (recordOk(x)) local = x; } catch { /* none on this device */ }
    if (this.hasAccount) {
      try {
        const got = await this.account!.load(MATH), x = got?.data ? await unpack(got.data).catch(() => null) : null;
        asked = true;
        if (recordOk(x) && (!local || x.at > local.at)) { local = x; await idb('readwrite', (s) => s.put(x, MATH)); }
        else if (local && (!recordOk(x) || x.at < local.at)) this.mathDirty = true; // the account is behind
      } catch { /* the account is slow or away */ }
    }
    this.math = local ?? (asked ? null : undefined);
    return this.math;
  }

  /** Send changed saves to the account (end of turn, tab hidden). Never throws. */
  async flush(): Promise<boolean> {
    if (!this.hasAccount || (!this.dirty.size && !this.mathDirty)) return this.hasAccount;
    let ok = true;
    for (const slot of [...this.dirty]) {
      const d = await this.device(slot);
      if (!d) { this.dirty.delete(slot); continue; }
      try {
        await this.account!.save(slot, await toCode(d), { seq: d.seq, label: labelOf(d), game: this.game });
        this.dirty.delete(slot); // a "stale" answer means the account already has a newer save
      } catch { ok = false; }
    }
    if (this.mathDirty && this.math) {
      const m = this.math;
      try {
        await this.account!.save(MATH, await pack(m), { seq: m.at, label: 'Math steps', game: this.game });
        if (this.math === m) this.mathDirty = false;
      } catch { ok = false; }
    }
    return ok;
  }

  /** Every realm on this device or in the account, newest first. */
  async list(): Promise<SlotInfo[]> {
    const out = new Map<Slot, SlotInfo>();
    for (const slot of SLOTS) {
      const d = await this.device(slot);
      if (d) out.set(slot, { slot, seq: d.seq, label: labelOf(d), portrait: d.ruler.portrait, where: ['device'] });
    }
    if (this.hasAccount) {
      try {
        for (const m of await this.account!.list()) {
          if (!SLOTS.includes(m.slot as Slot)) continue;
          const slot = m.slot as Slot, have = out.get(slot);
          if (!have) out.set(slot, { slot, seq: m.seq, label: m.label || slot, where: ['account'] });
          else { have.where.push('account'); if (m.seq > have.seq) { have.seq = m.seq; have.label = m.label || have.label; } }
        }
      } catch { /* the account is slow or away; the device copies still work */ }
    }
    return [...out.values()].sort((a, b) => b.seq - a.seq);
  }

  /** The newest copy of a realm, from the device or the account. A newer account copy is kept on the device too. */
  async load(slot: Slot): Promise<SaveData | null> {
    const local = await this.device(slot);
    if (this.hasAccount) {
      try {
        const got = await this.account!.load(slot);
        if (got?.data && (!local || got.meta.seq > local.seq)) {
          const d = await fromCode(got.data);
          if (d) { await idb('readwrite', (s) => s.put(d, slot)); return d; }
        }
        if (local && (!got || got.meta.seq < local.seq)) this.dirty.add(slot); // the account is behind
      } catch { /* use the device copy */ }
    }
    return local;
  }

  async remove(slot: Slot): Promise<void> {
    await idb('readwrite', (s) => s.delete(slot));
    this.dirty.delete(slot);
    if (this.hasAccount) { try { await this.account!.remove(slot); } catch { /* try again next time */ } }
  }

  /** A realm from a save code goes into its own slot, or the first free one. */
  async importCode(code: string): Promise<SaveData | null> {
    const d = await fromCode(code);
    if (!d) return null;
    const used = new Set((await this.list()).map((s) => s.slot));
    if (used.has(d.slot)) {
      const free = SLOTS.find((s) => !used.has(s));
      const same = await this.load(d.slot);
      if (same && labelOf(same) === labelOf(d)) { /* the same realm: keep whichever is newer, but a demo starts over */ if (d.realm?.demo) d.seq = Math.max(d.seq, same.seq + 1); else if (same.seq >= d.seq) return same; }
      else if (free) d.slot = free;
      else return null;
    }
    await this.save(d);
    await this.flush();
    return d;
  }
}
