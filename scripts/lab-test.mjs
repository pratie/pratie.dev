import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lessons, labUrl } from '../src/data/lab.ts';
import { estimate, controls } from '../src/lib/fleet.ts';
import { calcs } from '../src/lib/calcs.ts';

const initial = estimate(controls.map(c => c[4]));
assert.equal(initial.daily, 2400);
assert.equal(initial.needed, 6);
assert.equal(initial.demand, 172800);
assert.equal(estimate([50,4,2,10,20,2]).copies, 12);
assert.equal(estimate([6,1,2,10,20,2]).capacity, 10);
assert.match(estimate([5,1,2,10,20,2]).lines.at(-1), /Below target/);
assert.match(estimate([6,1,2,10,0,2]).lines.at(-1), /No traffic/);
assert.equal(calcs.deadline({tickets:36000,hours:2,rate:1}).rows[1].text, '5');
assert.equal(calcs.latency({overhead:0,ttft:1000,tokens:51,tps:25}).rows.at(-1).text, '3.0 s');
assert.equal(lessons.length, 15);
for (const [index,lesson] of lessons.entries()) {
  const html = readFileSync('dist'+labUrl(index)+'.html','utf8');
  assert.ok(html.includes(lesson.ask));
  if(index) {
    const chapter = html.match(/href="(\/inference-engineering\/[^"]+)"[^>]*>Full chapter/)?.[1];
    assert.ok(chapter,lesson.name);
    assert.ok(readFileSync('dist'+chapter+'.html','utf8').includes('href="'+labUrl(index)+'"'));
  }
}
console.log('Lab calculations and lesson links passed.');
