/** Every 3D scene by name. `<Scene name="kv" />` in a note draws one. */
import type { Scene } from './types';
import * as text from './text';
import * as attention from './attention';
import * as inside from './inside';
import * as learning from './learning';
import * as memory from './memory';
import * as serving from './serving';
import * as hardware from './hardware';

export const scenes: Record<string, Scene> = { ...pick(text), ...pick(attention), ...pick(inside), ...pick(learning), ...pick(memory), ...pick(serving), ...pick(hardware) };

/** The modules also export helpers for the tests; keep only the scenes. */
function pick(module: Record<string, unknown>): Record<string, Scene> {
  return Object.fromEntries(
    Object.entries(module).filter((entry): entry is [string, Scene] => typeof (entry[1] as Scene)?.build === 'function'),
  );
}

export type { Scene, State, Picture, Control } from './types';
export { begin, reach, unit } from './types';
