/** The one line that decides which game students get (play/launch.js). The launcher's own test swaps this line for check E's, so it can't see a mistake here: on 12/23 an edit dropped `file`, and it still passed. */
import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..');
const line = /var GAME = \{ version: '([^']+)', ref: '([0-9a-f]{40})', file: '([^']+)' \};/.exec(readFileSync(join(root, 'play/launch.js'), 'utf8'));

describe('the line that picks the game', () => {
  it('names a version, a full commit and the game file', () => { expect(line).toBeTruthy(); expect(line![3]).toBe('play/game/verde.html'); });
  it('names a commit that holds that version of the game', () => {
    const [, version, ref, file] = line!;
    const html = execFileSync('git', ['show', `${ref}:${file}`], { cwd: root, encoding: 'utf8', maxBuffer: 40e6 });
    expect(html.length).toBeGreaterThan(1e6);
    expect(html).toContain(version);
  });
});
