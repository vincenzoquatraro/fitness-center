// node core.test.mjs  — prova del nucleo con serie simulate: squat (di lato), alzate laterali e curl (di fronte)
import { PoseSmoother, summarize, viewInfo, angleAt, LM } from './core.js';
import { EXERCISES, Session } from './exercises.js';

let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) fails++; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const noise = s => (rnd() - 0.5) * 2 * s;

const L1 = 0.45, L2 = 0.43, TORSO = 0.5, PX = 400, W = 720, H = 1280;
const rad = d => d * Math.PI / 180;
function body(theta) {           // theta = angolo interno del ginocchio (gradi)
  const s = rad((180 - theta) * 0.45);                 // tibia inclinata in avanti
  const ankle = { x: 0, y: 0 }, u = { x: Math.sin(s), y: Math.cos(s) };
  const knee = { x: ankle.x + L2 * u.x, y: ankle.y + L2 * u.y };
  const rot = (v, a) => ({ x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) });
  const c1 = rot({ x: -u.x, y: -u.y }, rad(theta)), c2 = rot({ x: -u.x, y: -u.y }, -rad(theta));
  const v = c1.x < c2.x ? c1 : c2;                       // la coscia va indietro
  const hip = { x: knee.x + L1 * v.x, y: knee.y + L1 * v.y };
  const tl = rad((180 - theta) * 0.35);
  const sh = { x: hip.x + TORSO * Math.sin(tl), y: hip.y + TORSO * Math.cos(tl) };
  return { ankle, knee, hip, sh };
}
function pose(theta, t, lost) {
  const b = body(theta), kp = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0.1 })), world = kp.map(() => ({ x: 0, y: 0, z: 0 }));
  const put = (i, p, v, dz) => {
    kp[i] = { x: W / 2 + p.x * PX + noise(2), y: H * 0.8 - p.y * PX + noise(2), v };
    world[i] = { x: p.x + noise(0.005), y: -(p.y - b.hip.y) + noise(0.005), z: dz + noise(0.005) };
  };
  // lato sinistro verso la telecamera, destro nascosto
  put(11, b.sh, 0.95, 0); put(23, b.hip, 0.95, 0); put(25, b.knee, 0.95, 0); put(27, b.ankle, 0.95, 0);
  put(12, b.sh, 0.4, 0.3); put(24, b.hip, 0.4, 0.3); put(26, b.knee, 0.4, 0.3); put(28, b.ankle, 0.4, 0.3);
  if (lost) for (const p of kp) p.v = 0;
  return { t, kp, world };
}

// copione: in piedi 1 s, 6 ripetizioni (discesa 1.5 s, pausa 0.3, salita sempre più lenta), un mezzo piegamento
const plan = [];
const seg = (a, b, dur) => plan.push({ a, b, dur });
seg(175, 175, 1.0);
const conc = [0.9, 0.9, 1.0, 1.1, 1.3, 1.6];
for (let i = 0; i < 6; i++) { seg(175, 78, 1.5); seg(78, 78, 0.3); seg(78, 175, conc[i]); seg(175, 175, 0.8); }
seg(175, 150, 0.6); seg(150, 175, 0.6); seg(175, 175, 1.0);   // mezzo piegamento: non conta
const fps = 30, frames = [];
let t = 0;
for (const p of plan) for (let i = 0; i < Math.round(p.dur * fps); i++) {
  const k = p.a + (p.b - p.a) * (0.5 - 0.5 * Math.cos(Math.PI * i / Math.round(p.dur * fps)));
  frames.push({ k, t }); t += 1 / fps;
}

// geometria: l'angolo ricostruito deve essere quello del copione
const g = body(90); ok(Math.abs(angleAt(g.hip, g.knee, g.ankle) - 90) < 0.01, 'geometria del corpo simulato: ginocchio 90°');

function run(ex, poses) {
  const sm = new PoseSmoother(), live = [], merged = [];
  const ses = new Session(EXERCISES[ex], { onRep: (r, nuova) => (nuova ? live : merged).push(r.n) });
  let maxErr = 0;
  for (const { p, truth } of poses) {
    if (!p) { ses.lost(truth.t); continue; }
    const fr = ses.push(sm.apply(p));
    if (truth.k != null && fr[0].value != null && truth.i > 5) maxErr = Math.max(maxErr, Math.abs(fr[0].value - truth.k));
  }
  return { ses, reps: ses.reps, live, merged, maxErr, s: ses.summary() };
}

console.log('\n— Squat (di lato)');
{
  const poses = frames.map((f, i) => ({ p: pose(f.k, f.t, i % 97 === 50), truth: { k: f.k, t: f.t, i } }));
  const { ses, reps, live, maxErr, s } = run('squat', poses);
  ok(reps.length === 6, `ripetizioni contate: ${reps.length} (attese 6)`);
  ok(ses.partials === 1, `piegamenti parziali scartati: ${ses.partials} (atteso 1)`);
  ok(live.length === 6, 'ogni ripetizione arriva subito, appena finita');
  ok(maxErr < 8, `errore massimo dell'angolo dopo il filtro: ${maxErr.toFixed(1)}°`);
  ok(reps.every(r => Math.abs(r.peak - 78) <= 4), 'profondità ~78°: ' + reps.map(r => r.peak).join(' '));
  const gb = body(78), expBelow = gb.hip.y <= gb.knee.y;
  ok(reps.every(r => r.below === expBelow), `sotto il parallelo come la geometria (${expBelow})`);
  ok(reps.every(r => r.t1 > 1.1 && r.t1 < 2.0), 'discesa ~1.5 s: ' + reps.map(r => r.t1).join(' '));
  ok(reps[5].t2 > reps[0].t2 + 0.4, 'salita: ' + reps.map(r => r.t2).join(' '));
  ok(reps.every(r => r.arm === null && r.asym === null), 'nessun braccio, nessuna differenza S-D');
  console.log(JSON.stringify(s));
  ok(s.slowdownPct >= 40, `rallentamento rilevato: ${s.slowdownPct}%`);
  ok(s.trunkMaxAvg > 25 && s.trunkMaxAvg < 45, `inclinazione busto ~34°: ${s.trunkMaxAvg}`);
  const vi = viewInfo(pose(175, 0).kp, W, H);
  ok(vi.view === 'lato', `inquadratura riconosciuta: ${vi.view} (${vi.ratio.toFixed(2)})`);
  ok(summarize([]).reps === 0, 'riepilogo di una serie vuota');
  const r2 = run('squat', frames.map((f, i) => { const p = pose(f.k, f.t); p.world = null; return { p, truth: { t: f.t, i } }; }));
  ok(r2.reps.length === 6, `solo 2D: ${r2.reps.length} ripetizioni`);
}

/* ---- corpo di fronte: braccia ---- */
// angoli per braccio: abd = apertura dal fianco, el = angolo del gomito (180 = disteso), lean = busto
function front({ abdL, abdR, elL, elR, lean = 0 }, t) {
  const kp = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0.1 })), world = kp.map(() => ({ x: 0, y: 0, z: 0 }));
  const lr = rad(lean);   // inclinazione indietro, verso la telecamera (z)
  const hipC = { x: 0, y: 0.95, z: 0 };
  const up = { x: 0, y: Math.cos(lr), z: -Math.sin(lr) };
  const sh = s => ({ x: s * 0.19, y: hipC.y + 0.5 * up.y, z: 0.5 * up.z });
  const hip = s => ({ x: s * 0.14, y: hipC.y, z: 0 });
  const arm = (s, abd, el) => {
    const S = sh(s), a = rad(abd);
    // braccio nel piano frontale; per il curl l'avambraccio va in avanti (z)
    const E = { x: S.x + s * 0.3 * Math.sin(a), y: S.y - 0.3 * Math.cos(a), z: S.z };
    const f = rad(180 - el);
    const dirU = { x: s * Math.sin(a), y: -Math.cos(a), z: 0 };
    const W2 = { x: E.x + 0.27 * dirU.x * Math.cos(f), y: E.y + 0.27 * dirU.y * Math.cos(f), z: E.z - 0.27 * Math.sin(f) };
    return { S, E, W: W2 };
  };
  const put = (i, p, v) => {
    kp[i] = { x: W / 2 + p.x * PX + noise(2), y: H * 0.75 - p.y * PX + noise(2), v };
    world[i] = { x: p.x + noise(0.004), y: -(p.y - hipC.y) + noise(0.004), z: p.z + noise(0.004) };
  };
  // il sinistro della persona appare a destra nell'immagine (persona di fronte)
  const A = { L: arm(1, abdL, elL), R: arm(-1, abdR, elR) };
  put(LM.L_SH, A.L.S, 0.95); put(LM.L_EL, A.L.E, 0.95); put(LM.L_WR, A.L.W, 0.95); put(LM.L_HIP, hip(1), 0.95);
  put(LM.R_SH, A.R.S, 0.95); put(LM.R_EL, A.R.E, 0.95); put(LM.R_WR, A.R.W, 0.95); put(LM.R_HIP, hip(-1), 0.95);
  put(LM.L_KN, { x: 0.14, y: 0.5, z: 0 }, 0.9); put(LM.R_KN, { x: -0.14, y: 0.5, z: 0 }, 0.9);
  put(LM.L_AN, { x: 0.14, y: 0.05, z: 0 }, 0.9); put(LM.R_AN, { x: -0.14, y: 0.05, z: 0 }, 0.9);
  return { t, kp, world };
}
// copione generico: lista di [stato iniziale, stato finale, durata]; interpola ogni chiave
function script(segs) {
  const out = []; let t = 0, i = 0;
  for (const [a, b, dur] of segs) {
    const n = Math.round(dur * fps);
    for (let k = 0; k < n; k++) {
      const u = 0.5 - 0.5 * Math.cos(Math.PI * k / n), st = {};
      for (const key of Object.keys(a)) st[key] = a[key] + (b[key] - a[key]) * u;
      out.push({ st, t, i: i++ }); t += 1 / fps;
    }
  }
  return out;
}

console.log('\n— Alzate laterali (di fronte, due braccia insieme)');
{
  // l'angolo si misura dalla linea spalla-anca: con anche più strette delle spalle è ~5,7° in più
  const OFF = Math.atan2(0.05, 0.5) * 180 / Math.PI;
  const R0 = { abdL: 12, abdR: 12, elL: 170, elR: 170, lean: 0 };
  const segs = [[R0, R0, 1]];
  const tops = [[90, 80], [90, 80], [92, 82], [88, 78], [90, 80]];   // il destro sale 10° meno
  const up = [0.9, 0.9, 1.0, 1.2, 1.4];
  tops.forEach(([l, r], i) => { const T = { ...R0, abdL: l, abdR: r }; segs.push([R0, T, up[i]], [T, T, 0.2], [T, R0, 1.4], [R0, R0, 0.6]); });
  const poses = script(segs).map(x => ({ p: front(x.st, x.t), truth: { k: x.st.abdL + OFF, t: x.t, i: x.i } }));
  const { reps, live, merged, maxErr, s } = run('alzate', poses);
  ok(reps.length === 5, `ripetizioni: ${reps.length} (attese 5, le due braccia insieme contano una)`);
  ok(live.length === 5 && merged.length === 5, `unite le due braccia: ${merged.length}/5`);
  ok(reps.every(r => r.arm === 'LR'), 'ogni ripetizione ha entrambe le braccia');
  ok(maxErr < 8, `errore massimo dell'angolo: ${maxErr.toFixed(1)}°`);
  ok(reps.every(r => Math.abs(r.peak - 85 - OFF) <= 4), 'altezza media ~91°: ' + reps.map(r => r.peak).join(' '));
  ok(reps.every(r => Math.abs(r.asym - 10) <= 4), 'differenza S-D ~10°: ' + reps.map(r => r.asym).join(' '));
  ok(reps.every(r => r.swing != null && r.swing < 6), 'busto fermo: ' + reps.map(r => r.swing).join(' '));
  ok(s.slowdownPct >= 30, `salita più lenta alla fine: ${s.slowdownPct}%`);
  console.log(JSON.stringify(s));
  const vi = viewInfo(front(R0, 0).kp, W, H, EXERCISES.alzate.parts);
  ok(vi.view === 'fronte', `inquadratura riconosciuta: ${vi.view} (${vi.ratio.toFixed(2)})`);
}

console.log('\n— Curl alternati (di fronte)');
{
  const R0 = { abdL: 8, abdR: 8, elL: 165, elR: 165, lean: 0 };
  const segs = [[R0, R0, 1]];
  for (let i = 0; i < 8; i++) {
    const T = i % 2 ? { ...R0, elR: 40 } : { ...R0, elL: 40 };
    segs.push([R0, T, 1.0], [T, T, 0.2], [T, R0, 1.3], [R0, R0, 0.4]);
  }
  const poses = script(segs).map(x => ({ p: front(x.st, x.t), truth: { t: x.t, i: x.i } }));
  const { reps, merged } = run('curl', poses);
  ok(reps.length === 8, `ripetizioni: ${reps.length} (attese 8, 4 per braccio)`);
  ok(merged.length === 0, 'alternati: nessuna unione');
  ok(reps.filter(r => r.arm === 'L').length === 4 && reps.filter(r => r.arm === 'R').length === 4, 'braccia: ' + reps.map(r => r.arm).join(''));
  ok(reps.every(r => Math.abs(r.peak - 40) <= 5), 'gomito in alto ~40°: ' + reps.map(r => r.peak).join(' '));
  ok(reps.every(r => r.t1 > 0.7 && r.t1 < 1.4), 'salita ~1 s: ' + reps.map(r => r.t1).join(' '));
}

console.log('\n— Curl con slancio (due braccia insieme, il busto va indietro)');
{
  const R0 = { abdL: 8, abdR: 8, elL: 165, elR: 165, lean: 0 };
  const segs = [[R0, R0, 1]];
  for (let i = 0; i < 4; i++) {
    const T = { ...R0, elL: 45, elR: 45, lean: i < 2 ? 2 : 22 };    // le ultime due con 20° di slancio
    segs.push([R0, T, 1.0], [T, T, 0.2], [T, R0, 1.3], [R0, R0, 0.5]);
  }
  const poses = script(segs).map(x => ({ p: front(x.st, x.t), truth: { t: x.t, i: x.i } }));
  const { reps, s } = run('curl', poses);
  ok(reps.length === 4, `ripetizioni: ${reps.length} (attese 4)`);
  ok(reps[0].swing < 8 && reps[3].swing > 14, 'slancio: ' + reps.map(r => r.swing).join(' '));
  console.log(JSON.stringify(s));
}

console.log(fails ? `\n${fails} FALLITI` : '\nTUTTO OK');
process.exit(fails ? 1 : 0);
