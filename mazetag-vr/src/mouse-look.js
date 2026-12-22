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
    this.dragMode = false;
    this.drag = null;
    button.addEventListener("click", () => this.toggle());
    document.addEventListener("pointerlockchange", () => {
      this.pending = false;
      this.offset = { yaw: 0, pitch: 0 };
      this.syncButton();
      if (this.active) this.toast("Mouse Movement On · Esc to release");
    });
    document.addEventListener("pointerlockerror", () => this.failed());
    document.addEventListener("mousemove", event => {
      if (!this.locked || this.view.renderer.xr.isPresenting) return;
      this.offset = lookAfterMovement(this.offset.yaw, this.offset.pitch, event.movementX, event.movementY);
    });
    view.canvas.addEventListener("pointerdown", event => {
      if (!this.dragMode || event.button !== 0 || this.drag) return;
      event.preventDefault();
      view.canvas.setPointerCapture?.(event.pointerId);
      this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    });
    view.canvas.addEventListener("pointermove", event => {
      if (this.drag?.id !== event.pointerId) return;
      this.offset = lookAfterMovement(this.offset.yaw, this.offset.pitch, event.clientX - this.drag.x, event.clientY - this.drag.y);
      this.drag.x = event.clientX;
      this.drag.y = event.clientY;
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      view.canvas.addEventListener(type, event => { if (this.drag?.id === event.pointerId) this.drag = null; });
    }
    document.addEventListener("keydown", event => { if (event.key === "Escape" && this.dragMode) this.stopDragging(); });
    view.renderer.xr.addEventListener("sessionstart", () => {
      if (this.locked) document.exitPointerLock();
      this.stopDragging();
    });
  }

  get locked() { return document.pointerLockElement === this.view.canvas; }
  get active() { return this.locked || this.dragMode; }

  setJoined() { this.button.hidden = false; }

  toggle() {
    if (this.locked) { document.exitPointerLock(); return; }
    if (this.dragMode) { this.stopDragging(); return; }
    if (this.pending || this.view.renderer.xr.isPresenting) return;
    this.pending = true;
    this.syncButton();
    if (!this.view.canvas.requestPointerLock) { this.failed(); return; }
    try {
      const request = this.view.canvas.requestPointerLock();
      request?.catch(() => this.failed());
    } catch { this.failed(); }
  }

  failed() {
    if (!this.pending) return;
    this.pending = false;
    this.dragMode = true;
    this.view.canvas.classList.add("mouse-drag");
    this.syncButton();
    this.toast("Drag the maze to look around · Esc to turn off");
  }

  stopDragging() {
    if (!this.dragMode) return;
    const id = this.drag?.id;
    this.drag = null;
    if (id !== undefined && this.view.canvas.hasPointerCapture?.(id)) this.view.canvas.releasePointerCapture(id);
    this.dragMode = false;
    this.offset = { yaw: 0, pitch: 0 };
    this.view.canvas.classList.remove("mouse-drag");
    this.syncButton();
  }

  syncButton() {
    this.button.disabled = this.pending;
    this.button.textContent = this.active ? "Mouse Movement On" : "Mouse Movement Off";
    this.button.setAttribute("aria-pressed", String(this.active));
  }
}
