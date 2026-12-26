// Checks the map of ideas against the built site: nothing missing, nothing out of order.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { BRANCHES, IDEAS, REFERENCE, ROUTES, ideaOf } from '../src/data/map.ts';
import { wire } from '../src/lib/map.ts';

const dist = new URL('../dist/', import.meta.url).pathname;
const ids = IDEAS.map((idea) => idea.id);
assert.equal(new Set(ids).size, ids.length, 'two ideas share an id');

for (const idea of IDEAS) {
  assert.ok(idea.places.length > 0, `${idea.id} has nowhere to read about it`);
  assert.ok(idea.line.length <= 90, `the line for ${idea.id} is too long to read at a glance`);
  for (const [need, why] of Object.entries(idea.needs)) {
    assert.ok(ids.includes(need), `${idea.id} builds on "${need}", which is not on the map`);
    assert.ok(ids.indexOf(need) < ids.indexOf(idea.id), `${idea.id} comes before ${need}, which it builds on`);
    assert.ok(why.length <= 110 && /[.?]$/.test(why), `say in one short sentence why ${idea.id} builds on ${need}`);
  }
}
// everything hangs from the first idea
for (const idea of IDEAS.slice(1)) assert.ok(Object.keys(idea.needs).length > 0, `${idea.id} is not connected to anything`);

for (const { id, stops } of ROUTES) {
  assert.equal(new Set(stops).size, stops.length, `the path "${id}" visits an idea twice`);
  stops.forEach((stop, i) => {
    for (const need of Object.keys(IDEAS.find((idea) => idea.id === stop).needs)) {
      assert.ok(!stops.includes(need) || stops.indexOf(need) < i, `the path "${id}" visits ${stop} before ${need}`);
    }
  });
}
// the 3D path is the series, in its own order
const series = readFileSync(`${dist}inference-3d.html`, 'utf8');
const chapters = [...series.matchAll(/<a href="\/inference-3d\/([\w-]+)"[^>]*><span class="num"/g)].map((m) => m[1]);
assert.deepEqual(ROUTES.find((r) => r.id === 'series').stops, [...new Set(chapters)], 'the 3D path and the chapters are in a different order');

// every page of the site can be reached from the map itself, without the rail
const html = readFileSync(`${dist}map.html`, 'utf8');
const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
const linked = new Set([...main.matchAll(/href="([^"#]+)/g)].map((m) => m[1]));
const pages = ['notes', 'lab', 'inference-3d', 'inference-engineering'].flatMap((dir) =>
  readdirSync(`${dist}${dir}`).filter((f) => f.endsWith('.html') && f !== 'index.html').map((f) => `/${dir}/${f.slice(0, -5)}`),
);
const missing = pages.filter((page) => !linked.has(page));
assert.deepEqual(missing, [], 'pages that are not on the map; add them to src/data/map.ts');
for (const page of REFERENCE) assert.ok(linked.has(`/${page}`), `${page} is not linked under the map`);
for (const page of pages.map((p) => p.slice(1)).filter((p) => p.startsWith('lab/'))) assert.ok(ideaOf(page), `${page} has no idea to point back to`);

// lines: they start and end where the ideas are, and never leave the space they were given
const spot = (x, y) => ({ x, y, r: 11, right: x + 140 });
for (const [a, b] of [[spot(40, 20), spot(40, 60)], [spot(40, 20), spot(40, 900)], [spot(40, 20), spot(240, 90)], [spot(440, 200), spot(40, 20)], [spot(0, 0), spot(0, 0)]]) {
  const n = wire(a, b, 30).match(/-?[\d.]+/g).map(Number);
  assert.ok(n.length === 8 && n.every(Number.isFinite), 'a line has a broken number in it');
  assert.ok(n[1] === a.y && n[7] === b.y, 'a line does not start or end beside its idea');
  for (let t = 0; t <= 1; t += 0.05) {
    const x = (1 - t) ** 3 * n[0] + 3 * (1 - t) ** 2 * t * n[2] + 3 * (1 - t) * t * t * n[4] + t ** 3 * n[6];
    assert.ok(x > Math.min(a.x, b.x) - 11 - 31, 'a line swings out too far');
  }
}
console.log(`The map holds all ${pages.length} pages: ${IDEAS.length} ideas on ${BRANCHES.length} branches, ${ROUTES.length} paths in the right order.`);
