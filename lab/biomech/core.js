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
export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: (a.z || 0) - (b.z || 0) });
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
export const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: ((a.z || 0) + (b.z || 0)) / 2 });

/* ---------- inquadratura ---------- */
/* Di lato, di fronte o obliqua (dal rapporto larghezza spalle / lunghezza busto) e se i punti
 * richiesti (parts) sono tutti dentro l'immagine. */
export function viewInfo(kp, w, h, parts) {
  const need = parts || [LM.L_SH, LM.R_SH, LM.L_HIP, LM.R_HIP, LM.L_KN, LM.R_KN, LM.L_AN, LM.R_AN];
  const vis = need.reduce((s, i) => s + kp[i].v, 0) / need.length;
  const sh = mid(kp[LM.L_SH], kp[LM.R_SH]), hp = mid(kp[LM.L_HIP], kp[LM.R_HIP]);
  const torso = Math.hypot(sh.x - hp.x, sh.y - hp.y);
  const shW = Math.abs(kp[LM.L_SH].x - kp[LM.R_SH].x);
  const ratio = torso > 1 ? shW / torso : 0;          // ~0.6-0.8 di fronte, < 0.35 di lato
  const seen = need.filter(i => kp[i].v >= VIS_MIN);
  const ys = seen.map(i => kp[i].y), xs = seen.map(i => kp[i].x);
  const inFrame = seen.length >= Math.ceil(need.length * 0.7) && Math.min(...xs) > w * 0.02 && Math.max(...xs) < w * 0.98 && Math.min(...ys) > h * 0.02 && Math.max(...ys) < h * 0.98;
  return { vis, view: ratio < 0.4 ? 'lato' : ratio > 0.5 ? 'fronte' : 'obliqua', ratio, inFrame };
}

/* Inclinazione del busto dalla verticale (gradi). 2D in pixel, oppure 3D con i punti "world". */
export function trunkLean(pts, side) {
  const S = side === 'L' ? LM.L_SH : side === 'R' ? LM.R_SH : null, Hh = side === 'L' ? LM.L_HIP : side === 'R' ? LM.R_HIP : null;
  const sh = S != null ? pts[S] : mid(pts[LM.L_SH], pts[LM.R_SH]);
  const hp = Hh != null ? pts[Hh] : mid(pts[LM.L_HIP], pts[LM.R_HIP]);
  return vecAngle(sub(sh, hp), { x: 0, y: -1, z: 0 });
}

/* ---------- conteggio delle ripetizioni (qualsiasi esercizio) ----------
 * Macchina a stati su un angolo. "rest" dice dov'è la posizione di partenza:
 *   'max' = l'angolo è grande a riposo e si chiude (squat: ginocchio; curl: gomito)
 *   'min' = l'angolo è piccolo a riposo e si apre (alzate laterali: braccio dal fianco)
 * La posizione di partenza si calibra da sola (estremo degli ultimi secondi, limitato da
 * restLimit). Una ripetizione conta se l'angolo si sposta di almeno minRange gradi e torna.
 * I fotogrammi della ripetizione vengono passati a metrics() per gli indicatori
 * dell'esercizio. Fasi: t1 = da riposo al punto estremo, t2 = dal punto estremo a riposo. */
export class RepCounter {
  constructor(opts = {}) {
    this.sign = opts.rest === 'min' ? -1 : 1;
    this.restLimit = opts.restLimit ?? (this.sign > 0 ? 140 : 45);
    this.minRange = opts.minRange ?? 40;
    this.startDrop = opts.startDrop ?? 15;
    this.topBand = opts.topBand ?? 10;
    this.restWin = opts.restWin ?? 15;
    this.lostAfter = opts.lostAfter ?? 1.0;
    this.restRecent = opts.restRecent ?? 3;
    this.metrics = opts.metrics || null;
    this.onRep = opts.onRep || null;
    this.tag = opts.tag ?? null;
    this.reset();
  }
  reset() {
    this.hist = []; this.state = 'rest'; this.reps = []; this.partials = 0;
    this.lastRestT = null; this.cur = null; this.lastSeen = null; this.restS = null;
  }
  get rest() { return this.restS == null ? null : this.sign * this.restS; }
  _rest(t) {
    while (this.hist.length && this.hist[0].t < t - this.restWin) this.hist.shift();
    let m = -Infinity; for (const h of this.hist) if (h.s > m) m = h.s;
    return m === -Infinity ? null : Math.max(m, this.sign * this.restLimit);
  }
  push(f) {
    const t = f.t;
    if (f.value == null) {
      if (this.lastSeen != null && t - this.lastSeen > this.lostAfter && this.state !== 'rest') { this.state = 'rest'; this.cur = null; }
      return { state: this.state, rest: this.rest };
    }
    this.lastSeen = t;
    const s = this.sign * f.value;
    this.hist.push({ t, s });
    const R = this.restS = this._rest(t);
    if (s >= R - this.topBand) this.lastRestT = t;
    let rep = null;
    if (this.state === 'rest') {
      // parte solo da una posizione di riposo vista davvero (non a metà movimento o con l'esercizio sbagliato)
      if (s < R - this.startDrop && this.lastRestT != null && t - this.lastRestT < this.restRecent) {
        this.state = 'go';
        this.cur = { tStart: this.lastRestT ?? t, min: s, tMin: t, iMin: 0, R, frames: [f] };
      }
    } else {
      const c = this.cur;
      c.frames.push(f);
      if (s < c.min) { c.min = s; c.tMin = t; c.iMin = c.frames.length - 1; this.state = 'go'; }
      if (this.state === 'go' && s > c.min + 10) this.state = 'back';
      if (s >= R - this.topBand) {
        if (c.R - c.min >= this.minRange) {
          rep = {
            n: this.reps.length + 1, arm: this.tag,
            peak: round(this.sign * c.min, 0), range: round(c.R - c.min, 0),
            t1: round(c.tMin - c.tStart, 2), t2: round(t - c.tMin, 2), t: round(t, 2),
            ...(this.metrics ? this.metrics(c.frames, c.iMin) : {}),
          };
          this.reps.push(rep);
          if (this.onRep) this.onRep(rep);
        } else this.partials++;
        this.state = 'rest'; this.cur = null;
      }
    }
    return { state: this.state, rest: this.rest, rep };
  }
}

/* ---------- riepilogo della serie ----------
 * conc: quale fase è la salita (concentrica): 1 o 2. keys: indicatori dell'esercizio da mediare. */
export function summarize(reps, { conc = 2, keys = [] } = {}) {
  if (!reps.length) return { reps: 0 };
  const avg = a => a.reduce((s, x) => s + x, 0) / a.length;
  const pk = reps.map(r => r.peak);
  const cc = reps.map(r => (conc === 1 ? r.t1 : r.t2));
  const fastest = Math.min(...cc.slice(0, Math.max(2, Math.ceil(cc.length / 2))));
  const last = cc[cc.length - 1];
  const out = {
    reps: reps.length,
    peakAvg: round(avg(pk), 0),
    peakSpread: round(Math.max(...pk) - Math.min(...pk), 0),
    t1Avg: round(avg(reps.map(r => r.t1)), 2),
    t2Avg: round(avg(reps.map(r => r.t2)), 2),
    // rallentamento della salita: ultima ripetizione rispetto alla più veloce della prima metà
    slowdownPct: reps.length >= 3 && fastest > 0 ? round((last / fastest - 1) * 100, 0) : null,
  };
  for (const k of keys) {
    const v = reps.map(r => r[k]).filter(x => x != null && typeof x === 'number');
    out[k + 'Avg'] = v.length ? round(avg(v), 0) : null;
  }
  return out;
}

export function round(x, d) { const p = 10 ** d; return Math.round(x * p) / p; }
export function median(a) { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
