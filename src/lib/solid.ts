/**
 * A small 3D engine that draws with SVG.
 *
 * A scene is a list of solids: boxes, balls, lines and labels in world units, y pointing up.
 * `draw` projects them for a camera, sorts them back to front, and returns plain shapes. The server
 * prints those shapes as SVG for the first paint and the browser reuses the same function to turn,
 * step and animate the scene, so the two can never disagree. No WebGL and no library: colours come
 * from the page's own CSS variables, text on a face is real text, and it can be tested in Node.
 *
 * The projection has no perspective, so a face is an exact affine map and text sits flat on it.
 */

/**
 * What a solid is made of. The meaning is the same in every scene:
 * paper: a token or an empty place · weight: the model's own numbers · pen: the thing at work now
 * mark: kept for later, or attended to · warn: wasted or wrong · hl1..hl4: only to tell groups apart
 */
export type Tone = 'paper' | 'weight' | 'pen' | 'mark' | 'warn' | 'hl1' | 'hl2' | 'hl3' | 'hl4' | 'ghost';

interface Common {
  /** the same id in two steps means the same object: it glides from one place to the other */
  id: string;
  /** centre of the object on the ground plane, and the height of its base */
  x: number;
  y: number;
  z: number;
  /** 0..1 */
  alpha?: number;
  /** where it comes from when it first appears; it drops in from just above when left out */
  from?: [number, number, number];
}

export interface Box extends Common {
  kind: 'box';
  w: number;
  h: number;
  d: number;
  tone: Tone;
  /** text painted on the front, the top and the side */
  front?: string;
  top?: string;
  side?: string;
  /** height of the painted text in world units; it shrinks to fit the face */
  size?: number;
  /** a selection ring */
  ring?: boolean;
  href?: string;
}

export interface Ball extends Common {
  kind: 'ball';
  r: number;
  tone: Tone;
}

export interface Label extends Common {
  kind: 'label';
  text: string;
  tone?: 'ink' | 'soft' | 'pen' | 'warn';
  anchor?: 'start' | 'middle' | 'end';
  bold?: boolean;
  /** nudge on screen, in pixels */
  dx?: number;
  dy?: number;
}

export interface Line extends Common {
  kind: 'line';
  /** points relative to x, y, z */
  pts: [number, number, number][];
  tone: 'ink' | 'soft' | 'pen' | 'mark' | 'warn';
  /** stroke width in pixels */
  weight?: number;
  dash?: boolean;
  arrow?: boolean;
}

export type Solid = Box | Ball | Label | Line;

export interface Camera {
  /** degrees; 0 looks straight at the front, positive swings the camera to the right */
  yaw: number;
  /** degrees above the ground */
  pitch: number;
}

export interface Frame {
  width: number;
  height: number;
  /** every corner the scene ever uses (see `corners`); the picture is scaled to fit them all */
  points: V3[];
  /** room for labels around the scene, in pixels: top, right, bottom, left */
  pad?: [number, number, number, number];
  /** the part to fill the picture with (see `framing`); the whole scene when left out */
  view?: Span;
}

/** left, right, top and bottom of what the camera sees, in world units on the screen plane */
export type Span = [number, number, number, number];
/** Two opposite corners of a part of the scene to look at closely. */
export type Focus = [V3, V3];

/** One SVG element. `text` is its content when it is a <text>. */
export interface Shape {
  tag: 'path' | 'text' | 'circle';
  attrs: Record<string, string>;
  text?: string;
}

// ---------- builders, so scenes read as lists of things ----------

type Extra<T> = Partial<Omit<T, 'kind' | 'id' | 'x' | 'y' | 'z'>>;

export const box = (id: string, [x, y, z]: number[], [w, h, d]: number[], tone: Tone, extra: Extra<Box> = {}): Box => ({
  kind: 'box', id, x, y, z, w, h, d, tone, ...extra,
});
export const ball = (id: string, [x, y, z]: number[], r: number, tone: Tone, extra: Extra<Ball> = {}): Ball => ({
  kind: 'ball', id, x, y, z, r, tone, ...extra,
});
export const label = (id: string, [x, y, z]: number[], text: string, extra: Extra<Label> = {}): Label => ({
  kind: 'label', id, x, y, z, text, ...extra,
});
export const line = (id: string, pts: [number, number, number][], tone: Line['tone'], extra: Extra<Line> = {}): Line => ({
  kind: 'line', id, x: 0, y: 0, z: 0, pts, tone, ...extra,
});
/** A line that rises between its two ends, like a thrown ball. */
export function arc(id: string, a: number[], b: number[], rise: number, tone: Line['tone'], extra: Extra<Line> = {}): Line {
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + rise * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
  }
  return line(id, pts, tone, extra);
}

// ---------- projection ----------

type V3 = [number, number, number];
type V2 = [number, number];

interface Basis {
  right: V3;
  up: V3;
  /** from the scene towards the camera */
  eye: V3;
}

function basis({ yaw, pitch }: Camera): Basis {
  const a = (yaw * Math.PI) / 180;
  const b = (pitch * Math.PI) / 180;
  const [sa, ca, sb, cb] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b)];
  return { right: [ca, 0, -sa], up: [-sa * sb, cb, -ca * sb], eye: [sa * cb, sb, ca * cb] };
}

const dot3 = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

interface View extends Basis {
  scale: number;
  ox: number;
  oy: number;
}

/** What the camera has to show so that all these points are in the picture. */
export function framing(camera: Camera, points: V3[], focus?: Focus): Span {
  if (focus) points = [0, 1, 2, 3, 4, 5, 6, 7].map((i): V3 => [focus[i & 1][0], focus[(i >> 1) & 1][1], focus[i >> 2][2]]);
  const axes = basis(camera);
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const p of points) {
    const sx = dot3(p, axes.right);
    const sy = -dot3(p, axes.up);
    if (sx < x0) x0 = sx;
    if (sx > x1) x1 = sx;
    if (sy < y0) y0 = sy;
    if (sy > y1) y1 = sy;
  }
  return [x0, x1, y0, y1];
}

function fit(camera: Camera, { width, height, points, pad = [14, 14, 14, 14], view }: Frame): View {
  const axes = basis(camera);
  const [x0, x1, y0, y1] = view ?? framing(camera, points);
  const [top, right, bottom, left] = pad;
  const roomW = Math.max(40, width - left - right);
  const roomH = Math.max(40, height - top - bottom);
  const scale = Math.min(roomW / (x1 - x0), roomH / (y1 - y0));
  return {
    ...axes,
    scale,
    ox: left + (roomW - (x0 + x1) * scale) / 2,
    oy: top + (roomH - (y0 + y1) * scale) / 2,
  };
}

/** How far the sheet of paper reaches past the things standing on it. */
const SHEET = 0.55;

/** Every corner used by any of these arrangements, plus the sheet of paper they stand on. */
export function corners(arrangements: Solid[][]): V3[] {
  const seen = new Map<string, V3>();
  const lo: V3 = [Infinity, 0, Infinity];
  const hi: V3 = [-Infinity, 0, -Infinity];
  const add = (x: number, y: number, z: number, sheet = true) => {
    const p = [x, y, z].map((n) => Math.round(n * 20) / 20) as V3;
    seen.set(p.join(), p);
    if (!sheet) return;
    lo[0] = Math.min(lo[0], x);
    lo[2] = Math.min(lo[2], z);
    hi[0] = Math.max(hi[0], x);
    hi[2] = Math.max(hi[2], z);
  };
  for (const solids of arrangements)
    for (const s of solids) {
      if (s.kind === 'box')
        for (const x of [s.x - s.w / 2, s.x + s.w / 2])
          for (const z of [s.z - s.d / 2, s.z + s.d / 2]) {
            add(x, s.y, z);
            add(x, s.y + s.h, z);
          }
      else if (s.kind === 'ball') for (const k of [-s.r, s.r]) add(s.x + k, s.y + k, s.z);
      else if (s.kind === 'line') s.pts.forEach(([x, y, z]) => add(x + s.x, y + s.y, z + s.z, false));
      else add(s.x, s.y, s.z, false);
    }
  for (const x of [lo[0] - SHEET, hi[0] + SHEET]) for (const z of [lo[2] - SHEET, hi[2] + SHEET]) seen.set(`sheet${x},${z}`, [x, 0, z]);
  return [...seen.values()];
}

const project = (v: View, p: V3): V2 => [v.ox + v.scale * dot3(p, v.right), v.oy - v.scale * dot3(p, v.up)];

const f1 = (n: number) => (Math.round(n * 10) / 10).toString();
const f3 = (n: number) => (Math.round(n * 1000) / 1000).toString();
const poly = (pts: V2[]) => `M${pts.map((p) => `${f1(p[0])} ${f1(p[1])}`).join('L')}Z`;

// ---------- drawing order ----------

interface Extent {
  min: V3;
  max: V3;
  /** the rectangle it covers on screen */
  screen: [number, number, number, number];
  depth: number;
}

function extent(v: View, min: V3, max: V3): Extent {
  const screen: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const x of [min[0], max[0]])
    for (const y of [min[1], max[1]])
      for (const z of [min[2], max[2]]) {
        const [sx, sy] = project(v, [x, y, z]);
        screen[0] = Math.min(screen[0], sx);
        screen[1] = Math.min(screen[1], sy);
        screen[2] = Math.max(screen[2], sx);
        screen[3] = Math.max(screen[3], sy);
      }
  const mid: V3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  return { min, max, screen, depth: dot3(mid, v.eye) };
}

/** Negative when a must be painted before b, positive for the reverse, 0 when it does not matter. */
export function order(a: Extent, b: Extent, eye: V3): number {
  const [p, q] = [a.screen, b.screen];
  if (p[2] <= q[0] || q[2] <= p[0] || p[3] <= q[1] || q[3] <= p[1]) return 0;
  const eps = 1e-6;
  let behind = false;
  let ahead = false;
  for (let i = 0; i < 3; i++) {
    const below = a.max[i] <= b.min[i] + eps;
    const above = a.min[i] >= b.max[i] - eps;
    if (eye[i] >= 0 ? below : above) behind = true;
    if (eye[i] >= 0 ? above : below) ahead = true;
  }
  if (behind && ahead) return 0;
  if (behind) return -1;
  if (ahead) return 1;
  return a.depth - b.depth || -1; // they overlap in space, so the nearer middle wins
}

/** Back to front. Boxes that do not touch are ordered exactly, not by a guess at their distance. */
export function paintOrder(extents: Extent[], eye: V3): number[] {
  const n = extents.length;
  const before: number[][] = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const c = order(extents[i], extents[j], eye);
      if (c < 0) before[j].push(i);
      else if (c > 0) before[i].push(j);
    }
  const byDepth = extents.map((_, i) => i).sort((i, j) => extents[i].depth - extents[j].depth);
  const state = new Uint8Array(n);
  const out: number[] = [];
  const visit = (i: number) => {
    if (state[i]) return; // already placed, or part of a loop that cannot be satisfied
    state[i] = 1;
    for (const j of before[i]) visit(j);
    out.push(i);
  };
  byDepth.forEach(visit);
  return out;
}

// ---------- shapes ----------

function hull(pts: V2[]): V2[] {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: V2, a: V2, b: V2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: V2[]) => {
    const out: V2[] = [];
    for (const q of list) {
      while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
      out.push(q);
    }
    out.pop();
    return out;
  };
  return [...half(p), ...half(p.reverse())];
}

/** Text painted on a face: the origin is the middle of the face, u runs along the text and w down it. */
function painted(v: View, mid: V3, u: V3, w: V3, text: string, size: number, cls: string, alpha: number): Shape {
  const [x, y] = project(v, mid);
  const k = (v.scale * size) / 20;
  const m = [k * dot3(u, v.right), -k * dot3(u, v.up), k * dot3(w, v.right), -k * dot3(w, v.up)];
  return {
    tag: 'text',
    attrs: {
      class: cls,
      transform: `matrix(${m.map(f3).join(' ')} ${f1(x)} ${f1(y)})`,
      'text-anchor': 'middle',
      dy: '.34em',
      'font-size': '20',
      ...(alpha < 1 ? { opacity: f3(alpha) } : {}),
    },
    text,
  };
}

const fits = (text: string, size: number, room: number, tall: number) =>
  Math.min(size, (room * 0.9) / (0.6 * Math.max(1, [...text].length)), tall * 0.82);

function drawBox(v: View, b: Box): Shape[] {
  const [x0, x1] = [b.x - b.w / 2, b.x + b.w / 2];
  const [z0, z1] = [b.z - b.d / 2, b.z + b.d / 2];
  const [y0, y1] = [b.y, b.y + b.h];
  const alpha = b.alpha ?? 1;
  const P = (x: number, y: number, z: number) => project(v, [x, y, z]);
  const sideX = v.eye[0] >= 0 ? x1 : x0;
  const faces: [string, V2[]][] = [
    ['side', [P(sideX, y0, z0), P(sideX, y0, z1), P(sideX, y1, z1), P(sideX, y1, z0)]],
    ['front', [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)]],
    ['top', [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)]],
  ];
  const fade: Record<string, string> = alpha < 1 ? { opacity: f3(alpha) } : {};
  const extra: Record<string, string> = b.href ? { 'data-href': b.href } : {};
  const shapes: Shape[] = faces.map(([face, pts]) => ({
    tag: 'path',
    attrs: { class: `f-${face} t-${b.tone}`, d: poly(pts), ...fade, ...extra },
  }));
  const ink = `on t-${b.tone}`;
  const size = b.size ?? 0.42;
  if (b.front) shapes.push(painted(v, [b.x, (y0 + y1) / 2, z1], [1, 0, 0], [0, -1, 0], b.front, fits(b.front, size, b.w, b.h), ink, alpha));
  if (b.top) shapes.push(painted(v, [b.x, y1, b.z], [1, 0, 0], [0, 0, 1], b.top, fits(b.top, size, b.w, b.d), ink, alpha));
  if (b.side) {
    const along: V3 = v.eye[0] >= 0 ? [0, 0, -1] : [0, 0, 1];
    shapes.push(painted(v, [sideX, (y0 + y1) / 2, b.z], along, [0, -1, 0], b.side, fits(b.side, size, b.d, b.h), ink, alpha));
  }
  if (b.ring) shapes.push({ tag: 'path', attrs: { class: 'ring', d: poly(hull(faces.flatMap(([, pts]) => pts))), ...fade } });
  return shapes;
}

function drawLine(v: View, l: Line, a: V3, b: V3, last: boolean): Shape[] {
  const [p, q] = [project(v, a), project(v, b)];
  const alpha = l.alpha ?? 1;
  const fade: Record<string, string> = alpha < 1 ? { opacity: f3(alpha) } : {};
  const weight = l.weight ?? 1.5;
  const shapes: Shape[] = [
    {
      tag: 'path',
      attrs: {
        class: `l-${l.tone}${l.dash ? ' dash' : ''}`,
        d: `M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}`,
        'stroke-width': f1(weight),
        ...fade,
      },
    },
  ];
  if (l.arrow && last) {
    const angle = Math.atan2(q[1] - p[1], q[0] - p[0]);
    const r = 5 + weight * 1.6;
    const tip = (turn: number): V2 => [q[0] - r * Math.cos(angle + turn), q[1] - r * Math.sin(angle + turn)];
    shapes.push({ tag: 'path', attrs: { class: `head-${l.tone}`, d: poly([q, tip(0.45), tip(-0.45)]), ...fade } });
  }
  return shapes;
}

/** A sheet of dot-grid paper on the desk, and one flat shadow for everything standing on it. */
function ground(v: View, solids: Solid[], points: V3[]): Shape[] {
  const flat = points.filter((p) => p[1] === 0);
  const [x0, x1] = [Math.min(...flat.map((p) => p[0])), Math.max(...flat.map((p) => p[0]))];
  const [z0, z1] = [Math.min(...flat.map((p) => p[2])), Math.max(...flat.map((p) => p[2]))];
  const sheet = poly([project(v, [x0, 0, z0]), project(v, [x1, 0, z0]), project(v, [x1, 0, z1]), project(v, [x0, 0, z1])]);
  let dots = '';
  const gap = 0.6;
  for (let x = x0 + gap / 2; x < x1; x += gap)
    for (let z = z0 + gap / 2; z < z1; z += gap) {
      const [sx, sy] = project(v, [x, 0, z]);
      dots += `M${f1(sx)} ${f1(sy)}h.01`;
    }
  // the light comes from the front left, so a shadow falls to the right and back
  const inside = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
  const at = (x: number, y: number, z: number) => project(v, [inside(x + y * 0.42, x0, x1), 0, inside(z - y * 0.3, z0, z1)]);
  let shadow = '';
  for (const s of solids) {
    if ((s.alpha ?? 1) < 0.6) continue;
    const pts: V2[] = [];
    if (s.kind === 'box' && s.tone !== 'ghost')
      for (const x of [s.x - s.w / 2, s.x + s.w / 2])
        for (const z of [s.z - s.d / 2, s.z + s.d / 2]) pts.push(at(x, Math.max(0, s.y), z), at(x, Math.max(0, s.y + s.h), z));
    // a ball's shadow sits straight below it: that is what tells the eye where it floats
    else if (s.kind === 'ball') for (let a = 0; a < 12; a++) pts.push(at(s.x + s.r * Math.cos((a * Math.PI) / 6), 0, s.z + s.r * Math.sin((a * Math.PI) / 6)));
    if (pts.length) shadow += poly(hull(pts));
  }
  return [
    { tag: 'path', attrs: { class: 'page-sheet', d: sheet } },
    { tag: 'path', attrs: { class: 'dots', d: dots || 'M0 0' } },
    { tag: 'path', attrs: { class: 'shadow', d: shadow || 'M0 0' } },
  ];
}

export function draw(solids: Solid[], camera: Camera, frame: Frame): Shape[] {
  const v = fit(camera, frame);
  const parts: { extent: Extent; shapes: () => Shape[] }[] = [];
  const labels: Shape[] = [];

  for (const s of solids) {
    const alpha = s.alpha ?? 1;
    if (alpha <= 0.01) continue;
    if (s.kind === 'box') {
      const min: V3 = [s.x - s.w / 2, s.y, s.z - s.d / 2];
      const max: V3 = [s.x + s.w / 2, s.y + s.h, s.z + s.d / 2];
      parts.push({ extent: extent(v, min, max), shapes: () => drawBox(v, s) });
    } else if (s.kind === 'ball') {
      const min: V3 = [s.x - s.r, s.y - s.r, s.z - s.r];
      const max: V3 = [s.x + s.r, s.y + s.r, s.z + s.r];
      const [cx, cy] = project(v, [s.x, s.y, s.z]);
      parts.push({
        extent: extent(v, min, max),
        shapes: () => {
          const r = s.r * v.scale;
          const fade: Record<string, string> = alpha < 1 ? { opacity: f3(alpha) } : {};
          // two tones, like the faces of a box: the lit part is a smaller circle towards the light
          return [
            { tag: 'circle', attrs: { class: `ball t-${s.tone}`, cx: f1(cx), cy: f1(cy), r: f1(r), ...fade } },
            { tag: 'circle', attrs: { class: `lit t-${s.tone}`, cx: f1(cx - r * 0.22), cy: f1(cy - r * 0.24), r: f1(r * 0.62), ...fade } },
          ];
        },
      });
    } else if (s.kind === 'line') {
      const pts = s.pts.map(([x, y, z]): V3 => [x + s.x, y + s.y, z + s.z]);
      for (let i = 1; i < pts.length; i++) {
        const [a, b] = [pts[i - 1], pts[i]];
        const min = a.map((n, k) => Math.min(n, b[k])) as V3;
        const max = a.map((n, k) => Math.max(n, b[k])) as V3;
        parts.push({ extent: extent(v, min, max), shapes: () => drawLine(v, s, a, b, i === pts.length - 1) });
      }
    } else {
      const [x, y] = project(v, [s.x, s.y, s.z]);
      labels.push({
        tag: 'text',
        attrs: {
          class: `label l-${s.tone ?? 'ink'}${s.bold ? ' bold' : ''}`,
          x: f1(x + (s.dx ?? 0)),
          y: f1(y + (s.dy ?? 0)),
          'text-anchor': s.anchor ?? 'middle',
          dy: '.34em',
          ...(alpha < 1 ? { opacity: f3(alpha) } : {}),
        },
        text: s.text,
      });
    }
  }

  const sorted = paintOrder(parts.map((p) => p.extent), v.eye);
  return [...ground(v, solids, frame.points), ...sorted.flatMap((i) => parts[i].shapes()), ...labels];
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The same shapes as markup, for the server. */
export const markup = (shapes: Shape[]) =>
  shapes
    .map(({ tag, attrs, text }) => {
      const list = Object.entries(attrs)
        .map(([k, value]) => ` ${k}="${escape(value)}"`)
        .join('');
      return `<${tag}${list}>${text === undefined ? '' : escape(text)}</${tag}>`;
    })
    .join('');

// ---------- movement ----------

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The camera part of the way from one view to the next. */
export const glide = (from: Span, to: Span, t: number) => to.map((n, i) => mix(from[i], n, t)) as Span;

/** Every solid part of the way from one arrangement to the next. t runs 0..1. */
export function between(from: Solid[], to: Solid[], t: number): Solid[] {
  if (t >= 1) return to;
  const old = new Map(from.map((s) => [s.id, s]));
  const kept = new Set<string>();
  const out: Solid[] = to.map((s) => {
    const was = old.get(s.id);
    kept.add(s.id);
    if (!was || was.kind !== s.kind) {
      const start = s.from ?? (s.kind === 'line' ? [s.x, s.y, s.z] : [s.x, s.y + 0.8, s.z]);
      return {
        ...s,
        x: mix(start[0], s.x, t),
        y: mix(start[1], s.y, t),
        z: mix(start[2], s.z, t),
        alpha: (s.alpha ?? 1) * t,
      };
    }
    const next = { ...s, x: mix(was.x, s.x, t), y: mix(was.y, s.y, t), z: mix(was.z, s.z, t), alpha: mix(was.alpha ?? 1, s.alpha ?? 1, t) };
    if (next.kind === 'box' && was.kind === 'box') {
      next.w = mix(was.w, next.w, t);
      next.h = mix(was.h, next.h, t);
      next.d = mix(was.d, next.d, t);
    } else if (next.kind === 'ball' && was.kind === 'ball') next.r = mix(was.r, next.r, t);
    else if (next.kind === 'line' && was.kind === 'line' && was.pts.length === next.pts.length)
      next.pts = next.pts.map((p, i) => p.map((n, k) => mix(was.pts[i][k], n, t)) as [number, number, number]);
    return next;
  });
  for (const s of from) if (!kept.has(s.id)) out.push({ ...s, alpha: (s.alpha ?? 1) * Math.max(0, 1 - t * 1.6) });
  return out;
}
