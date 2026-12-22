const RADIANS_PER_PIXEL = .0025;
const PITCH_LIMIT = 80 * Math.PI / 180;

export function lookAfterMovement(yaw, pitch, dx, dy) {
  const nextYaw = yaw - dx * RADIANS_PER_PIXEL;
  return {
    yaw: Math.atan2(Math.sin(nextYaw), Math.cos(nextYaw)),
    pitch: Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pitch - dy * RADIANS_PER_PIXEL))
  };
}

export class MouseLook {
  constructor(view, button, toast) {
    this.view = view;
    this.button = button;
    this.toast = toast;
    this.offset = { yaw: 0, pitch: 0 };
    this.pending = false;
    this.desktopPointer = matchMedia("(any-pointer: fine) and (any-hover: hover)");
    button.addEventListener("click", () => this.toggle());
    document.addEventListener("pointerlockchange", () => {
      this.pending = false;
      this.offset = { yaw: 0, pitch: 0 };
      this.syncButton();
      if (this.active) this.toast("Mouse Movement On · Esc to release");
    });
    document.addEventListener("pointerlockerror", () => this.failed());
    document.addEventListener("mousemove", event => {
      if (!this.active || this.view.renderer.xr.isPresenting) return;
      this.offset = lookAfterMovement(this.offset.yaw, this.offset.pitch, event.movementX, event.movementY);
    });
    view.renderer.xr.addEventListener("sessionstart", () => {
      if (this.active) document.exitPointerLock();
    });
  }

  get active() { return document.pointerLockElement === this.view.canvas; }

  setJoined() {
    this.button.hidden = !this.desktopPointer.matches || !this.view.canvas.requestPointerLock;
  }

  toggle() {
    if (this.active) { document.exitPointerLock(); return; }
    if (this.pending || this.view.renderer.xr.isPresenting) return;
    this.pending = true;
    this.syncButton();
    try {
      const request = this.view.canvas.requestPointerLock();
      request?.catch(() => this.failed());
    } catch { this.failed(); }
  }

  failed() {
    if (!this.pending) return;
    this.pending = false;
    this.syncButton();
    this.toast("Mouse capture unavailable. You can still steer with A/D.");
  }

  syncButton() {
    this.button.disabled = this.pending;
    this.button.textContent = this.active ? "Mouse Movement On" : "Mouse Movement Off";
    this.button.setAttribute("aria-pressed", String(this.active));
  }
}
