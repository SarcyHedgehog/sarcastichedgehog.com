export function stickTurn(axes, previous) {
  // WebXR's xr-standard mapping puts the thumbstick on axes 2 and 3.
  const x = axes?.[2] ?? axes?.[0] ?? 0;
  const z = axes?.[3] ?? axes?.[1] ?? 0;
  const turn = x < 0 ? "left" : "right";
  return Math.abs(x) > Math.abs(z) && Math.abs(x) >= (turn === previous ? .35 : .65)
    ? turn : null;
}

export function runnerYaw(direction) {
  return -direction * Math.PI / 2;
}

export class HeadingTransition {
  constructor(durationMs) { this.durationMs = durationMs; }

  reset() { this.direction = undefined; }

  update(direction, now) {
    const sample = () => {
      const t = Math.max(0, Math.min(1, (now - this.started) / Math.max(1, this.durationMs)));
      return this.from + this.delta * t * t * (3 - 2 * t);
    };
    if (this.direction === undefined) {
      this.from = runnerYaw(direction);
      this.started = now;
      this.delta = 0;
    } else if (this.direction !== direction) {
      this.from = sample();
      this.started = now;
      const diff = runnerYaw(direction) - this.from;
      this.delta = Math.atan2(Math.sin(diff), Math.cos(diff));
    }
    this.direction = direction;
    return sample();
  }
}

export function headClampOffset(x, y, z, radius, minY, maxY) {
  const length = Math.hypot(x, z);
  const factor = length > radius ? (radius - length) / length : 0;
  return { x: x * factor, y: Math.max(minY, Math.min(maxY, y)) - y, z: z * factor };
}
