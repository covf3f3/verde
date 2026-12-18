/**
 * The math review table (design doc B8): every skill, rung, sample problem, wrong choice and its
 * misconception with source, on one page, so someone other than its author can check it against the
 * standards before students see it (AI Values: team review rule).
 * Run: npx tsx tools/review/build_review.ts  ->  tools/review/out/verde-math-review.html
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_PACKS, generate, MISCONCEPTIONS, PACKS, SKILLS } from '../../src/math';
import type { SkillId } from '../../src/math';
import { PLACEMENT_WINDOW, UP_AFTER, UP_IN_PLACEMENT, DOWN_AFTER } from '../../src/math/ladder';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const SRC: Record<string, string> = { framework: 'FCPS framework', im: 'Illustrative Math (curated)', eedi: 'Eedi (approximate match)', teacher: 'Seen by Sean in student work', claude: 'Claude, unconfirmed (review after Lesson 17)' };
const badge = (m: string) => {
  const mc = MISCONCEPTIONS[m];
  return `<span class="mis" title="${esc(mc.label)}">${esc(mc.label)} <em>${mc.source.map((s) => SRC[s]).join(' + ')}</em></span>`;
};

const SAMPLES = 3;
let body = '';
for (const k of Object.keys(SKILLS) as SkillId[]) {
  const sk = SKILLS[k];
  const packs = PACKS.filter((p) => p.skills[k]).map((p) => `${p.name}${p.openByDefault ? '' : ' (closed for now)'}`).join('; ');
  body += `<section><h2>${esc(sk.name)} <span class="std">${sk.standard}</span></h2><p class="where">In the game: ${esc(sk.where)}. Pack: ${esc(packs)}.</p>`;
  for (const rung of sk.rungs) {
    body += `<div class="rung"><h3>Rung ${rung.n}: ${esc(rung.name)}</h3><p class="ex">Example: ${esc(rung.example)}${rung.root ? ` · stands on ${esc(rung.root)}` : ''}</p><table><thead><tr><th>Problem</th><th>Answer</th><th>Wrong choices, and the misconception each one tests</th></tr></thead><tbody>`;
    for (let i = 0; i < SAMPLES; i++) {
      const p = generate(k, rung.n, 7000 + i * 977 + rung.n);
      const wrong = p.choices.filter((c) => !c.correct).map((c) => `<div><b>${esc(c.label)}</b> ${c.misconception ? badge(c.misconception) : '<span class="mis plain">no named misconception</span>'}</div>`).join('');
      body += `<tr><td>${esc(p.ask)}<details><summary>Worked example</summary><ol>${p.worked.map((w) => `<li>${esc(w)}</li>`).join('')}</ol></details></td><td class="ans">${esc(p.answer.display)}</td><td>${wrong}</td></tr>`;
    }
    body += '</tbody></table></div>';
  }
  body += '</section>';
}

const legend = Object.values(MISCONCEPTIONS)
  .map((m) => `<tr><td>${esc(m.label)}</td><td>${m.source.map((s) => SRC[s]).join(' + ')}</td><td>${esc(m.note ?? '')}</td></tr>`)
  .join('');

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Verde math review</title>
<style>
:root{--ink:#1f2a24;--muted:#56665c;--leaf:#2f7d4f;--line:#d6e6da;--bg:#f7fbf6;--card:#fff;--warn:#8a5a00}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.45 "Segoe UI",Verdana,sans-serif}
.wrap{max-width:1100px;margin:0 auto;padding:24px 16px 64px}
h1{margin:0 0 4px;color:#1d5236;font-size:28px}h2{margin:36px 0 4px;color:#1d5236;font-size:21px}.std{font-size:14px;color:var(--muted);font-weight:600;margin-left:6px}
h3{margin:18px 0 2px;font-size:16px}.where,.ex{margin:2px 0;color:var(--muted)}.lead{color:var(--muted);max-width:820px}
.box{background:var(--card);border:1.5px solid var(--line);border-radius:12px;padding:12px 16px;margin:14px 0}
table{width:100%;border-collapse:collapse;background:var(--card);border:1px solid var(--line);border-radius:10px;overflow:hidden;margin-top:6px}
th,td{text-align:left;vertical-align:top;padding:8px 10px;border-bottom:1px solid var(--line)}th{background:#eaf4ec;font-size:13px}
td.ans{font-weight:700;white-space:nowrap}.mis{display:inline-block;font-size:12.5px;color:#34443a;margin-left:4px}.mis em{color:var(--muted);font-style:normal}
.mis.plain{color:var(--muted)}details{margin-top:4px;font-size:13px;color:var(--muted)}summary{cursor:pointer}ol{margin:4px 0 0 18px;padding:0}
.flag{color:var(--warn)}
@media (max-width:700px){th:nth-child(3),td:nth-child(3){display:none}}
</style></head><body><div class="wrap">
<h1>Verde math review</h1>
<p class="lead">Every skill the First Harvest milestone uses, rung by rung, with sample problems straight from the engine. Every wrong choice comes from a named misconception, with where it came from. The order of rungs is a recommendation: skill sequence is the teacher's call.</p>
<div class="box"><b>How the ladder moves.</b> Every skill starts on rung 1, a step below grade level. During a student's first ${PLACEMENT_WINDOW} problems on a skill, ${UP_IN_PLACEMENT} in a row right on the first try, on their own, moves them up; after that it takes ${UP_AFTER} in a row. ${DOWN_AFTER} misses in a row (wrong after a second try) moves down a rung, never below 1. Right on a second try, or after using help, never moves them down. Help is free. The game never says "mastered."</div>
<div class="box"><b>Packs open now:</b> ${PACKS.filter((p) => DEFAULT_PACKS.includes(p.id)).map((p) => esc(p.name)).join('; ')}.${PACKS.some((p) => !DEFAULT_PACKS.includes(p.id)) ? ` <span class="flag"><b>Closed:</b> ${PACKS.filter((p) => !DEFAULT_PACKS.includes(p.id)).map((p) => `${esc(p.name)} (${esc(p.note)})`).join('; ')}</span>` : ''}</div>
<div class="box"><b>Checked by machine:</b> ${(Object.values(SKILLS).reduce((n, sk) => n + sk.rungs.length, 0) * 400).toLocaleString('en-US')} generated problems (400 per rung) re-solved by an independent Python solver: answers, wrong choices, rung limits, Unit 3 EOU items excluded, banned phrasing ("add a zero," "count the decimal places," filler praise), and read-aloud words for every line. A machine check doesn't replace a teacher's read against the standard.</div>
${body}
<h2>Misconceptions and sources</h2>
<p class="lead">Learning Commons pulled 12/18/2026. "Eedi" rows are matched by text similarity, so they're weaker evidence than the framework or curated Illustrative Mathematics. Rows marked "Seen by Sean in student work" were proposed without an outside source and confirmed by the teacher's own error data on 12/18/2026. Rows marked "Claude, unconfirmed" (dividing decimals) have no outside source yet; the teacher chose to use them and review them after Lesson 17.</p>
<table><thead><tr><th>Misconception</th><th>Source</th><th>Specifically</th></tr></thead><tbody>${legend}</tbody></table>
</div></body></html>`;

const out = join(dirname(fileURLToPath(import.meta.url)), 'out');
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'verde-math-review.html'), html);
console.log('wrote', join(out, 'verde-math-review.html'), Math.round(html.length / 1024), 'KB');
