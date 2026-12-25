// The Need for Speed: start-up, game flow and frame loop.
import * as THREE from 'three/webgpu';
import { pass, uniform, screenUV, vec3, vec4, float, smoothstep, texture as tslTexture, luminance, mix } from 'three/tsl';
import { bloom } from '../vendor/three/BloomNode.js';
import { COURSES } from './courses/index.js';
import { Course } from './track/course.js';
import { Skier, Timing, SKIS, STEP_DT } from './game/physics.js';
import { Autopilot } from './game/autopilot.js';
import { Recording, RATE } from './game/recorder.js';
import { makeField } from './game/field.js';
import { load, save } from './game/store.js';
import { CameraRig, VIEWS } from './game/camera.js';
import { Input } from './input/input.js';
import { Sound } from './audio/audio.js';
import { Sky, WEATHER } from './world/sky.js';
import { snowDetail } from './world/textures.js';
import { plantForest, bakeShadows, Forest } from './world/forest.js';
import { bakeStrip, Terrain } from './world/terrain.js';
import { Props } from './world/props.js';
import { Spray, Snowfall, Tracks } from './world/effects.js';
import { Racer } from './skier/racer.js';
import { KITS } from './skier/body.js';
import { Hud } from './ui/hud.js';
import { Menu } from './ui/menu.js';
import { clamp, lerp, damp, formatTime, formatDelta, wrapAngle } from './core/math.js';

const params = new URLSearchParams(location.search);
const QUALITY = {
  low: { trees: 0.5, treeLod: 90, houses: 70, crowd: 0.35, spray: 350, flakes: 900, ratio: 0.75, post: false, aa: true, shadow: 1024 },
  medium: { trees: 0.8, treeLod: 170, houses: 130, crowd: 0.8, spray: 700, flakes: 2200, ratio: 1, post: false, aa: true, shadow: 2048 },
  high: { trees: 1, treeLod: 300, houses: 190, crowd: 1.2, spray: 1200, flakes: 4000, ratio: 1.5, post: true, aa: true, shadow: 2048 },
};
const opt = { mode: 'training', ski: 'all', ghost: 'pace', weather: 'sun', kit: 'red', assist: 'light', quality: 'medium', course: 'streif', volume: 0.8, rumble: true, view: 'chase', ...load('options', {}) };
if (params.get('q')) opt.quality = params.get('q');
if (params.get('weather')) opt.weather = params.get('weather');
const COURSE = COURSES.find((c) => c.id === (params.get('course') || opt.course)) || COURSES[0];
const Q = QUALITY[opt.quality] || QUALITY.medium;
opt.course = COURSE.id; document.title = `The Need for Speed – ${COURSE.event}`;
const keep = () => save('options', opt);

const $ = (id) => document.getElementById(id);
const progress = async (p, t) => { $('ldb').style.width = `${p * 100}%`; if (t) $('ldt').textContent = t; await new Promise((r) => setTimeout(r)); };
const toast = (t) => { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600); };

async function boot() {
  // ---- Renderer ------------------------------------------------------------
  const canvas = $('view');
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: Q.aa, powerPreference: 'high-performance', forceWebGL: params.has('webgl') });
  await renderer.init();
  const backend = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2';
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  let ratio = Math.min(devicePixelRatio || 1, Q.ratio);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.12, 14000);
  const resize = () => { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  resize(); addEventListener('resize', resize);

  // ---- World ---------------------------------------------------------------
  await progress(0.1, `Shaping the ${COURSE.name}`);
  const course = new Course(COURSE), def = course.def;
  const detail = snowDetail(), sky = new Sky(scene, course, detail); sky.sun.shadow.mapSize.set(Q.shadow, Q.shadow); sky.set(opt.weather);
  await progress(0.25, 'Planting the forest');
  const trees = plantForest(course, Q);
  await progress(0.4, 'Letting the sun rise');
  const bake = bakeStrip(course, bakeShadows(course, trees, sky.sunDir, 4096, 128, 60), trees);
  await progress(0.55, 'Grooming the piste');
  new Terrain(scene, course, detail, bake, trees);
  await progress(0.7, 'Setting gates and nets');
  const forest = new Forest(scene, trees, Q), props = new Props(scene, course, Q);
  await progress(0.82, 'Waxing the skis');
  const spray = new Spray(scene, Q.spray), flakes = new Snowfall(scene, Q.flakes), tracks = new Tracks(scene);
  const setWeather = () => { sky.set(opt.weather); renderer.toneMappingExposure = sky.w.exposure; flakes.mesh.visible = !!sky.w.snow; spray.tint.value.set(sky.w.spray); };
  setWeather();
  let racer = null, ghostRacer = null;
  const dress = () => { if (racer) scene.remove(racer.group); racer = new Racer(scene, course, { kit: KITS[opt.kit], bib: 31, skiColor: { glide: 0xf4c20d, all: 0x1b8fd6, edge: 0xe23a1e }[opt.ski] }); };
  dress(); ghostRacer = new Racer(scene, course, { kit: KITS.blue, bib: 1, ghost: true }); ghostRacer.group.visible = false;

  // Reference run by the autopilot: pace ghost, demo in the menu, basis of the race field
  const pace = (() => {
    const sk = new Skier(course, SKIS[1]), tm = new Timing(course), ap = new Autopilot(course, 0.7), rec = new Recording(); let t = 0, acc = 0;
    sk.reset(-1.2); while (sk.s < course.s1 - 24 && !sk.crashed && t < 200) { const i = ap.input(sk); if (tm.finished) Object.assign(i, { tuck: 0, brake: 1, steer: 0 }); sk.step(i); tm.update(sk, STEP_DT); t += STEP_DT; acc += STEP_DT; if (acc >= 1 / RATE - 1e-6) { acc -= 1 / RATE; rec.push(sk, tm.time); } if (tm.finished && sk.speed < 2) break; }
    rec.meta = { time: tm.time, splits: tm.splits }; return rec;
  })();
  const field = makeField({ time: pace.meta.time + 0.6, splits: pace.meta.splits.map((s) => s * (1 + 0.6 / pace.meta.time)) }, def.seed + new Date().getDate());
  let best = Recording.from(load(`best2.${def.id}`)), bestMeta = best?.meta || null;

  // ---- Post-processing -----------------------------------------------------
  let pipeline = null; const U = { speed: uniform(0), flash: uniform(0) };
  if (Q.post) {
    pipeline = new THREE.RenderPipeline(renderer); const p = pass(scene, camera), c = p.getTextureNode('output');
    const v = screenUV.sub(0.5), r = v.dot(v), glow = bloom(c, 0.16, 0.5, 0.92);
    // A touch of radial blur at the rim of the picture when it gets fast
    let sum = c.rgb; for (let i = 1; i <= 4; i++) sum = sum.add(p.getTextureNode('output').sample(screenUV.sub(v.mul(r).mul(U.speed).mul(i * 0.014))).rgb);
    pipeline.outputNode = vec4(sum.div(5).add(glow.rgb).mul(float(1).sub(r.mul(0.42))), 1);
  }
  const draw = () => { if (pipeline) pipeline.render(); else renderer.render(scene, camera); };

  // ---- Game state ----------------------------------------------------------
  const input = new Input(), sound = new Sound(), hud = new Hud($('hud'), course), menu = new Menu($('ui'), sound), cam = new CameraRig(camera, course);
  cam.view = opt.view; sound.volume(opt.volume); input.rumbleOn = opt.rumble;
  const sk = new Skier(course), tm = new Timing(course), assistant = new Autopilot(course, 0.5);
  const G = { state: 'menu', t: 0, acc: 0, prev: {}, view: {}, rec: new Recording(), snaps: [], ghost: null, ref: null, me: null, demoT: 0, replayT: 0, paused: false, wand: 0, overT: 0 };
  const FIELDS = ['x', 'y', 'z'], tmp = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3() };
  const { splitNames } = def, facts = (d) => `${d.length} m · ${d.startAltitude - d.finishAltitude} m drop · up to ${Math.round(d.maxGradient * 100)} %`;
  const qualified = () => !!load(`quali.${def.id}`);

  const SIM = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'heading', 's', 'd', 'speed', 'air', 'airTime', 'load', 'lat', 'slip', 'tuck', 'brake', 'steer', 'absorb', 'wobble', 'landing', 'chatter', 'crashed', 'crashTime', 'spin', 'press', 'groundTime'];
  const snap = () => { const o = {}; for (const k of SIM) o[k] = sk[k]; o.js = sk.jumpStart && { ...sk.jumpStart }; o.tm = tm.snapshot(); return o; };
  const restore = (o) => { for (const k of SIM) sk[k] = o[k]; sk.jumpStart = o.js; sk.events.length = 0; tm.restore(o.tm); };

  function toMenu() {
    G.state = 'menu'; G.paused = false; G.demoT = 14; hud.show(false); cam.reset(); racer.reset(); ghostRacer.group.visible = false; tracks.clear(); spray.clear(); input.stopRumble(); props.setWand(0);
    const pb = () => (bestMeta ? `Personal best ${formatTime(bestMeta.time)}` : 'No time set yet');
    const reload = (k) => (v) => { opt[k] = v; keep(); };
    // The world is built once per page load, so a new course or quality needs a reload.
    const rebuild = (text) => { clearTimeout(G.rl); if (!text) return $('toast').classList.remove('on'); toast(text); G.rl = setTimeout(() => location.assign(location.pathname), 1100); };
    const list = (o, f) => Object.entries(o).map(([k, v]) => f(k, v));
    menu.main({
      title: 'The Need<br>for Speed', sub: `<b>${def.event}</b> · ${def.name}, ${def.place}<br>${facts(def)}`, pad: !!input.pad,
      rows: [
        { label: 'Start', go: () => { if (opt.course !== def.id) location.assign(location.pathname); else startRun(); }, note: () => `${pb()}. ${def.recordNote}.` },
        { label: 'Course', get: () => opt.course, set: (v) => { opt.course = v; keep(); rebuild(v === def.id ? null : `Travelling to ${COURSES.find((c) => c.id === v).place}`); }, values: COURSES.map((c) => [c.id, c.name, `${c.event}, ${c.place}. ${facts(c)}.`]) },
        { label: 'Mode', get: () => opt.mode, set: reload('mode'), values: [
          ['training', 'Training', 'Learn the course. Missed gates only cost you a warning, and you can rewind after a mistake.'],
          ['quali', 'Qualification', `Finish without missing a gate in under ${formatTime(def.qualifyTime)} to enter the race.`],
          ['race', qualified() ? 'Race' : 'Race (locked)', qualified() ? 'One run against 14 racers. A missed gate or a fall and you are out.' : `Qualify first: finish in under ${formatTime(def.qualifyTime)}.`]] },
        { label: 'Skis', get: () => opt.ski, set: (v) => { opt.ski = v; keep(); dress(); }, values: SKIS.map((s) => [s.id, s.name, s.note + '.']) },
        { label: 'Ghost', get: () => opt.ghost, set: reload('ghost'), values: [['pace', 'Pace racer', `A clean run in ${formatTime(pace.meta.time)}. Follow it to learn the line.`], ['best', 'Personal best', pb() + '.'], ['off', 'Off', 'Alone on the mountain.']] },
        { label: 'Steering aid', get: () => opt.assist, set: reload('assist'), values: [['light', 'Light', 'Nudges you towards the racing line. You still have to steer, tuck and brake.'], ['off', 'Off', 'Everything is up to you.']] },
        { label: 'Weather', get: () => opt.weather, set: (v) => { opt.weather = v; keep(); setWeather(); }, values: list(WEATHER, (k, v) => [k, v.name, { sun: 'Clear morning, long forest shadows.', snow: 'Flat light and short sight.', dusk: 'Low, warm sun.' }[k]]) },
        { label: 'Race suit', get: () => opt.kit, set: (v) => { opt.kit = v; keep(); dress(); }, values: [['red', 'Red'], ['blue', 'Blue'], ['black', 'Black and gold'], ['green', 'Green']] },
        { label: 'Graphics', get: () => opt.quality, set: (v) => { opt.quality = v; keep(); rebuild('Reloading with new graphics settings'); }, values: [['low', 'Low', 'For older laptops.'], ['medium', 'Medium', 'Good for integrated graphics.'], ['high', 'High', 'Denser forest, bigger crowd, glow and speed blur.']].map((v) => [v[0], v[1], `${v[2]} Running on ${backend}.`]) },
        { label: 'Sound', get: () => opt.volume, set: (v) => { opt.volume = v; keep(); sound.volume(v); }, values: [[0, 'Off'], [0.3, 'Quiet'], [0.8, 'Normal'], [1.2, 'Loud']] },
        { label: 'Vibration', get: () => opt.rumble, set: (v) => { opt.rumble = v; keep(); input.rumbleOn = v; if (v) input.hit(0.7, 0.7, 0.3); }, values: [[true, 'On'], [false, 'Off']] },
      ],
    });
  }

  function startRun() {
    if (opt.mode === 'race' && !qualified()) { toast(`Qualify first: finish in under ${formatTime(def.qualifyTime)}`); return; }
    menu.clear(); sound.unlock(); G.state = 'start'; G.t = 0; G.beep = 0; G.acc = 0; G.paused = false; G.over = null; G.happy = false; G.resultShown = false; G.launched = false; G.wand = 0;
    sk.ski = SKIS.find((s) => s.id === opt.ski); sk.reset(-1.2); tm.reset(); tm.running = false; G.rec = new Recording(); G.recAcc = 0; G.snaps = []; copyPrev();
    racer.reset(); ghostRacer.reset(); cam.reset(); tracks.clear(); spray.clear(); props.setWand(0);
    G.ghost = opt.ghost === 'best' && best ? best : opt.ghost === 'pace' ? pace : null; G.ghostOff = G.ghost ? G.ghost.startOffset() : 0;
    G.ref = opt.mode === 'race' ? field[0] : opt.mode === 'quali' ? { time: def.qualifyTime, splits: pace.meta.splits.map((s) => s * def.qualifyTime / pace.meta.time), label: 'to qualify' } : bestMeta || { ...pace.meta, label: 'to pace' };
    G.refLabel = opt.mode === 'race' ? 'to leader' : opt.mode === 'quali' ? 'to qualify' : bestMeta ? 'to best' : 'to pace';
    hud.reset('You', 'AUT', 31); hud.show(true); $('hud').classList.remove('replay'); hud.count(0);
  }

  function pauseMenu() {
    G.paused = true; input.stopRumble();
    menu.panel({ head: 'Paused', sub: `${def.name} · ${{ training: 'Training', quali: 'Qualification', race: 'Race' }[opt.mode]}`, center: true, back: resume, acts: [['Continue', resume], ['Restart', () => startRun()], ['Main menu', toMenu]] });
  }
  function resume() { G.paused = false; menu.clear(); }

  function end(kind, reason) { // 'finish' | 'dnf' | 'dsq'
    if (G.over) return; G.over = { kind, reason }; G.overT = 0;
    if (kind === 'finish') {
      const t = tm.time, clean = !tm.missed.length, isBest = clean && (!bestMeta || t < bestMeta.time);
      G.over.old = bestMeta?.time; G.over.best = isBest;
      if (isBest) { G.rec.meta = { time: t, splits: [...tm.splits] }; bestMeta = G.rec.meta; G.saveBest = true; }
      if (opt.mode === 'quali' && clean && t <= def.qualifyTime) { G.over.q = true; save(`quali.${def.id}`, t); }
      G.happy = opt.mode === 'race' ? t < field[4].time : opt.mode === 'quali' ? !!G.over.q : isBest; sound.cheer(); input.hit(0.5, 0.8, 0.6);
      hud.message(formatTime(t), isBest && G.over.old ? `Personal best by ${(G.over.old - t).toFixed(2)} s` : '', false, 3500); if (G.ref) hud.delta(t - G.ref.time, G.refLabel);
      G.state = 'finish'; cam.reset();
    }
  }

  function results() {
    G.resultShown = true; hud.show(false); const o = G.over, names = splitNames;
    if (G.saveBest) { G.saveBest = false; best = new Recording([...G.rec.d], bestMeta); save(`best2.${def.id}`, best.toJSON()); }
    const acts = [['Again', () => startRun()], ['Replay', startReplay], ['Main menu', toMenu]];
    if (o.kind !== 'finish') return menu.panel({ head: o.kind === 'dsq' ? 'Disqualified' : 'Did not finish', sub: o.reason, table: Menu.splits(names, tm.splits, G.ref?.splits, G.refLabel), acts, back: toMenu });
    const t = tm.time, gap = G.ref ? t - G.ref.time : 0, big = `${formatTime(t)}<small class="${gap <= 0 ? 'g' : 'b'}">${G.ref ? formatDelta(gap) : ''}</small>`;
    const sp = Menu.splits([...names, 'Finish'], [...tm.splits, t], G.ref ? [...G.ref.splits, G.ref.time] : null, G.refLabel);
    if (opt.mode === 'race') {
      const me = { name: 'You', nat: 'AUT', time: t }, list = [...field, me].sort((a, b) => a.time - b.time), pos = list.indexOf(me) + 1;
      menu.panel({ head: pos === 1 ? def.winText : pos <= 3 ? `Podium: ${pos === 2 ? 'second' : 'third'} place` : `${pos}th place`, sub: `Top speed ${tm.maxSpeed.toFixed(1)} km/h`, big, table: Menu.results(list, me), acts, back: toMenu });
    } else if (opt.mode === 'quali') {
      if (o.q) acts.unshift(['Enter the race', () => { opt.mode = 'race'; keep(); startRun(); }]);
      menu.panel({ head: o.q ? 'Qualified' : 'Not qualified', sub: o.q ? 'You are in the race.' : `You need ${formatTime(def.qualifyTime)} or faster.`, big, table: sp, acts, back: toMenu });
    } else menu.panel({ head: o.best ? 'New personal best' : 'Finished', sub: `Top speed ${tm.maxSpeed.toFixed(1)} km/h${tm.missed.length ? ` · ${tm.missed.length} missed gate${tm.missed.length > 1 ? 's' : ''}, time does not count` : ''}`, big, table: sp, acts, back: toMenu });
  }

  function startReplay() { menu.clear(); G.state = 'replay'; G.replayT = Math.max(0, G.rec.startOffset() - 1.2); racer.reset(); cam.reset(); tracks.clear(); spray.clear(); hud.show(true); $('hud').classList.add('replay'); G.tv = true; hud.hint(input.lastDevice === 'gamepad' ? 'Y: camera   B: end replay' : 'C: camera   Esc: end replay'); }

  function copyPrev() { for (const k of FIELDS) G.prev[k] = sk[k]; G.prev.heading = sk.heading; }

  // ---- One simulation step -------------------------------------------------
  function simulate(dt) {
    copyPrev();
    const i = { steer: input.steer, tuck: input.tuck, brake: input.brake, absorb: input.absorb };
    if (tm.finished) { i.tuck = 0; i.steer = clamp(i.steer - sk.d * 0.02, -1, 1); i.brake = 1; if (sk.speed < 1.2) { sk.vx = sk.vy = sk.vz = 0; sk.speed = 0; return; } }
    else if (opt.assist === 'light' && !sk.crashed) { const a = assistant.input(sk); i.steer = clamp(i.steer * 0.85 + a.steer * 0.42 * (1 - 0.45 * Math.abs(i.steer)), -1, 1); }
    if (params.has('demo')) Object.assign(i, tm.finished ? {} : assistant.input(sk)); // used by the automated test
    sk.step(i, dt);
    for (const e of tm.update(sk, dt)) {
      if (e.type === 'miss') {
        if (opt.mode === 'training') hud.message('Gate missed', input.lastDevice === 'gamepad' ? 'Hold LB to rewind' : 'Hold Backspace to rewind', true, 1500);
        else { hud.message('Gate missed', '', true, 2500); end('dsq', `Missed the gate at ${def.sections[course.sectionAt(e.gate.s)].name}`); }
      } else if (e.type === 'gate') { for (const [side, edge] of [[0, e.gate.left], [1, e.gate.right]]) if (Math.abs(sk.d - edge) < 0.55) { props.hitGate(e.gate.index, side); sound.gate(); input.hit(0.35, 0.6, 0.12); sk.vx *= 0.995; sk.vz *= 0.995; } }
      else if (e.type === 'split') { if (G.ref?.splits?.[e.index]) { const d = e.time - G.ref.splits[e.index]; hud.delta(d, `${splitNames[e.index]} ${G.refLabel}`); sound.split(d <= 0); } }
      else if (e.type === 'trap') hud.trap(e.kmh);
      else if (e.type === 'finish') end('finish');
    }
    for (const e of sk.events.splice(0)) {
      if (e.type === 'land') { sound.land(e.hit); input.hit(clamp(e.hit / 11), clamp(e.hit / 16), 0.22); if (e.len > 22 && !sk.crashed) hud.message(`${e.len.toFixed(0)} m`, '', false, 1100); puff(24, clamp(e.hit / 9)); }
      else if (e.type === 'net') { sound.net(); input.hit(0.8, 0.6, 0.2); puff(10, 0.6); }
      else if (e.type === 'crash') { sound.crash(); input.hit(1, 1, 0.6); puff(60, 1.3); G.crashT = 0; if (opt.mode === 'training') hud.message('Crash', `${e.reason}. Hold ${input.lastDevice === 'gamepad' ? 'LB' : 'Backspace'} to rewind, ${input.lastDevice === 'gamepad' ? 'View' : 'R'} to restart`, true, 0); else { hud.message('Out', e.reason, true, 0); end('dnf', `${e.reason} at ${def.sections[course.sectionAt(sk.s)].name}`); } }
    }
    G.recAcc += dt; if (G.recAcc >= 1 / RATE - 1e-6) { G.recAcc -= 1 / RATE; G.rec.push(sk, tm.time); if (opt.mode === 'training') G.snaps.push(snap()); }
  }

  function puff(n, k) { for (let i = 0; i < n; i++) spray.emit(sk.x + (Math.random() - 0.5) * 1.4, sk.y + 0.1, sk.z + (Math.random() - 0.5) * 1.4, sk.vx * 0.55 + (Math.random() - 0.5) * 7 * k, sk.vy * 0.4 + Math.random() * 5 * k, sk.vz * 0.55 + (Math.random() - 0.5) * 7 * k, 0.25 + Math.random() * 0.4, 0.6 + Math.random() * 0.7, 0.55); }

  /** Spray and tracks from any state (live run or replay). */
  let lx = 0, lz = 0, sprayAcc = 0;
  function snowEffects(st, dt, r) {
    const sh = Math.sin(st.heading), ch = -Math.cos(st.heading), rx = -ch, rz = sh, v = st.speed, edge = st.air ? 0 : clamp(Math.abs(st.lat) / 16) * clamp(v / 16) + clamp(Math.abs(st.slip) * 4) + st.brake * clamp(v / 10) + (st.crashed ? 0.5 * clamp(v / 10) : 0);
    const vx = st.vx ?? sh * v, vz = st.vz ?? ch * v, vy = st.vy || 0;
    sprayAcc += (edge * 260 + (st.air ? 0 : v * 1.1)) * dt * (Q.spray / 900); const out = -Math.sign(st.lat) || 1;
    r.skiPoint(0, 0.7, tmp.a); r.skiPoint(1, 0.7, tmp.b);
    while (sprayAcc > 1) { sprayAcc--; const p = Math.random() < 0.5 ? tmp.a : tmp.b, q = Math.random(), k = Math.random(), up = (0.6 + 4.6 * k * edge), side = out * (0.4 + 5.2 * edge * k); spray.emit(p.x - vx * dt * q + (Math.random() - 0.5) * 0.12, p.y + 0.04 - vy * dt * q, p.z - vz * dt * q + (Math.random() - 0.5) * 0.12, vx * 0.42 + rx * side, vy * 0.35 + up, vz * 0.42 + rz * side, 0.10 + 0.22 * Math.random() * (0.5 + edge), 0.35 + Math.random() * 0.55 * (0.6 + edge), 0.22 + 0.42 * edge); }
    if (Math.hypot(st.x - lx, st.z - lz) > 0.9) { lx = st.x; lz = st.z; r.skiPoint(0, 0.2, tmp.a); r.skiPoint(1, 0.2, tmp.b); tracks.push(tmp.a, tmp.b, rx, rz, 0.035 + 0.05 * clamp(edge), st.air || st.crashed ? 0 : 0.16 + 0.2 * clamp(edge), (x, z) => course.height(x, z, st.s)); }
  }
  const crowdLevel = (s) => { let c = 0; for (const [a, b, v] of def.world.crowdZones) c = Math.max(c, v * clamp(1 - Math.max(a - s, s - b, 0) / 90)); return c; };

  // ---- Frame ---------------------------------------------------------------
  const focus = new THREE.Vector3(); let last = performance.now(), slow = 0, frames = 0, frameAcc = 0;
  function frame(now, forced, skipDraw) {
    const dt = forced ?? Math.min(0.1, (now - last) / 1000); last = now;
    input.poll(dt); const a = input.act; let st = G.view, mode = 'run', camMode = null, crowd = 0, live = false;
    if (Object.values(a).some(Boolean)) sound.unlock();
    if (menu.open) { menu.nav(a); if (G.state !== 'menu' && G.paused && a.pause && !a.back) resume(); }
    else if (a.pause && G.state !== 'replay') { pauseMenu(); }
    else if (a.restart && ['start', 'run', 'finish'].includes(G.state)) startRun();
    else if (a.camera && G.state !== 'finish') { if (G.state === 'replay') { G.tv = !G.tv; cam.reset(); } else { cam.view = opt.view = VIEWS[(VIEWS.indexOf(cam.view) + 1) % VIEWS.length]; keep(); cam.reset(); toast(`Camera: ${cam.view}`); } }

    if (G.state === 'menu') {
      G.demoT += dt; if (G.demoT > pace.duration - 1) { G.demoT = 0; cam.reset(); racer.reset(); }
      pace.sample(G.demoT, st); st.happy = false; camMode = 'tv'; crowd = 0.12;
    } else if (G.state === 'replay') {
      G.replayT += dt; const done = G.replayT >= G.rec.duration; G.rec.sample(G.replayT, st); st.landing = 0; camMode = G.tv ? 'tv' : null; crowd = crowdLevel(st.s) * 0.8;
      hud.update(st, st.time, undefined, false); if (done || a.back || a.pause) { hud.hint(''); results(); G.state = 'done'; }
    } else if (G.paused) { crowd = 0.1; live = true; }
    else {
      live = true;
      if (G.state === 'start') {
        G.t += dt; const n = Math.floor(G.t - 0.6); // three beeps, one second apart, then go
        if (n >= 0 && G.beep <= Math.min(n, 3)) { G.beep = n + 1; sound.beep(n >= 3); hud.count(Math.min(n + 1, 3) === 3 && n >= 3 ? 3 : Math.min(n + 1, 3) - (n < 3 ? 0 : 0)); if (n < 3) hud.count(Math.min(n + 1, 2.99)); }
        if (G.t > 3.6) { hud.hint(input.lastDevice === 'gamepad' ? 'A or RT: push off' : '↑ or Enter: push off'); G.wand = damp(G.wand, 0.12, 4, dt); if (input.tuck > 0.4 || a.confirm || G.t > 9 || params.has('demo')) { G.state = 'run'; G.t = 0; hud.count(-1); hud.hint(''); sound.push(); input.hit(0.4, 0.7, 0.25); } }
        mode = 'start'; sk.push = Math.max(0, Math.sin(clamp((G.t - 3.1) / 0.9) * Math.PI)) * 0.25;
      } else if (G.state === 'run' || G.state === 'finish') {
        const rw = opt.mode === 'training' && input.rewind && G.state === 'run' && G.snaps.length > 2; hud.rewinding(rw);
        if (rw) {
          G.rwA = (G.rwA || 0) + dt * RATE * 2.2; const n = Math.min(G.rwA | 0, G.snaps.length - 2); G.rwA -= n; if (n) { G.snaps.length -= n; G.rec.truncate(G.snaps.length); }
          restore(G.snaps.at(-1)); copyPrev(); G.acc = 0; hud.message('Rewind', '', false, 300); if (racer.tumble > 0.5) racer.tumble = 0.4; for (const g of props.gateState) g.t = 2;
        } else {
          G.acc += dt; let guard = 0; while (G.acc >= STEP_DT && guard++ < 24) { simulate(STEP_DT); G.acc -= STEP_DT; } if (guard >= 24) G.acc = 0;
        }
        G.t += dt; G.wand = damp(G.wand, sk.s > -0.6 ? (G.t < 2.4 ? 1 : 0) : 0, sk.s > -0.6 ? 16 : 4, dt);
        sk.push = G.t < 2.2 ? Math.max(0, Math.sin(G.t * 6.2)) * (1 - G.t / 2.2) : 0;
        if (G.t < 2 && G.t - dt < 1 && G.t >= 1) sound.push();
        mode = G.state === 'finish' ? 'finish' : G.t < 1.6 ? 'start' : 'run'; if (G.state === 'finish') camMode = 'finish';
        if (G.over) { G.overT += dt; if (!G.resultShown && G.overT > (G.over.kind === 'finish' ? 5 : 3.2)) results(); }
      }
      // Between two physics steps, show the blend, so motion is smooth at any refresh rate
      const u = clamp(G.acc / STEP_DT); for (const k of SIM) st[k] = sk[k]; for (const k of FIELDS) st[k] = lerp(G.prev[k], sk[k], u); st.heading = G.prev.heading + wrapAngle(sk.heading - G.prev.heading) * u; st.push = sk.push; st.happy = G.happy; st.look = input.look;
      crowd = crowdLevel(sk.s); let gs;
      if (G.ghost && G.state !== 'finish') { const g = G.ghost.sample(G.ghostOff + (tm.running || tm.time ? tm.time : -1.0), G.gst ||= {}); ghostRacer.group.visible = tm.time > 0 && Math.hypot(g.x - st.x, g.z - st.z) > 2.2; if (ghostRacer.group.visible) ghostRacer.update(g, dt); gs = g.s; } else ghostRacer.group.visible = false;
      if (!G.resultShown) hud.update(st, tm.time, gs, tm.finished);
    }
    if (!G.paused) {
      racer.firstPerson = cam.view === 'helmet' && !camMode; racer.update(st, dt, mode); racer.group.visible = true; racer.body.head.visible = !(cam.view === 'helmet' && !camMode);
      if (st.speed > 1) snowEffects(st, dt, racer);
      spray.update(dt); props.update(dt); props.setWand(G.wand); props.moveLift(now / 1000);
      cam.update(st, racer, dt, camMode);
    }
    U.speed.value = camMode ? 0 : clamp((st.speed - 18) / 24);
    sound.update(dt, G.paused || G.state === 'menu' ? null : st, crowd);
    if (live && !G.paused && G.state !== 'start') { const e = clamp(Math.abs(st.lat) / 18), v = clamp(st.speed / 38); input.rumble(dt, st.air ? 0 : clamp((st.load - 1.6) * 0.28), st.air ? 0 : v * (0.05 + 0.32 * st.chatter + 0.10 * e), st.air ? 0 : e * 0.35 * v); }
    sky.follow(focus.set(st.x, st.y, st.z), camera.position); forest.update(camera.position); G.debugCam?.(camera); if (!skipDraw) draw();

    // Keep the frame rate: lower the resolution in small steps when the GPU cannot keep up.
    if (forced === undefined && document.visibilityState === 'visible') { frameAcc += dt; if (++frames >= 90) { const avg = frameAcc / frames; frames = 0; frameAcc = 0; if (avg > 1 / 46 && ratio > 0.5) { ratio = Math.max(0.5, ratio * 0.86); resize(); } G.fps = 1 / avg; } }
  }

  input.onDevice = (t) => { if (t === 'connected') toast('Controller connected'); else if (t === 'disconnected') { toast('Controller disconnected'); if (['start', 'run'].includes(G.state) && !G.paused && !menu.open) pauseMenu(); } menu.setPad(!!input.pad || t === 'connected'); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { input.stopRumble(); if (G.state === 'run' && !G.paused && !menu.open) pauseMenu(); } });
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  await progress(0.92, 'Warming up'); toMenu(); G.paused = false;
  Object.assign(window, { game: { G, sk, tm, course, cam, opt, renderer, scene, camera, racer: () => racer, frame, startRun, toMenu, pace, field, props, sky, input, sound, backend, trees: trees.length, SKIS } });
  frame(performance.now(), 1 / 60);
  await progress(1); $('loading').style.opacity = 0; setTimeout(() => $('loading').remove(), 600);
  if (backend !== 'WebGPU') toast('WebGPU is not available here, using WebGL 2');
  last = performance.now(); if (!params.has('manual')) renderer.setAnimationLoop((t) => frame(performance.now()));
}

boot().catch((e) => { console.error(e); $('ldt').textContent = `The game could not start: ${e.message}. Please update your browser (Edge or Chrome 113 or newer) and graphics driver.`; });
