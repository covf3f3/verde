/**
 * Verde · a class code: what it stands for, and the two places it can lead (M3l). It knows nothing about the realm, so realm.ts can
 * check a save with it; classlink.ts has the numbers that go, and classview.ts the screen.
 *
 * [Sean 12/24, 5:40 PM: "build the class code and the framework for eventually being able to go automatic pending
 * authorization. At first we can have the submit button like you suggested, but ideally it ends up automatic so Ms. Bohman and I
 * can analyze class data without having to do individual checks and stenography."]
 *
 * **Where the numbers go:** from the student's own Google sign-in to one teacher's own Google Drive. Never through this public
 * repo, Claude, or Sean's launcher (which only knows which Form a class code stands for).
 *
 * **Three switches, all off or empty until someone sets them** (launcher/apps-script/server.js, launcher/class-book/):
 *   1. The launcher's `classes` property: `off` (nothing shows), `link` (only for someone who opens a class's own link, M4a) or
 *      `send` (everyone has a place to type a code). Only the owner of the Verde script can set it, so nothing starts before the
 *      district says yes.
 *   2. The class: a teacher makes one, and the student joins it with the link or the code, and can leave.
 *   3. For automatic sending, the address of the teacher's own class book. It's in the class's line only after the teacher turns
 *      automatic sending on in their Sheet and the launcher's owner puts the new line in (M4b; until then `classes` had to say
 *      `auto` as well, which showed the code box to everybody. `auto` still works, and means the same as `send`).
 *
 * **No name is in what's sent:** not the ruler's, not the realm's, nothing the student typed. Google adds the sign-in's email
 * address on the teacher's side, because that's how the teacher knows whose numbers they are.
 */
export type ClassMode = 'off' | 'send' | 'auto';
/** What a class code stands for: the class's name, the teacher's Form (its id and the one question's number), and, for automatic sending, the teacher's class book. */
export interface ClassInfo { name: string; form: string; entry: string; book?: string }
/** What a realm keeps: the code the student typed, the class it stood for, and when numbers last went (`asked`: the Form was opened; `sent`: the class book said it has them). */
/** `missed`: how many times in a row the numbers tried to go by themselves and nobody answered (M4b). */
export interface MyClass { code: string; info: ClassInfo; asked?: string; sent?: string; missed?: number }

const FORM = /^[A-Za-z0-9_-]{20,120}$/, ENTRY = /^\d{4,14}$/, BOOK = /^https:\/\/script\.google\.com\/(a\/macros\/[a-z0-9.-]{3,60}|macros)\/s\/[A-Za-z0-9_-]{20,120}\/exec$/;
/** Only a Google Form and a Google script can be on the other end of a class code: nothing else is ever opened. */
export const infoOk = (x: unknown): x is ClassInfo => {
  const c = x as ClassInfo;
  return !!c && typeof c === 'object' && typeof c.name === 'string' && c.name.trim().length > 0 && c.name.length <= 60 && typeof c.form === 'string' && FORM.test(c.form) && typeof c.entry === 'string' && ENTRY.test(c.entry) && (c.book === undefined || (typeof c.book === 'string' && BOOK.test(c.book)));
};

const LONG = /^VC1\.([A-Za-z0-9_-]{20,2000})$/;
/** The long form of a class code, which the teacher's class book writes and the launcher looks up. Null for anything else. */
export function readClass(long: string): ClassInfo | null {
  const m = LONG.exec(long.trim());
  if (!m) return null;
  try {
    const bin = atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), x = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))) as Record<string, unknown>;
    const info = { name: x.n, form: x.f, entry: x.e, ...(x.b ? { book: x.b } : {}) };
    return infoOk(info) ? { ...info, name: info.name.trim() } : null;
  } catch { return null; }
}
/** The class in the link a student opened (…/exec?class=TULIP27), or nothing. The launcher puts it on its own page (M4a). */
export const linkedCode = (from: unknown): string => { const c = typeof from === 'string' ? tidyCode(from) : ''; return SHORT.test(c) ? c : ''; };
/** A short code as a student might type it ("tulip 27") the way the launcher keeps it (TULIP27). */
export const tidyCode = (x: string): string => x.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const SHORT = /^[A-Z0-9]{4,12}$/;

export const classOk = (x: unknown): x is MyClass => {
  const c = x as MyClass, day = (d: unknown) => d === undefined || (typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d));
  return !!c && typeof c === 'object' && typeof c.code === 'string' && c.code.length <= 12 && infoOk(c.info) && day(c.asked) && day(c.sent) && (c.missed === undefined || (Number.isInteger(c.missed) && c.missed > 0 && c.missed < 1000));
};

/** The teacher's Form with the numbers already in it. The student sees them there and presses Submit. */
export const formUrl = (c: ClassInfo, numbers: string): string => `https://docs.google.com/forms/d/e/${c.form}/viewform?usp=pp_url&entry.${c.entry}=${encodeURIComponent(numbers).replace(/%20/g, '+')}`;
/**
 * The teacher's class book, for automatic sending: only its address. The numbers never go in an address (M5) [Sean 12/31, 1:57 AM], because addresses stay
 * in browser history and in logs. They go in the body of a POST (classview.ts), and the class book reads nothing else (`doPost` in class-book/server.js).
 * The Form above can't work that way: Google fills one in from its address only, and posting to one would submit it without the student.
 */
export const bookUrl = (c: ClassInfo): string | null => c.book ?? null;

/** Whether this class's numbers go by themselves: the launcher has class codes on, and the class takes them. */
export const goesAlone = (mode: ClassMode, mine: MyClass | undefined): boolean => mode !== 'off' && !!mine?.info.book;
/** …and whether that's been getting through. After this many tries with no answer, the button is the way again. It keeps trying. */
export const MISSES = 3;
export const getsThrough = (mine: MyClass): boolean => (mine.missed ?? 0) < MISSES;
/** Whether they should go now: it's been a while. */
export const AUTO_MINUTES = 15;
export const autoDue = (mode: ClassMode, mine: MyClass | undefined, lastTry: number, now: number): boolean => goesAlone(mode, mine) && now - lastTry >= AUTO_MINUTES * 60000;
