// node core.test.mjs  — prova del nucleo con una serie di squat simulata (vista di lato)
import { PoseSmoother, squatFrame, SquatCounter, summarize, viewInfo, angleAt } from './core.js';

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

const sm = new PoseSmoother(), counter = new SquatCounter();
const live = [];
let maxErr = 0;
frames.forEach((f, i) => {
  const lost = i % 97 === 50;                                // ogni tanto un fotogramma perso
  const fr = squatFrame(sm.apply(pose(f.k, f.t, lost)));
  if (fr.knee != null && i > 5) maxErr = Math.max(maxErr, Math.abs(fr.knee - f.k));
  const r = counter.push(fr);
  if (r.rep) live.push(r.rep);
});
const reps = counter.reps;
ok(reps.length === 6, `ripetizioni contate: ${reps.length} (attese 6)`);
ok(counter.partials === 1, `piegamenti parziali scartati: ${counter.partials} (atteso 1)`);
ok(live.length === 6, 'ogni ripetizione arriva subito, appena finita');
ok(maxErr < 8, `errore massimo dell'angolo dopo il filtro: ${maxErr.toFixed(1)}°`);
ok(reps.every(r => Math.abs(r.kneeMin - 78) <= 4), 'profondità ~78°: ' + reps.map(r => r.kneeMin).join(' '));
const gb = body(78), expBelow = gb.hip.y <= gb.knee.y;
ok(reps.every(r => r.below === expBelow), `sotto il parallelo come la geometria (${expBelow})`);
{ const d = body(60); console.log('  a 60°: anca-ginocchio', (d.hip.y - d.knee.y).toFixed(2), 'm'); }
ok(reps.every(r => r.ecc > 1.1 && r.ecc < 2.0), 'discesa ~1.5 s: ' + reps.map(r => r.ecc).join(' '));
ok(reps[5].conc > reps[0].conc + 0.4, 'salita: ' + reps.map(r => r.conc).join(' '));
ok(reps.every(r => r.asym === null), 'simmetria non stimata se il secondo lato è nascosto');
const s = summarize(reps);
console.log(JSON.stringify(s));
ok(s.slowdownPct >= 40, `rallentamento rilevato: ${s.slowdownPct}%`);
ok(s.trunkMaxAvg > 25 && s.trunkMaxAvg < 45, `inclinazione busto ~34°: ${s.trunkMaxAvg}`);
const vi = viewInfo(pose(175, 0).kp, W, H);
ok(vi.view === 'lato', `inquadratura riconosciuta: ${vi.view} (${vi.ratio.toFixed(2)})`);
ok(summarize([]).reps === 0, 'riepilogo di una serie vuota');

// senza world (solo 2D) deve funzionare lo stesso
const c2 = new SquatCounter(), sm2 = new PoseSmoother();
frames.forEach(f => { const p = pose(f.k, f.t); p.world = null; c2.push(squatFrame(sm2.apply(p))); });
ok(c2.reps.length === 6, `solo 2D: ${c2.reps.length} ripetizioni`);

console.log(fails ? `\n${fails} FALLITI` : '\nTUTTO OK');
process.exit(fails ? 1 : 0);
