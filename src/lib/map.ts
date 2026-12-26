// Lines between two ideas on the map. Pure, so it can be tested without a page.

/** Where one idea sits: the middle of its dot, the size of the dot, and the right edge of its name. */
export interface Spot {
  x: number;
  y: number;
  r: number;
  right: number;
}

const f = (n: number) => String(Math.round(n * 10) / 10);

/**
 * An arrow from one idea to another. In the same column it swings out to the left of the dots, and
 * further out when it has further to go, up to `room`. Between columns it runs across, behind the names.
 */
export function wire(a: Spot, b: Spot, room: number): string {
  if (Math.abs(a.x - b.x) < 4) {
    const out = Math.min(room, 9 + Math.abs(b.y - a.y) * 0.07);
    // a curve with both handles at the same distance reaches three quarters of the way to them
    const handle = Math.min(a.x - a.r, b.x - b.r) - out / 0.75;
    return `M${f(a.x - a.r)} ${f(a.y)}C${f(handle)} ${f(a.y)} ${f(handle)} ${f(b.y)} ${f(b.x - b.r - 2)} ${f(b.y)}`;
  }
  const right = b.x > a.x;
  const [from, to] = right ? [a.right + 3, b.x - b.r - 2] : [a.x - a.r, b.right + 5];
  const bend = Math.max(18, Math.abs(to - from) / 2) * (right ? 1 : -1);
  return `M${f(from)} ${f(a.y)}C${f(from + bend)} ${f(a.y)} ${f(to - bend)} ${f(b.y)} ${f(to)} ${f(b.y)}`;
}
