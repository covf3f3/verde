/**
 * Verde · the class dashboard's demo (M4a): the same page the class book opens, with the made-up class in it. Safe to show anyone.
 *
 * Run:  npx tsx tools/launcher/build_dash_demo.ts <file.html>
 */
import { writeFileSync } from 'node:fs';
import { dashParts, demoData } from './build_class_book';

const out = process.argv[2], { css, script } = dashParts();
if (!out) { console.error('Name a file for the demo.'); process.exit(1); }
const page = `<title>Verde class dashboard</title>
<meta name="claude:search" content="A teacher's dashboard for Verde, a 5th-grade math game, shown with a made-up class. Pick a group or standards, then see every student at a glance, trends by week, whether Verde is meeting the goals set before class began, who is on which step, where the current pace leads, shared mistakes, a multiplication table of math facts from 0 to 10 with the tricky ones starred, and one student at a time. Green tables, line charts and small multiples. Also called the class book dashboard.">
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Next:wght@400;700&display=swap">
<style>${css}</style>
<div id="app"></div>
<script>${script.split('/*VERDE_DATA*/').join(`window.VERDE_DATA=${JSON.stringify(demoData()).replace(/</g, '\\u003c')};`)}</script>
`;
writeFileSync(out, page);
console.log(`wrote ${out} (${page.length.toLocaleString('en-US')} characters)`);
