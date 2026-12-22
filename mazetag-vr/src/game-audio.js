const cues = {
  turn: [[310, 250, 0, .045, .055, "sine"]],
  bounce: [[155, 65, 0, .15, .25, "triangle"]],
  pickup: [[520, 610, 0, .095, .15, "sine"], [740, 880, .055, .12, .13, "sine"]],
  tagged: [[440, 294, 0, .14, .19, "triangle"], [294, 196, .105, .18, .17, "triangle"]],
  tag: [[330, 440, 0, .12, .17, "triangle"], [494, 660, .095, .16, .15, "triangle"]],
  round: [[440, 440, 0, .11, .12, "sine"], [660, 660, .105, .17, .15, "sine"]]
};

export class GameAudio {
  constructor(button) {
    this.button = button;
    this.enabled = true;
    try { this.enabled = localStorage.getItem("mazetag-vr-sound") !== "off"; } catch {}
    this.updateButton();
    button.addEventListener("click", () => {
      this.enabled = !this.enabled;
      try { localStorage.setItem("mazetag-vr-sound", this.enabled ? "on" : "off"); } catch {}
      this.updateButton();
      this.unlock().then(() => { if (this.enabled) this.play("pickup"); });
    });
  }

  updateButton() {
    this.button.textContent = this.enabled ? "Sound on" : "Sound off";
    this.button.setAttribute("aria-pressed", String(this.enabled));
    if (this.master) this.master.gain.value = this.enabled ? .45 : 0;
  }

  async unlock() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio || !this.enabled) return;
    try {
      if (!this.context) {
        this.context = new Audio();
        this.master = this.context.createGain();
        this.master.gain.value = .45;
        this.master.connect(this.context.destination);
      }
      if (this.context.state !== "running") await this.context.resume();
    } catch { /* A silent browser can still play the game. */ }
  }

  play(name) {
    const ctx = this.context;
    if (!this.enabled || ctx?.state !== "running" || !cues[name]) return;
    for (const [from, to, delay, length, volume, type] of cues[name]) {
      const start = ctx.currentTime + delay;
      const voice = ctx.createOscillator();
      const gain = ctx.createGain();
      voice.type = type;
      voice.frequency.setValueAtTime(from, start);
      voice.frequency.exponentialRampToValueAtTime(to, start + length);
      gain.gain.setValueAtTime(.001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + .012);
      gain.gain.exponentialRampToValueAtTime(.001, start + length);
      voice.connect(gain);
      gain.connect(this.master);
      voice.start(start);
      voice.stop(start + length + .01);
      voice.onended = () => { voice.disconnect(); gain.disconnect(); };
    }
  }
}

export function snapshotCues(previous, current, actor, immersive) {
  const before = previous?.players[actor], now = current.players[actor];
  if (!before?.connected || !now?.connected) return [];
  if (previous.phase !== "playing") return current.phase === "playing" ? ["round"] : [];
  if (current.phase !== "playing") return [];
  const sounds = [];
  if (before.isIt !== now.isIt) sounds.push(now.isIt ? "tagged" : "tag");
  else if (now.score > before.score) sounds.push("pickup");
  if (!immersive && before.direction !== now.direction) {
    sounds.push((now.direction - before.direction + 4) % 4 === 2 ? "bounce" : "turn");
  }
  return sounds;
}
