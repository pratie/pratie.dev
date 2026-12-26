import { corners, type Camera, type Focus, type Frame, type Solid } from '../solid';

export interface Control {
  id: string;
  label: string;
  value: number;
  /** a slider, when min and max are given */
  min?: number;
  max?: number;
  step?: number;
  /** printed after the number */
  unit?: string;
  /** a menu; the value is the index chosen */
  options?: string[];
}

/** `step` counts from 0. Every control adds its own number under its id. */
export type State = { step: number } & Record<string, number>;

export interface Picture {
  solids: Solid[];
  /** one or two sentences on what is happening now */
  say: string;
  /** a few numbers worth reading off */
  facts?: [string, string][];
  /** the camera moves in on this part; it shows the whole scene when left out */
  focus?: Focus;
}

/** One stop on a guided tour: the controls it sets, and what to say there. */
export interface Stop {
  name: string;
  set?: Record<string, number>;
  /** replaces the sentence the scene would say by itself */
  say?: string;
}

export interface Scene {
  /** what the picture is, for someone who cannot see it */
  alt: string;
  camera: Camera;
  /** control settings that make the scene bigger than its first state, so the picture is scaled for them too */
  extremes?: Record<string, number>[];
  pad?: Frame['pad'];
  /** height divided by width, on a wide screen and on a phone */
  shape: [number, number];
  /** names of the steps, when the scene is a sequence */
  steps?: string[];
  controls?: Control[];
  /** Stops that move the controls for the reader. `steps` is then the names of the stops. */
  tour?: Stop[];
  build(state: State): Picture;
}

/** A scene that is driven by its controls, with a walk through the settings worth seeing. */
export const guided = (scene: Omit<Scene, 'steps'> & { tour: Stop[] }): Scene => ({ ...scene, steps: scene.tour.map((stop) => stop.name) });

/** What the controls say before anyone touches them. */
export const begin = (scene: Scene): State => ({
  step: 0,
  ...Object.fromEntries((scene.controls ?? []).map((c) => [c.id, c.value])),
  ...scene.tour?.[0].set,
});

/** A control's value the way it is printed next to the slider. */
export const unit = (value: number, of = '') => value.toLocaleString('en') + (of && !of.startsWith('K') ? ` ${of}` : of);

export const n0 = (x: number) => Math.round(x).toLocaleString('en');
export const n1 = (x: number) => x.toLocaleString('en', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const plural = (n: number, one: string, many = `${one}s`) => `${n0(n)} ${n === 1 ? one : many}`;
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);

const known = new WeakMap<Scene, Frame['points']>();

/** Every corner the scene reaches at any step. Worked out once, so the scale does not jump between steps. */
export function reach(scene: Scene): Frame['points'] {
  let points = known.get(scene);
  if (!points) {
    const { step: _, ...start } = begin(scene);
    const settings = [start, ...(scene.extremes ?? []).map((e) => ({ ...start, ...e }))];
    const pictures = settings.flatMap((s) => range(scene.steps?.length ?? 1).map((step) => scene.build({ ...s, ...scene.tour?.[step].set, step })));
    const whole = pictures.filter((p) => !p.focus); // a close-up may pull things apart, further than the whole scene needs
    points = corners((whole.length ? whole : pictures).map((p) => p.solids));
    known.set(scene, points);
  }
  return points;
}
