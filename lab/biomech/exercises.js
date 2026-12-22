/* Esercizi: ognuno dice quale angolo seguire, come contare e quali indicatori calcolare.
 * Nessun DOM: lo stesso file servirà all'app nativa. Per aggiungere un esercizio basta
 * aggiungere una voce a EXERCISES. */
import { LM, VIS_MIN, angleAt, trunkLean, RepCounter, summarize, round } from './core.js';

const okv = (kp, ...ids) => ids.every(i => kp[i].v >= VIS_MIN);
const J = side => side === 'L'
  ? { sh: LM.L_SH, el: LM.L_EL, wr: LM.L_WR, hip: LM.L_HIP, kn: LM.L_KN, an: LM.L_AN }
  : { sh: LM.R_SH, el: LM.R_EL, wr: LM.R_WR, hip: LM.R_HIP, kn: LM.R_KN, an: LM.R_AN };
/* angolo in b: in 3D se c'è la posa "world" (dipende meno dal punto di vista), altrimenti 2D */
const ang = (pose, a, b, c) => (okv(pose.kp, a, b, c) ? angleAt(...[a, b, c].map(i => (pose.world || pose.kp)[i])) : null);
/* inclinazione del busto in 3D (per lo slancio: conta la variazione, non il valore) */
const lean3 = pose => (okv(pose.kp, LM.L_SH, LM.R_SH, LM.L_HIP, LM.R_HIP) ? trunkLean(pose.world || pose.kp) : null);
const span = (frames, k) => { const v = frames.map(f => f[k]).filter(x => x != null); return v.length ? round(Math.max(...v) - Math.min(...v), 0) : null; };
const maxOf = (frames, k) => { const v = frames.map(f => f[k]).filter(x => x != null); return v.length ? round(Math.max(...v), 0) : null; };

const FULL = [LM.L_SH, LM.R_SH, LM.L_HIP, LM.R_HIP, LM.L_KN, LM.R_KN, LM.L_AN, LM.R_AN];
const UPPER = [LM.L_SH, LM.R_SH, LM.L_EL, LM.R_EL, LM.L_WR, LM.R_WR, LM.L_HIP, LM.R_HIP];
const fmt = x => (x == null ? '–' : String(x).replace('.', ','));

export const EXERCISES = {
  squat: {
    id: 'squat', name: 'Squat', arms: false, view: 'lato', parts: FULL,
    setup: [
      ['Telefono a terra o su una panca, in verticale', 'All\'altezza delle ginocchia, a 2–3 metri.'],
      ['Mettiti di lato', 'Il telefono deve vedere il fianco: testa e piedi dentro l\'inquadratura.'],
      ['Stai fermo in piedi un secondo, poi parti', 'Le ripetizioni si contano da sole. Alla fine tocca "Fine serie".'],
    ],
    counter: { rest: 'max', restLimit: 140, minRange: 40, startDrop: 15, topBand: 10 },
    phases: ['Discesa', 'Salita'], conc: 2, gauge: [175, 50], gaugeLabel: 'Ginocchio',
    peakLabel: 'Ginocchio',
    frame(pose) {
      const kp = pose.kp, vis = s => (kp[J(s).hip].v + kp[J(s).kn].v + kp[J(s).an].v) / 3;
      const side = vis('L') >= vis('R') ? 'L' : 'R', j = J(side);
      return {
        t: pose.t, side, vis: vis(side),
        value: ang(pose, j.hip, j.kn, j.an),
        trunk: okv(kp, j.sh, j.hip) ? trunkLean(kp, side) : null,     // 2D: telefono dritto = verticale vera
        below: okv(kp, j.hip, j.kn) ? kp[j.hip].y >= kp[j.kn].y : null,
        chain: [j.sh, j.hip, j.kn, j.an], joint: [j.hip, j.kn, j.an],
      };
    },
    metrics: frames => ({ trunkMax: maxOf(frames, 'trunk'), below: frames.some(f => f.below) }),
    keys: ['trunkMax'],
    columns: [{ k: 'trunkMax', l: 'Busto', u: '°' }],
    tiles: s => [
      ['Ginocchio, media', s.peakAvg, '°', s.reps > 1 ? `tra la più profonda e la meno: ${s.peakSpread}°` : ''],
      ['Busto, media', s.trunkMaxAvg ?? '–', s.trunkMaxAvg == null ? '' : '°', 'inclinazione in avanti'],
    ],
    legend: [
      ['Ginocchio', 'angolo più chiuso raggiunto. Più è basso, più sei sceso (il parallelo è intorno a 55–65°).'],
      ['Discesa / Salita', 'secondi di ogni fase. Se la salita si allunga ripetizione dopo ripetizione, ti stai avvicinando al cedimento.'],
      ['Busto', 'inclinazione massima in avanti, in gradi dalla verticale.'],
    ],
  },

  curl: {
    id: 'curl', name: 'Curl bicipiti', arms: true, view: 'any', parts: UPPER,
    setup: [
      ['Telefono in verticale all\'altezza del petto', 'Su una panca o una mensola, a 2 metri. Busto e braccia dentro l\'inquadratura.'],
      ['Di fronte per due braccia, di lato per uno', 'Di fronte vede entrambe le braccia, anche alternate. Di lato vede il braccio verso il telefono.'],
      ['Braccia distese un secondo, poi parti', 'Conta le ripetizioni di ogni braccio. Alla fine tocca "Fine serie".'],
    ],
    counter: { rest: 'max', restLimit: 130, minRange: 60, startDrop: 15, topBand: 15 },
    phases: ['Salita', 'Discesa'], conc: 1, gauge: [165, 40], gaugeLabel: 'Gomito',
    peakLabel: 'Gomito',
    frame(pose, side) {
      const kp = pose.kp, j = J(side);
      return {
        t: pose.t, side, vis: (kp[j.sh].v + kp[j.el].v + kp[j.wr].v) / 3,
        value: ang(pose, j.sh, j.el, j.wr),
        drift: ang(pose, j.hip, j.sh, j.el),          // gomito che va avanti: braccio che si stacca dal busto
        lean: lean3(pose),
        chain: [j.sh, j.el, j.wr], joint: [j.sh, j.el, j.wr],
      };
    },
    metrics: frames => ({ swing: span(frames, 'lean'), drift: maxOf(frames, 'drift') }),
    keys: ['swing', 'drift'],
    columns: [{ k: 'swing', l: 'Slancio', u: '°' }],
    tiles: s => [
      ['Gomito, media', s.peakAvg, '°', 'angolo più chiuso in alto'],
      ['Slancio, media', s.swingAvg ?? '–', s.swingAvg == null ? '' : '°', s.swingAvg == null ? '' : s.swingAvg >= 15 ? 'il busto aiuta: alleggerisci' : 'busto fermo'],
      ['Gomiti avanti, media', s.driftAvg ?? '–', s.driftAvg == null ? '' : '°', s.driftAvg == null ? '' : s.driftAvg >= 35 ? 'i gomiti si staccano dal busto' : 'gomiti vicini al busto'],
    ],
    legend: [
      ['Gomito', 'angolo più chiuso in cima al movimento: più è basso, più completo è il curl.'],
      ['Salita / Discesa', 'secondi di ogni fase. Se la salita si allunga, ti stai avvicinando al cedimento.'],
      ['Slancio', 'quanto si muove il busto durante la ripetizione. Oltre 15° stai usando la schiena.'],
      ['Gomiti avanti', 'quanto il braccio si stacca dal busto in avanti.'],
    ],
  },

  alzate: {
    id: 'alzate', name: 'Alzate laterali', arms: true, view: 'fronte', parts: UPPER,
    setup: [
      ['Telefono in verticale all\'altezza del petto', 'Su una panca o una mensola, a 2–3 metri. Busto e braccia aperte dentro l\'inquadratura.'],
      ['Mettiti di fronte al telefono', 'Così vede le due braccia e le confronta.'],
      ['Braccia lungo i fianchi un secondo, poi parti', 'Le ripetizioni si contano da sole. Alla fine tocca "Fine serie".'],
    ],
    counter: { rest: 'min', restLimit: 45, minRange: 35, startDrop: 12, topBand: 12 },
    phases: ['Salita', 'Discesa'], conc: 1, gauge: [15, 90], gaugeLabel: 'Braccio',
    peakLabel: 'Altezza',
    frame(pose, side) {
      const kp = pose.kp, j = J(side);
      return {
        t: pose.t, side, vis: (kp[j.sh].v + kp[j.el].v + kp[j.hip].v) / 3,
        value: ang(pose, j.hip, j.sh, j.el),            // 0 = braccio lungo il fianco, 90 = parallelo al pavimento
        elbow: ang(pose, j.sh, j.el, j.wr),
        lean: lean3(pose),
        chain: [j.hip, j.sh, j.el, j.wr], joint: [j.hip, j.sh, j.el],
      };
    },
    metrics: (frames, i) => ({ swing: span(frames, 'lean'), elbow: frames[i].elbow == null ? null : round(frames[i].elbow, 0) }),
    keys: ['swing', 'asym'],
    columns: [{ k: 'asym', l: 'Diff. S-D', u: '°' }, { k: 'swing', l: 'Slancio', u: '°' }],
    tiles: s => [
      ['Altezza, media', s.peakAvg, '°', s.peakAvg > 100 ? 'sopra le spalle: fermati a 90°' : s.peakAvg < 70 ? 'un po\' bassa: 90° = braccia parallele al pavimento' : '90° = braccia parallele al pavimento'],
      ['Differenza sinistro-destro', s.asymAvg ?? '–', s.asymAvg == null ? '' : '°', s.asymAvg == null ? 'serve vedere le due braccia' : s.asymAvg >= 10 ? 'un braccio sale meno dell\'altro' : 'braccia pari'],
      ['Slancio, media', s.swingAvg ?? '–', s.swingAvg == null ? '' : '°', s.swingAvg == null ? '' : s.swingAvg >= 12 ? 'il busto aiuta: alleggerisci' : 'busto fermo'],
    ],
    legend: [
      ['Altezza', 'angolo massimo del braccio dal fianco. 90° = parallelo al pavimento.'],
      ['Salita / Discesa', 'secondi di ogni fase. Se la salita si allunga, ti stai avvicinando al cedimento.'],
      ['Diff. S-D', 'differenza di altezza tra braccio sinistro e destro nella stessa ripetizione.'],
      ['Slancio', 'quanto si muove il busto durante la ripetizione.'],
    ],
  },
};
export const fmtNum = fmt;

/* Una serie di un esercizio: un contatore per braccio (o uno solo), ripetizioni unite quando
 * le due braccia lavorano insieme. onRep(rep, nuova) arriva a ogni ripetizione: nuova = false
 * quando il secondo braccio completa la stessa ripetizione del primo. */
export class Session {
  constructor(ex, { onRep } = {}) {
    this.ex = ex; this.onRep = onRep || null; this.reps = [];
    this.sides = ex.arms ? ['L', 'R'] : [null];
    this.counters = this.sides.map(side => new RepCounter({
      ...ex.counter, tag: side, metrics: (f, i) => ex.metrics(f, i), onRep: r => this._rep(r),
    }));
  }
  get partials() { return this.counters.reduce((s, c) => s + c.partials, 0); }
  push(pose) {
    const frames = this.sides.map(side => this.ex.frame(pose, side));
    const res = frames.map((f, i) => this.counters[i].push(f));
    return frames.map((f, i) => ({ ...f, state: res[i].state, rest: res[i].rest }));
  }
  lost(t) { for (const c of this.counters) c.push({ t, value: null }); }
  _rep(r) {
    const last = this.reps[this.reps.length - 1];
    if (r.arm && last && last.arm && last.arm !== 'LR' && last.arm !== r.arm && Math.abs(last.t - r.t) < 0.8) {
      // stessa ripetizione con l'altro braccio: unisco
      const a = last.by[last.arm], b = r;
      const L = a.arm === 'L' ? a : b, R = a.arm === 'L' ? b : a;
      const avg = k => (typeof a[k] === 'number' && typeof b[k] === 'number' ? round((a[k] + b[k]) / 2, k === 't1' || k === 't2' || k === 't' ? 2 : 0) : a[k] ?? b[k]);
      for (const k of Object.keys({ ...a, ...b })) if (!['n', 'arm', 'by'].includes(k)) last[k] = avg(k);
      last.arm = 'LR'; last.by = { L, R }; last.asym = Math.abs(L.peak - R.peak);
      if (this.onRep) this.onRep(last, false);
      return;
    }
    const rep = { ...r, n: this.reps.length + 1, by: r.arm ? { [r.arm]: r } : undefined, asym: null };
    this.reps.push(rep);
    if (this.onRep) this.onRep(rep, true);
  }
  summary() { return summarize(this.reps, { conc: this.ex.conc, keys: this.ex.keys }); }
  /* dati da salvare: niente fotogrammi, solo numeri */
  export() {
    return { esercizio: this.ex.id, ripetizioni: this.reps.map(({ by, ...r }) => r), riepilogo: this.summary(), parziali: this.partials };
  }
}
