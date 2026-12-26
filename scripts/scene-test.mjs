// Checks the 3D scenes without a browser.
//
//   node scripts/scene-test.mjs
//
// Every scene is built at every step and at the ends of every control, then drawn at a wide and a
// phone width. It fails if a number is broken, two solids share an id, a word is cut off at the
// edge, or two words sit on top of each other. Then it checks the sums the captions rely on.
import assert from 'node:assert/strict';
import { rolldown } from 'rolldown';

const build = await rolldown({ input: new URL('../src/lib/scenes/sheet.ts', import.meta.url).pathname, logLevel: 'silent' });
const { output } = await build.generate({ format: 'esm' });
const S = await import(`data:text/javascript;base64,${Buffer.from(output[0].code).toString('base64')}`);

const problems = new Set();
const near = (a, b, slack = 0.01) => assert.ok(Math.abs(a - b) <= slack * Math.abs(b), `${a} is not close to ${b}`);
let drawn = 0;

/** The box a label fills on screen, from the width of the mono typeface. */
function span(shape) {
  const { x, y, 'text-anchor': anchor = 'start' } = shape.attrs;
  const wide = [...shape.text].length * 7.3;
  const left = Number(x) - (anchor === 'middle' ? wide / 2 : anchor === 'end' ? wide : 0);
  return { left, right: left + wide, top: Number(y) - 10, bottom: Number(y) + 3, text: shape.text };
}

for (const [name, scene] of Object.entries(S.scenes)) {
  const controls = scene.controls ?? [];
  const { step: _, ...start } = S.begin(scene);
  const settings = [start];
  for (const c of controls) for (const value of c.options ? c.options.keys() : [c.min, (c.min + c.max) / 2, c.max]) settings.push({ ...start, [c.id]: value });
  const stops = scene.tour ?? [];
  for (const { name: stop, set = {}, say = '' } of stops) {
    for (const [id, value] of Object.entries(set)) {
      const c = controls.find((c) => c.id === id);
      const ok = c && (c.options ? value in c.options : value >= c.min && value <= c.max && Number.isInteger((value - c.min) / (c.step ?? 1)));
      if (!ok) problems.add(`${name}, stop "${stop}": the control "${id}" cannot be set to ${value}`);
    }
    if (/NaN|undefined|Infinity|—|\s\s/.test(say)) problems.add(`${name}, stop "${stop}": odd text "${say.slice(0, 120)}"`);
    if (say.length > 330) problems.add(`${name}, stop "${stop}": ${say.length} letters is too much to read next to a picture`);
    settings.push({ ...start, ...set });
  }
  for (const setting of settings) {
    for (let step = 0; step < (stops.length ? 1 : scene.steps?.length ?? 1); step++) {
      const where = `${name} step ${step} ${JSON.stringify(setting)}`;
      const picture = scene.build({ step, ...setting });
      const ids = picture.solids.map((s) => s.id);
      if (new Set(ids).size !== ids.length) problems.add(`${where}: two solids share the id ${ids.find((id, i) => ids.indexOf(id) !== i)}`);
      const words = [picture.say, ...(picture.facts ?? []).flat()].join(' ');
      if (!picture.say || /NaN|undefined|Infinity|—|\s\s/.test(words)) problems.add(`${where}: odd text "${words.slice(0, 120)}"`);
      for (const width of [760, 340]) {
        const height = Math.round(width * scene.shape[width < 520 ? 1 : 0]);
        const shapes = S.draw(picture.solids, scene.camera, { width, height, points: S.reach(scene), view: S.framing(scene.camera, S.reach(scene), picture.focus), pad: scene.pad });
        drawn++;
        if (/NaN|undefined|Infinity/.test(S.markup(shapes))) problems.add(`${where}: broken number in the drawing`);
        const labels = shapes.filter((s) => s.tag === 'text' && /\blabel\b/.test(s.attrs.class)).map(span);
        for (const l of labels) if (l.left < -2 || l.right > width + 2 || l.top < -2 || l.bottom > height + 2) problems.add(`${name} at ${width}px: "${l.text}" is cut off`);
        labels.forEach((a, i) =>
          labels.slice(i + 1).forEach((b) => {
            const over = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            if (over > 4 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4) problems.add(`${name} at ${width}px: "${a.text}" and "${b.text}" overlap`);
          }),
        );
      }
    }
  }
}

// ---------- the sums ----------
const [fixed, moving] = [S.schedule(false), S.schedule(true)];
assert.equal(Math.max(...fixed.map((j) => j.end)), 14);
assert.equal(Math.max(...moving.map((j) => j.end)), 11);
for (const plan of [fixed, moving])
  plan.forEach((a, i) => plan.slice(i + 1).forEach((b) => assert.ok(a.seat !== b.seat || a.end <= b.start || b.end <= a.start, `${a.id} and ${b.id} share a seat`)));

near(S.cacheGb(1, 8), 2.684);
assert.equal(S.limit(16, 1, 16).fits, false);
near(S.limit(8, 1, 16).total, 3350 / (70 + 2.684));
near(S.limit(4, 8, 16).total, (8 * 3350) / (35 + 8 * 2.684));
near(S.ceiling(S.DEVICES.m5, 4), 38.25);

const good = (plan, bar) => S.routed(plan, bar).filter((q) => q.right).length;
const cost = (plan, bar) => S.routed(plan, bar).reduce((sum, q) => sum + q.cost, 0);
assert.ok(good(0, 0.5) > good(2, 0.5) - 1 && good(2, 0.5) > good(1, 0.5), 'the router should land between small and large');
assert.ok(cost(1, 0.5) < cost(2, 0.5) && cost(2, 0.5) < cost(0, 0.5));

const miss = (bits, perRow) => {
  const [full, now] = [S.rounded(32, false).flat(), S.rounded(bits, perRow).flat()];
  return full.reduce((sum, w, i) => sum + Math.abs(w - now[i]), 0);
};
assert.ok(miss(8, false) < miss(4, false) && miss(4, false) < miss(3, false) && miss(3, false) < miss(2, false));
for (const bits of [8, 4, 3]) assert.ok(miss(bits, true) < miss(bits, false), `a ruler for each row should miss by less at ${bits} bits`);

const time = (d, read, write) => read / d.read + write / d.write;
const [mac, rtx] = ['MacBook', 'RTX 4090'].map((n) => S.EDGE.find((d) => d.name === n));
assert.ok(time(mac, 1000, 250) < time(rtx, 1000, 250) && time(mac, 8000, 10) > time(rtx, 8000, 10));

if (problems.size) {
  console.error(`${problems.size} problem(s) in the scenes:\n` + [...problems].map((p) => `  - ${p}`).join('\n'));
  process.exit(1);
}
console.log(`Scenes passed: ${Object.keys(S.scenes).length} scenes drawn ${drawn} ways, and the sums behind them hold.`);
