// Keyboard and Xbox controller (standard Gamepad mapping), merged into one state.
import { clamp } from '../core/math.js';

const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, LS: 10, RS: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const KEYMAP = {
  confirm: ['Enter', 'Space'], back: ['Escape'], pause: ['Escape', 'KeyP'], camera: ['KeyC'], restart: ['KeyR'],
  up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
};
const PADMAP = { confirm: [BTN.A], back: [BTN.B], pause: [BTN.MENU], camera: [BTN.Y], restart: [BTN.VIEW], up: [BTN.UP], down: [BTN.DOWN], left: [BTN.LEFT], right: [BTN.RIGHT] };

export class Input {
  constructor() {
    this.keys = new Set(); this.fresh = new Set(); this.prev = []; this.pad = null; this.padName = ''; this.lastDevice = 'keyboard';
    this.kSteer = 0; this.stickNav = ''; this.navT = 0; this.rumbleOn = true; this.rT = 0; this.kick = { s: 0, w: 0, t: 0 };
    this.onDevice = () => {};
    addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Backspace'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.fresh.add(e.code); this.keys.add(e.code); this.#device('keyboard');
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    addEventListener('gamepadconnected', (e) => { this.padName = e.gamepad.id; this.onDevice('connected', e.gamepad.id); });
    addEventListener('gamepaddisconnected', () => { this.pad = null; this.onDevice('disconnected'); });
  }
  #device(d) { if (d !== this.lastDevice) { this.lastDevice = d; this.onDevice('switch', d); } }

  /** Call once per frame. */
  poll(dt) {
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter((p) => p && p.connected) : [];
    const pad = this.pad = pads.find((p) => p.mapping === 'standard') || pads[0] || null;
    const b = (i) => (pad && pad.buttons[i] ? pad.buttons[i].value : 0), k = (...c) => c.some((x) => this.keys.has(x));
    const now = pad ? pad.buttons.map((x) => x.pressed) : [], pressed = now.map((v, i) => v && !this.prev[i]); this.prev = now;
    if (pressed.some(Boolean) || (pad && Math.abs(pad.axes[0]) > 0.5)) this.#device('gamepad');

    this.act = {};
    for (const a of Object.keys(KEYMAP)) this.act[a] = KEYMAP[a].some((c) => this.fresh.has(c)) || (PADMAP[a] || []).some((i) => pressed[i]);
    // Left stick also moves through menus, with repeat.
    const ax = pad ? pad.axes[0] || 0 : 0, ay = pad ? pad.axes[1] || 0 : 0;
    const dir = Math.abs(ay) > 0.6 ? (ay < 0 ? 'up' : 'down') : Math.abs(ax) > 0.6 ? (ax < 0 ? 'left' : 'right') : '';
    this.navT -= dt; if (dir !== this.stickNav) { this.stickNav = dir; if (dir) { this.act[dir] = true; this.navT = 0.4; } } else if (dir && this.navT <= 0) { this.act[dir] = true; this.navT = 0.14; }

    // Riding controls
    const kd = (k('ArrowRight', 'KeyD') ? 1 : 0) - (k('ArrowLeft', 'KeyA') ? 1 : 0);
    const rate = kd === 0 || Math.sign(kd) !== Math.sign(this.kSteer) ? 7.5 : 3.6; // tap for small corrections, hold for a full turn
    this.kSteer += clamp(kd - this.kSteer, -rate * dt, rate * dt);
    const dz = 0.1, m = Math.max(0, Math.abs(ax) - dz) / (1 - dz), stick = Math.sign(ax) * Math.pow(m, 1.45), dp = b(BTN.RIGHT) - b(BTN.LEFT);
    this.steer = clamp(this.kSteer + stick + dp, -1, 1);
    this.tuck = Math.max(k('ArrowUp', 'KeyW') ? 1 : 0, b(BTN.RT), b(BTN.A));
    this.brake = Math.max(k('ArrowDown', 'KeyS') ? 1 : 0, b(BTN.LT), b(BTN.B));
    this.absorb = Math.max(k('Space') ? 1 : 0, b(BTN.X), b(BTN.RB)) > 0.4 ? 1 : 0;
    this.rewind = k('Backspace', 'KeyB') || b(BTN.LB) > 0.5;
    const rx = pad ? pad.axes[2] || 0 : 0; this.look = Math.abs(rx) > 0.15 ? rx : 0;
    this.fresh.clear();
  }

  // ---- Vibration ---------------------------------------------------------
  hit(strong, weak = strong, time = 0.25) { this.kick = { s: Math.max(this.kick.s, clamp(strong)), w: Math.max(this.kick.w, clamp(weak)), t: time }; }
  /** Continuous feel from the snow; edge = loaded side for the trigger motors. */
  rumble(dt, strong, weak, trigger = 0) {
    this.kick.t -= dt; if (this.kick.t <= 0) this.kick.s = this.kick.w = 0;
    this.rT -= dt; if (this.rT > 0 || !this.pad || !this.rumbleOn) return; this.rT = 0.06;
    const s = clamp(strong + this.kick.s), w = clamp(weak + this.kick.w), a = this.pad.vibrationActuator;
    if (!a || !a.playEffect || (s < 0.01 && w < 0.01 && !this.buzz)) return; this.buzz = s > 0.01 || w > 0.01;
    const p = { startDelay: 0, duration: 90, strongMagnitude: s, weakMagnitude: w };
    const fx = a.effects && a.effects.includes('trigger-rumble') ? a.playEffect('trigger-rumble', { ...p, leftTrigger: clamp(trigger), rightTrigger: clamp(trigger * 0.6) }) : a.playEffect('dual-rumble', p);
    fx?.catch?.(() => {});
  }
  stopRumble() { this.kick.s = this.kick.w = 0; this.pad?.vibrationActuator?.reset?.()?.catch?.(() => {}); }
}
