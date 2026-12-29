import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** A stand-in for Apps Script user storage that enforces Google's limits: 9 KB a value, 500 KB a store. */
function fakeStore() {
  const data: Record<string, string> = {};
  const size = () => Object.entries(data).reduce((n, [k, v]) => n + k.length + v.length, 0);
  const check = () => {
    for (const v of Object.values(data)) if (v.length > 9 * 1024) throw new Error('value over 9 KB');
    if (size() > 500 * 1024) throw new Error('store over 500 KB');
  };
  return {
    data,
    size,
    api: {
      getProperties: () => ({ ...data }),
      getProperty: (k: string) => (k in data ? data[k] : null),
      setProperty: (k: string, v: string) => { data[k] = String(v); check(); },
      setProperties: (o: Record<string, string>) => { for (const [k, v] of Object.entries(o)) data[k] = String(v); check(); },
      deleteProperty: (k: string) => { delete data[k]; },
    },
  };
}

function load(store = fakeStore(), owner: Record<string, string> = {}) {
  const src = readFileSync(new URL('../launcher/apps-script/server.js', import.meta.url), 'utf8');
  let served = '';
  const HtmlService = {
    XFrameOptionsMode: { ALLOWALL: 'ALLOWALL' },
    createHtmlOutput(h: string) { served = h; const o = { setTitle: () => o, addMetaTag: () => o, setXFrameOptionsMode: () => o }; return o; },
  };
  const PropertiesService = { getUserProperties: () => store.api, getScriptProperties: () => ({ getProperty: (k: string) => owner[k] ?? null }) };
  const PAGE = "var PREVIEW = '__VERDE_PREVIEW__'; var JOIN = '__VERDE_JOIN__';";
  const fns = new Function('PropertiesService', 'HtmlService', 'PAGE',
    `${src}; return { doGet, verdeList, verdeLoad, verdeSave, verdeRemove, verdeClass };`)(PropertiesService, HtmlService, PAGE);
  return { ...fns, store, served: () => served };
}

const code = (n: number, ch = 'A') => {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let s = '';
  for (let i = 0; i < n; i++) s += abc[(i * 7 + ch.charCodeAt(0)) % 64];
  return s;
};

describe('Apps Script launcher: saves in the student account', () => {
  it('saves and loads a small save in one piece', () => {
    const g = load();
    const r = g.verdeSave('realm-1', code(3930), { seq: 100, label: 'Mossmere', game: 'E' });
    expect(r.ok).toBe(true);
    expect(r.meta.chunks).toBe(1);
    expect(g.verdeLoad('realm-1').data).toBe(code(3930));
    expect(g.verdeList().map((m: { slot: string }) => m.slot)).toEqual(['realm-1']);
  });

  it('splits a large save under the 9 KB limit and puts it back together', () => {
    const g = load();
    const big = code(20000, 'q');
    expect(g.verdeSave('realm-1', big, { seq: 5 }).meta.chunks).toBe(3);
    expect(g.verdeLoad('realm-1').data).toBe(big);
  });

  it('never lets an older save replace a newer one', () => {
    const g = load();
    g.verdeSave('realm-1', code(500, 'a'), { seq: 200 });
    const r = g.verdeSave('realm-1', code(500, 'b'), { seq: 150 });
    expect(r.stale).toBe(true);
    expect(r.meta.seq).toBe(200);
    expect(g.verdeLoad('realm-1').data).toBe(code(500, 'a'));
  });

  it('cleans up the pieces of older saves', () => {
    const g = load();
    g.verdeSave('realm-1', code(20000), { seq: 1 });
    g.verdeSave('realm-1', code(100), { seq: 2 });
    expect(Object.keys(g.store.data).filter((k) => k.startsWith('v1:realm-1:')).sort()).toEqual(['v1:realm-1:2:0', 'v1:realm-1:meta']);
  });

  it('stays under 500 KB with every slot full of the largest saves', () => {
    const g = load();
    for (let s = 1; s <= 4; s++) g.verdeSave(`realm-${s}`, code(60000, String(s)), { seq: s });
    for (let s = 1; s <= 4; s++) g.verdeSave(`realm-${s}`, code(60000, String(s + 4)), { seq: 10 + s });
    expect(g.store.size()).toBeLessThan(300 * 1024);
    expect(() => g.verdeSave('realm-5', code(10), { seq: 1 })).toThrow(/full/);
  });

  it('refuses things that are not save codes', () => {
    const g = load();
    expect(() => g.verdeSave('realm-1', '<script>', { seq: 1 })).toThrow(/not a save code/);
    expect(() => g.verdeSave('realm-1', '', { seq: 1 })).toThrow(/not a save code/);
    expect(() => g.verdeSave('realm-1', code(60001), { seq: 1 })).toThrow(/too large/);
    expect(() => g.verdeSave('Realm 1', code(10), { seq: 1 })).toThrow(/slot/);
    expect(() => g.verdeSave('realm-1', code(10), {})).toThrow(/number/);
    expect(() => g.verdeLoad('../x')).toThrow(/slot/);
  });

  it('reports a save with missing pieces as incomplete instead of handing back half of it', () => {
    const g = load();
    g.verdeSave('realm-1', code(20000), { seq: 9 });
    delete g.store.data['v1:realm-1:9:1'];
    const r = g.verdeLoad('realm-1');
    expect(r.data).toBeNull();
    expect(r.meta.seq).toBe(9);
  });

  it('removes a slot, and clears the 12/18 save-check leftovers', () => {
    const g = load();
    g.store.data['verde-check-visits'] = '{"n":4}';
    g.store.data['verde-check-save'] = 'abc';
    g.verdeSave('realm-1', code(100), { seq: 1 });
    expect(g.verdeList()).toHaveLength(1);
    expect(g.store.data['verde-check-visits']).toBeUndefined();
    g.verdeRemove('realm-1');
    expect(g.verdeLoad('realm-1')).toBeNull();
    expect(Object.keys(g.store.data)).toEqual([]);
  });

  it('accepts a preview only when it is a full commit SHA', () => {
    const g = load();
    g.doGet({ parameter: { preview: 'a'.repeat(40) } });
    expect(g.served()).toContain(`'${'a'.repeat(40)}'`);
    g.doGet({ parameter: { preview: "main'; alert(1)//" } });
    expect(g.served()).toContain("var PREVIEW = '';");
    g.doGet(undefined);
    expect(g.served()).toContain("var PREVIEW = '';");
  });

  it('puts a class from its link on the page, and nothing else that was in the address (M4a)', () => {
    const g = load(), join = (x: unknown) => { g.doGet({ parameter: { class: x } }); return /JOIN = '([^']*)'/.exec(g.served())![1]; };
    expect([join('TULIP27'), join('tulip 27'), join(undefined), join('no'), join('A'.repeat(40))]).toEqual(['TULIP27', 'TULIP27', '', '', '']);
    expect(join("x'; alert(1)//")).toBe('XALERT1'); // letters and numbers only, and no class has that code
  });
  it('in link mode, tells only someone with a real class’s code that classes are on (M4a)', () => {
    const long = `VC1.${'a'.repeat(40)}`, ask = (mode: string | null, code: string) => load(fakeStore(), { 'class-TULIP27': long, ...(mode ? { classes: mode } : {}) }).verdeClass(code);
    expect(ask('link', '')).toEqual({ mode: 'off', info: null });
    expect(ask('link', 'ROSE11')).toEqual({ mode: 'off', info: null });
    expect(ask('link', 'tulip27')).toEqual({ mode: 'send', info: long });
    expect(ask(null, 'TULIP27')).toEqual({ mode: 'off', info: null });
    expect(ask('send', '')).toEqual({ mode: 'send', info: null });
  });

  it('the built Code.gs asks for no permission beyond Apps Script storage and reads no identity', () => {
    const built = readFileSync(new URL('../launcher/apps-script/Code.gs', import.meta.url), 'utf8');
    const services = new Set(built.match(/\b[A-Z][A-Za-z]*(?:App|Service)\b/g));
    expect([...services].sort()).toEqual(['HtmlService', 'PropertiesService']);
    expect(built).not.toMatch(/Session\.|getActiveUser|getEffectiveUser|getEmail/);
  });
});
