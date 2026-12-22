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

// Keep the old heading until the view is dark. Even a dropped frame must
// render one fully occluded frame before revealing the new heading.
export class BlinkTurn {
  constructor(outMs = 55, inMs = 85) {
    this.outMs = outMs;
    this.inMs = inMs;
    this.reset();
  }

  reset() {
    this.direction = undefined;
    this.phase = "clear";
    this.opacity = 0;
  }

  update(target, now) {
    if (this.direction === undefined) this.direction = target;
    if (target !== this.direction && this.phase !== "out") {
      this.phase = "out";
      this.started = now;
      this.from = this.opacity;
    }
    let cue = null;
    if (this.phase === "out") {
      const progress = Math.min(1, (now - this.started) / this.outMs);
      this.opacity = this.from + (1 - this.from) * progress;
      if (progress === 1) {
        if (target !== this.direction) {
          cue = (target - this.direction + 4) % 4 === 2 ? "bounce" : "turn";
          this.direction = target;
        }
        this.phase = "in";
        this.started = now;
      }
    } else if (this.phase === "in") {
      this.opacity = Math.max(0, 1 - (now - this.started) / this.inMs);
      if (this.opacity === 0) this.phase = "clear";
    }
    return { yaw: runnerYaw(this.direction), opacity: this.opacity, cue };
  }
}

export function headClampOffset(x, y, z, radius, minY, maxY) {
  const length = Math.hypot(x, z);
  const factor = length > radius ? (radius - length) / length : 0;
  return { x: x * factor, y: Math.max(minY, Math.min(maxY, y)) - y, z: z * factor };
}
