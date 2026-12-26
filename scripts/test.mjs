// Runs every check on the built site side by side. `npm test` builds first, then calls this.
import { spawn } from 'node:child_process';

const PARTS = 3;
const jobs = [
  ['lessons', 'scripts/lab-test.mjs'],
  ['scenes', 'scripts/scene-test.mjs'],
  ['map', 'scripts/map-test.mjs'],
  ...Array.from({ length: PARTS }, (_, i) => [`pages ${i + 1} of ${PARTS}`, 'scripts/smoke.mjs', `--part=${i + 1}/${PARTS}`]),
];
const results = await Promise.all(
  jobs.map(
    ([name, ...args]) =>
      new Promise((done) => {
        let text = '';
        const child = spawn(process.execPath, args);
        child.stdout.on('data', (d) => (text += d));
        child.stderr.on('data', (d) => (text += d));
        child.on('close', (code) => done({ name, code, text }));
      }),
  ),
);
for (const { name, code, text } of results) console.log(`\n== ${name}: ${code === 0 ? 'passed' : 'FAILED'}\n${text.trim()}`);
process.exit(results.some((r) => r.code !== 0) ? 1 : 0);
