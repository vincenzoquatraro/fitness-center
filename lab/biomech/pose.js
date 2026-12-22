/* Rilevamento della posa nel browser con MediaPipe Pose Landmarker (Apache 2.0).
 * Converte il risultato nel formato neutro del nucleo (core.js): { t, kp:[{x,y,v}] px, world:[{x,y,z}] m }.
 * Nell'app nativa questo file verrà sostituito dal modello del telefono (ML Kit Pose, stessa
 * topologia a 33 punti); core.js resta uguale. Il video non lascia mai il dispositivo. */

const VER = '1.5.0';
const CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER}`;
const MODEL = m => `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_${m}/float16/1/pose_landmarker_${m}.task`;

/* Collegamenti dello scheletro (senza il viso: basta il naso). */
export const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [27, 29], [29, 31], [27, 31], [24, 26], [26, 28], [28, 30], [30, 32], [28, 32]];

export async function createPose({ model = 'full', maxPeople = 2, onStatus = () => {} } = {}) {
  onStatus('Carico il modello…');
  const mp = await import(`${CDN}/vision_bundle.mjs`);
  const fileset = await mp.FilesetResolver.forVisionTasks(`${CDN}/wasm`);
  const opts = delegate => ({
    baseOptions: { modelAssetPath: MODEL(model), delegate },
    runningMode: 'VIDEO', numPoses: maxPeople,
    minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
  let lm, delegate = 'GPU';
  try { lm = await mp.PoseLandmarker.createFromOptions(fileset, opts('GPU')); }
  catch (e) { delegate = 'CPU'; lm = await mp.PoseLandmarker.createFromOptions(fileset, opts('CPU')); }
  onStatus('');
  let lastTs = 0;
  return {
    delegate, model,
    /* source: video o canvas; t: secondi (tempo del fotogramma); w,h: dimensioni in pixel */
    detect(source, t, w, h) {
      const ts = Math.max(lastTs + 1, Math.round(performance.now()));  // MediaPipe vuole tempi crescenti
      lastTs = ts;
      const r = lm.detectForVideo(source, ts);
      if (!r || !r.landmarks || !r.landmarks.length) return null;
      // più persone nell'inquadratura (palestra): la più grande, cioè la più vicina
      let best = 0, area = -1;
      r.landmarks.forEach((l, i) => {
        const xs = l.map(p => p.x), ys = l.map(p => p.y);
        const a = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
        if (a > area) { area = a; best = i; }
      });
      const kp = r.landmarks[best].map(p => ({ x: p.x * w, y: p.y * h, v: p.visibility ?? 1 }));
      const wl = r.worldLandmarks && r.worldLandmarks[best];
      const world = wl ? wl.map(p => ({ x: p.x, y: p.y, z: p.z })) : null;
      return { t, kp, world, people: r.landmarks.length };
    },
    close() { try { lm.close(); } catch (e) {} },
  };
}
