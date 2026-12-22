/* Biomeccanica — nucleo di calcolo (nessun DOM, nessun modello: solo numeri).
 *
 * Pensato per essere riusato tale e quale nell'app vera: riceve "pose" in un formato neutro
 * e restituisce angoli, ripetizioni e indicatori. Derivato da padel-vision/backend/vision/biomech.py
 * (filtro One-Euro, angoli interni dei giunti, velocità angolari).
 *
 * Formato di ingresso (uno per fotogramma):
 *   { t: secondi, kp: [{x, y, v}] in pixel (33 punti, topologia BlazePose),
 *     world: [{x, y, z}] in metri con origine alle anche (facoltativo) }
 * La topologia a 33 punti è quella di MediaPipe Pose e di Google ML Kit Pose (Android/iOS):
 * lo stesso nucleo funziona con il modello del browser e con quello nativo.
 */

export const LM = {
  NOSE: 0, L_SH: 11, R_SH: 12, L_EL: 13, R_EL: 14, L_WR: 15, R_WR: 16,
  L_HIP: 23, R_HIP: 24, L_KN: 25, R_KN: 26, L_AN: 27, R_AN: 28, L_HEEL: 29, R_HEEL: 30, L_FT: 31, R_FT: 32,
};
export const VIS_MIN = 0.5;

/* ---------- filtro One-Euro (Casiez et al. 2012), a tempo variabile ---------- */
export class OneEuro {
  constructor(minCutoff = 1.5, beta = 0.05, dCutoff = 1.0) {
    this.minCutoff = minCutoff; this.beta = beta; this.dCutoff = dCutoff;
    this.x = null; this.dx = 0; this.t = null;
  }
  static alpha(cutoff, dt) { const tau = 1 / (2 * Math.PI * cutoff); return 1 / (1 + tau / dt); }
  reset() { this.x = null; this.dx = 0; this.t = null; }
  filter(x, t) {
    if (this.x === null || t <= this.t) { this.x = x; this.dx = 0; this.t = t; return x; }
    const dt = Math.min(t - this.t, 0.5); this.t = t;
    const dx = (x - this.x) / dt;
    this.dx += OneEuro.alpha(this.dCutoff, dt) * (dx - this.dx);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += OneEuro.alpha(cutoff, dt) * (x - this.x);
    return this.x;
  }
}

/* Liscia tutti i punti della posa; i punti poco visibili non entrano nel filtro. */
export class PoseSmoother {
  constructor(n = 33, opts = {}) {
    const mk = () => new OneEuro(opts.minCutoff ?? 1.5, opts.beta ?? 0.05);
    this.f2 = Array.from({ length: n }, () => [mk(), mk()]);
    // in metri: beta più alto perché le velocità sono piccole in valore assoluto
    this.f3 = Array.from({ length: n }, () => [mk(), mk(), mk()].map(f => (f.beta = opts.betaWorld ?? 4, f)));
  }
  reset() { for (const a of this.f2.concat(this.f3)) for (const f of a) f.reset(); }
  apply(pose) {
    const kp = pose.kp.map((p, i) => p.v >= VIS_MIN
      ? { x: this.f2[i][0].filter(p.x, pose.t), y: this.f2[i][1].filter(p.y, pose.t), v: p.v } : { ...p });
    const world = pose.world ? pose.world.map((p, i) => (pose.kp[i].v >= VIS_MIN
      ? { x: this.f3[i][0].filter(p.x, pose.t), y: this.f3[i][1].filter(p.y, pose.t), z: this.f3[i][2].filter(p.z, pose.t) } : { ...p })) : null;
    return { ...pose, kp, world };
  }
}

/* ---------- geometria ---------- */
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: (a.z || 0) - (b.z || 0) });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const norm = a => Math.sqrt(dot(a, a));
const deg = r => r * 180 / Math.PI;

/* angolo interno in b (gradi), 2D o 3D */
export function angleAt(a, b, c) {
  if (!a || !b || !c) return null;
  const v1 = sub(a, b), v2 = sub(c, b), n = norm(v1) * norm(v2);
  if (n < 1e-9) return null;
  return deg(Math.acos(Math.max(-1, Math.min(1, dot(v1, v2) / n))));
}
/* angolo fra due vettori (gradi) */
export function vecAngle(v1, v2) {
  const n = norm(v1) * norm(v2);
  if (n < 1e-9) return null;
  return deg(Math.acos(Math.max(-1, Math.min(1, dot(v1, v2) / n))));
}
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: ((a.z || 0) + (b.z || 0)) / 2 });

/* ---------- lettura di un fotogramma per lo squat ---------- */
/* Lato più visibile alla telecamera (nella ripresa di lato quello lontano è nascosto). */
export function sideVisibility(kp) {
  const s = (a, b, c) => (kp[a].v + kp[b].v + kp[c].v) / 3;
  return { L: s(LM.L_HIP, LM.L_KN, LM.L_AN), R: s(LM.R_HIP, LM.R_KN, LM.R_AN) };
}

/* Inquadratura: di lato, di fronte, o non riconoscibile; quanto del corpo è dentro. */
export function viewInfo(kp, w, h) {
  const need = [LM.L_SH, LM.R_SH, LM.L_HIP, LM.R_HIP, LM.L_KN, LM.R_KN, LM.L_AN, LM.R_AN];
  const vis = need.reduce((s, i) => s + kp[i].v, 0) / need.length;
  const sh = mid(kp[LM.L_SH], kp[LM.R_SH]), hp = mid(kp[LM.L_HIP], kp[LM.R_HIP]);
  const torso = Math.hypot(sh.x - hp.x, sh.y - hp.y);
  const shW = Math.abs(kp[LM.L_SH].x - kp[LM.R_SH].x);
  const ratio = torso > 1 ? shW / torso : 0;          // ~0.6-0.8 di fronte, < 0.35 di lato
  const ys = need.filter(i => kp[i].v >= VIS_MIN).map(i => kp[i].y);
  const xs = need.filter(i => kp[i].v >= VIS_MIN).map(i => kp[i].x);
  const inFrame = xs.length >= 6 && Math.min(...xs) > w * 0.02 && Math.max(...xs) < w * 0.98 && Math.min(...ys) > h * 0.02 && Math.max(...ys) < h * 0.98;
  const height = ys.length ? (Math.max(...ys) - Math.min(...ys)) / h : 0; // quota dell'altezza immagine occupata
  return { vis, view: ratio < 0.4 ? 'lato' : ratio > 0.5 ? 'fronte' : 'obliqua', ratio, inFrame, height };
}

/* Angoli e indicatori di un fotogramma.
 * ginocchio: angolo interno anca-ginocchio-caviglia (180 = gamba tesa), in 3D se c'è "world"
 *            (meno dipendente dal punto di vista), altrimenti 2D.
 * anca:      angolo spalla-anca-ginocchio (180 = busto e coscia allineati).
 * busto:     inclinazione del busto rispetto alla verticale dell'immagine (telefono dritto).
 * sottoParallelo: anca all'altezza del ginocchio o più in basso (stima 2D).
 */
export function squatFrame(pose) {
  const { kp, world } = pose;
  const sv = sideVisibility(kp);
  const side = sv.L >= sv.R ? 'L' : 'R';
  const I = side === 'L' ? { sh: LM.L_SH, hip: LM.L_HIP, kn: LM.L_KN, an: LM.L_AN } : { sh: LM.R_SH, hip: LM.R_HIP, kn: LM.R_KN, an: LM.R_AN };
  const ok = i => kp[i].v >= VIS_MIN;
  const src = world || kp;
  const P = i => (ok(i) ? src[i] : null);
  const knee = angleAt(P(I.hip), P(I.kn), P(I.an));
  const hip = angleAt(P(I.sh), P(I.hip), P(I.kn));
  // ginocchio dell'altro lato, solo se ben visibile (per la simmetria)
  const O = side === 'L' ? [LM.R_HIP, LM.R_KN, LM.R_AN] : [LM.L_HIP, LM.L_KN, LM.L_AN];
  const otherVis = Math.min(...O.map(i => kp[i].v));
  const kneeOther = otherVis >= 0.8 ? angleAt(src[O[0]], src[O[1]], src[O[2]]) : null;
  let trunk = null;
  if (ok(I.sh) && ok(I.hip)) trunk = vecAngle(sub(kp[I.sh], kp[I.hip]), { x: 0, y: -1, z: 0 });
  const below = ok(I.hip) && ok(I.kn) ? kp[I.hip].y >= kp[I.kn].y : null;
  return { t: pose.t, side, knee, hip, trunk, below, kneeOther, vis: (sv.L >= sv.R ? sv.L : sv.R) };
}

/* ---------- conteggio delle ripetizioni ---------- */
/* Macchina a stati sull'angolo del ginocchio, con soglie relative alla posizione in piedi
 * (calibrata da sola: massimo degli ultimi secondi). Una ripetizione conta se il ginocchio
 * si piega di almeno minFlex gradi e poi torna su. */
export class SquatCounter {
  constructor(opts = {}) {
    this.minFlex = opts.minFlex ?? 40;     // gradi di piegamento minimi per contare
    this.startDrop = opts.startDrop ?? 15; // gradi sotto "in piedi" per dire che sta scendendo
    this.topBand = opts.topBand ?? 10;     // entro questi gradi da "in piedi" = è su
    this.standWin = opts.standWin ?? 15;   // secondi di memoria per la posizione in piedi
    this.lostAfter = opts.lostAfter ?? 1.0;
    this.onRep = opts.onRep || null;
    this.reset();
  }
  reset() {
    this.hist = []; this.state = 'top'; this.reps = []; this.partials = 0;
    this.lastTopT = null; this.cur = null; this.lastSeen = null; this.stand = null;
  }
  standAngle(t) {
    while (this.hist.length && this.hist[0].t < t - this.standWin) this.hist.shift();
    let m = -1; for (const h of this.hist) if (h.k > m) m = h.k;
    return m < 0 ? null : Math.max(m, 140);
  }
  push(f) {
    const t = f.t;
    if (f.knee == null) {
      if (this.lastSeen != null && t - this.lastSeen > this.lostAfter && this.state !== 'top') { this.state = 'top'; this.cur = null; }
      return { state: this.state, stand: this.stand };
    }
    this.lastSeen = t;
    this.hist.push({ t, k: f.knee });
    const stand = this.stand = this.standAngle(t);
    const k = f.knee;
    if (k >= stand - this.topBand) this.lastTopT = t;
    let rep = null;
    if (this.state === 'top') {
      if (k < stand - this.startDrop) {
        this.state = 'down';
        this.cur = { tStart: this.lastTopT ?? t, min: k, tMin: t, below: !!f.below, trunkMax: f.trunk ?? null, hipMin: f.hip, sym: [], stand };
      }
    } else {
      const c = this.cur;
      if (f.trunk != null) c.trunkMax = Math.max(c.trunkMax ?? 0, f.trunk);
      if (f.below) c.below = true;
      if (k < c.min) { c.min = k; c.tMin = t; c.hipMin = f.hip; this.state = 'down'; }
      if (f.kneeOther != null) c.sym.push(Math.abs(k - f.kneeOther));
      if (this.state === 'down' && k > c.min + 10) this.state = 'up';
      if (k >= stand - this.topBand) {
        if (c.stand - c.min >= this.minFlex) {
          rep = {
            n: this.reps.length + 1,
            kneeMin: round(c.min, 0), flex: round(c.stand - c.min, 0), hipMin: c.hipMin == null ? null : round(c.hipMin, 0),
            below: c.below, trunkMax: c.trunkMax == null ? null : round(c.trunkMax, 0),
            ecc: round(c.tMin - c.tStart, 2), conc: round(t - c.tMin, 2), t: round(t, 2),
            asym: c.sym.length >= 5 ? round(median(c.sym), 0) : null,
          };
          this.reps.push(rep);
          if (this.onRep) this.onRep(rep);
        } else this.partials++;
        this.state = 'top'; this.cur = null;
      }
    }
    return { state: this.state, stand, rep };
  }
}

/* ---------- riepilogo della serie ---------- */
export function summarize(reps) {
  if (!reps.length) return { reps: 0 };
  const avg = a => a.reduce((s, x) => s + x, 0) / a.length;
  const conc = reps.map(r => r.conc), ecc = reps.map(r => r.ecc), knee = reps.map(r => r.kneeMin);
  const fastest = Math.min(...conc.slice(0, Math.max(2, Math.ceil(conc.length / 2))));
  const last = conc[conc.length - 1];
  const trunk = reps.map(r => r.trunkMax).filter(x => x != null);
  return {
    reps: reps.length,
    kneeMinAvg: round(avg(knee), 0),
    kneeMinSpread: round(Math.max(...knee) - Math.min(...knee), 0),
    belowCount: reps.filter(r => r.below).length,
    eccAvg: round(avg(ecc), 2),
    concAvg: round(avg(conc), 2),
    // rallentamento della salita: ultima ripetizione rispetto alla più veloce della prima metà
    slowdownPct: reps.length >= 3 && fastest > 0 ? round((last / fastest - 1) * 100, 0) : null,
    trunkMaxAvg: trunk.length ? round(avg(trunk), 0) : null,
  };
}

function round(x, d) { const p = 10 ** d; return Math.round(x * p) / p; }
function median(a) { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
