import * as THREE from "three";
import { stickTurn, HeadingTransition, headClampOffset } from "./vr-controls.js";
import { TURN_DURATION_MS, XR_LEAN_RADIUS, XR_WORLD_UNITS_PER_METRE } from "./preview-settings.js";
import { C } from "./constants.js";

export class QuestPreview {
  constructor(view, button, { sendTurn, toast }) {
    this.view = view;
    this.button = button;
    this.sendTurn = sendTurn;
    this.toast = toast;
    this.xr = view.renderer.xr;
    this.turn = null;
    this.heading = new HeadingTransition(TURN_DURATION_MS);
    this.leanCorrection = new THREE.Vector3();
    this.xr.enabled = true;
    this.xr.setReferenceSpaceType("local-floor");
    view.quest = this;
    button.addEventListener("click", () => this.enter());
    this.xr.addEventListener("sessionend", () => this.reset());
  }

  async setJoined() {
    try { this.button.hidden = !(await navigator.xr?.isSessionSupported("immersive-vr")); }
    catch { this.button.hidden = true; }
  }

  async enter() {
    const { view, button, xr } = this;
    if (!view.latest?.players[view.localActor]?.connected) {
      this.toast("Wait until your runner is ready.");
      return;
    }
    button.disabled = true;
    let session;
    try {
      session = await navigator.xr.requestSession("immersive-vr", { requiredFeatures: ["local-floor"] });
      this.rig ||= this.makeRig();
      this.rig.add(view.camera);
      view.camera.position.set(0, 0, 0);
      view.camera.quaternion.identity();
      view.renderer.shadowMap.enabled = false;
      this.rig.visible = true;
      await xr.setSession(session);
    } catch (error) {
      if (session) await session.end().catch(() => {});
      this.reset();
      this.toast(`Could not enter VR: ${error.message}`);
    }
  }

  reset() {
    if (this.turn) this.sendTurn(this.turn, false);
    this.turn = null;
    this.heading.reset();
    const { view } = this;
    view.heading.reset();
    const runner = view.players.get(view.localActor);
    if (runner) runner.visible = Boolean(view.latest?.players[view.localActor]?.connected);
    if (this.rig) {
      this.rig.remove(view.camera);
      this.rig.visible = false;
    }
    view.camera.position.set(0, 12, 8);
    view.renderer.shadowMap.enabled = true;
    this.button.disabled = false;
  }

  makeRig() {
    const rig = new THREE.Group();
    rig.scale.setScalar(XR_WORLD_UNITS_PER_METRE);
    this.view.scene.add(rig);
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    this.ctx = canvas.getContext("2d");
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.25, .3125), new THREE.MeshBasicMaterial({
      map: this.texture, depthTest: false, depthWrite: false, toneMapped: false
    }));
    panel.position.set(0, 1.15, -1.7);
    panel.renderOrder = 10;
    rig.add(panel);
    return rig;
  }

  update(now, frame) {
    const { view, rig } = this;
    const player = view.latest.players[view.localActor];
    const object = view.players.get(view.localActor);
    const active = Boolean(player?.connected && object);
    if (active) {
      // The server steers the runner at junctions; the headset supplies the
      // viewer's independent head rotation and position relative to this rig.
      rig.position.set(object.position.x, 0, object.position.z);
      rig.rotation.y = this.heading.update(player.direction, now);
      const space = this.xr.getReferenceSpace();
      const head = space && frame?.getViewerPose(space)?.transform.position;
      if (head) {
        const s = XR_WORLD_UNITS_PER_METRE;
        const offset = headClampOffset(head.x * s, head.y * s, head.z * s, XR_LEAN_RADIUS, .25, C.wallHeight - .24);
        this.leanCorrection.set(offset.x, offset.y, offset.z).applyQuaternion(rig.quaternion);
        rig.position.add(this.leanCorrection);
      }
      object.visible = false;
    }

    const sources = this.xr.getSession().inputSources;
    const gamepad = (Array.from(sources).find(source => source.handedness === "left" && source.gamepad)
      || Array.from(sources).find(source => source.gamepad))?.gamepad;
    const next = active && view.latest.phase === "playing" ? stickTurn(gamepad?.axes, this.turn) : null;
    if (next !== this.turn) {
      if (this.turn) this.sendTurn(this.turn, false);
      if (next) this.sendTurn(next, true);
      this.turn = next;
    }
    const status = !active ? "WAITING FOR RUNNER" : view.latest.phase === "playing"
      ? (player.isIt ? "YOU ARE IT" : "RUN!") : view.latest.phase === "countdown" ? "NEXT ROUND" : "WAITING FOR RUNNERS";
    const seconds = Math.max(0, Math.ceil((view.latest.phaseEndsAt - view.latest.time) / 1000));
    const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    this.drawStatus(status, `${player?.score ?? 0} points  ·  ${clock}${this.turn ? `  ·  ${this.turn.toUpperCase()}` : ""}`);
  }

  drawStatus(status, detail) {
    const text = `${status}:${detail}`;
    if (this.lastStatus === text) return;
    this.lastStatus = text;
    const ctx = this.ctx;
    ctx.fillStyle = "#081521";
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = status === "YOU ARE IT" ? "#ff7d9a" : "#68eaff";
    ctx.textAlign = "center";
    ctx.font = "bold 34px system-ui";
    ctx.fillText(status, 256, 53);
    ctx.fillStyle = "#e3f5ff";
    ctx.font = "24px system-ui";
    ctx.fillText(detail, 256, 98);
    this.texture.needsUpdate = true;
  }
}
