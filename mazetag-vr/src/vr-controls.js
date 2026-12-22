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
