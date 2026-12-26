// Renders 3D scenes to PNG without a browser, to look at them while working on one.
//
//   node scripts/scene-sheet.mjs <out folder> [scene ...] [--dark] [--phone] [--all-steps]
//
// Colours come from global.css. sharp's SVG renderer knows neither var() nor color-mix(), so both
// are worked out here first. Fonts are whatever the system has, so text widths are approximate.
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { rolldown } from 'rolldown';

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const [out, ...names] = args.filter((a) => !a.startsWith('--'));
mkdirSync(out, { recursive: true });

const build = await rolldown({ input: new URL('../src/lib/scenes/sheet.ts', import.meta.url).pathname, logLevel: 'silent' });
const { output } = await build.generate({ format: 'esm' });
const { scenes, begin, reach, draw, framing, markup } = await import(`data:text/javascript;base64,${Buffer.from(output[0].code).toString('base64')}`);

const css = readFileSync(new URL('../src/styles/global.css', import.meta.url), 'utf8');
const vars = {};
const collect = (block) => {
  for (const [, k, v] of block.matchAll(/(--[\w-]+):\s*([^;]+);/g)) vars[k] = v.replace(/\/\*.*?\*\//g, '').trim();
};
collect(css.match(/:root \{([\s\S]*?)\n\}/)[1]);
if (flag('dark')) collect(css.match(/:root\[data-theme='dark'\] \{([\s\S]*?)\n\}/)[1]);

const toLab = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const toHex = ([L, a, b]) => {
  const [l, m, s] = [L + 0.3963377774 * a + 0.2158037573 * b, L - 0.1055613458 * a - 0.0638541728 * b, L - 0.0894841775 * a - 1.291485548 * b].map((x) => x ** 3);
  return '#' + [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
    .map((c) => Math.round(255 * Math.min(1, Math.max(0, c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055))).toString(16).padStart(2, '0')).join('');
};
const resolve = (text, own = {}) => {
  let t = text;
  for (let i = 0; i < 6 && t.includes('var('); i++) t = t.replace(/var\((--[\w-]+)\)/g, (_, k) => own[k] ?? vars[k] ?? '#ff00ff');
  return t.replace(/color-mix\(in oklab, (#\w{6}) (\d+)%, (#\w{6})\)/g, (_, a, p, b) => {
    const [x, y] = [toLab(a), toLab(b)];
    return toHex(x.map((v, i) => (v * p + y[i] * (100 - p)) / 100));
  });
};
// one set of face rules per material, because the renderer cannot inherit --s
const solidCss = css.slice(css.indexOf('/* ---------- solids'), css.indexOf('.visually-hidden {')).replace(/\/\*.*?\*\//g, '');
const tones = [...solidCss.matchAll(/\.t-(\w+) \{\s*--s: var\((--[\w-]+)\)/g)].map(([, t, v]) => [t, vars[v]]);
let sheet = '';
for (const [, selector, body] of solidCss.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
  if (body.includes('--s:')) continue;
  const list = selector.trim().replace(/\.solid /g, '').split(/,(?![^(]*\))/).map((s) => s.trim());
  const flat = list.flatMap((s) => {
    const is = s.match(/^(.*):is\(([^)]*)\)(.*)$/);
    return is ? is[2].split(',').map((x) => `${is[1]}${x.trim()}${is[3]}`) : [s];
  });
  if (body.includes('var(--s)')) for (const [tone, hex] of tones) sheet += `${flat.map((s) => `${s}.t-${tone}`).join(',')}{${resolve(body, { '--s': hex })}}\n`;
  else sheet += `${flat.join(',')}{${resolve(body)}}\n`;
}
sheet = sheet.replaceAll(vars['--font-mono'], 'Menlo');

const width = flag('phone') ? 350 : 800;
await Promise.all(
  (names.length ? names : Object.keys(scenes)).map(async (name) => {
    const scene = scenes[name];
    const count = scene.steps?.length ?? 1;
    const steps = flag('all-steps') ? [...Array(count).keys()] : [Math.min(count - 1, Math.floor(count / 2))];
    const height = Math.round(width * scene.shape[flag('phone') ? 1 : 0]);
    const gap = 8;
    const across = Math.min(steps.length, flag('phone') ? 4 : 2);
    const tiles = steps.map((step, i) => {
      const picture = scene.build({ ...begin(scene), ...scene.tour?.[step].set, step });
      const points = reach(scene);
      const view = framing(scene.camera, points, picture.focus);
      const inner = markup(draw(picture.solids, scene.camera, { width, height, points, view, pad: scene.pad }));
      return `<svg x="${(i % across) * (width + gap)}" y="${Math.floor(i / across) * (height + gap)}" width="${width}" height="${height}" overflow="hidden"><rect width="100%" height="100%" fill="${vars['--field']}"/>${inner}</svg>`;
    });
    const W = across * (width + gap) - gap;
    const H = Math.ceil(steps.length / across) * (height + gap) - gap;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><style>${sheet}</style><rect width="100%" height="100%" fill="#888"/>${tiles.join('')}</svg>`;
    const file = join(out, `${name}${flag('dark') ? '-dark' : ''}${flag('phone') ? '-phone' : ''}.png`);
    await sharp(Buffer.from(svg)).png().toFile(file);
    console.log(file);
  }),
);
