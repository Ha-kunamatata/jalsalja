// 따라 말하기: 내 목소리를 이 기기에서만 녹음해 본보기와 억양, 리듬, 빠르기를 견준다 (어디에도 보내지 않는다)

export interface Track {
  /** 길이 (초, 앞뒤 조용한 곳 빼고) */
  dur: number;
  /** 10ms마다 소리 크기 (0~1) */
  env: number[];
  /** 10ms마다 소리 높이 (반음, 그 사람 가운데 높이가 0). 목이 안 울리는 곳은 null */
  pitch: (number | null)[];
}
export interface Match { tone: number; beat: number; speed: number; total: number; ratio: number }

const SR = 8000, HOP = 80, WIN = 320;

/** 8kHz로 줄인다 (구간 평균) */
function down(x: Float32Array, sr: number): Float32Array {
  const k = sr / SR, n = Math.floor(x.length / k), out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * k), b = Math.max(a + 1, Math.floor((i + 1) * k));
    let v = 0;
    for (let j = a; j < b; j++) v += x[j];
    out[i] = v / (b - a);
  }
  return out;
}

const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };

/** 한 조각의 소리 높이 (Hz). 목이 안 울리면 0 */
function pitchAt(x: Float32Array, at: number): number {
  const lo = 20, hi = 114;
  let e0 = 0;
  for (let i = 0; i < WIN - hi; i++) e0 += x[at + i] ** 2;
  if (e0 < 1e-7) return 0;
  const c: number[] = [];
  let best = 0;
  for (let lag = lo; lag <= hi; lag++) {
    let s = 0, e = 0;
    for (let i = 0; i < WIN - hi; i++) { const b = x[at + i + lag]; s += x[at + i] * b; e += b * b; }
    const v = s / Math.sqrt(e0 * e + 1e-12);
    c.push(v);
    if (v > best) best = v;
  }
  if (best < 0.55) return 0;
  // 한 옥타브 낮게 잡지 않게, 거의 같은 높이면 짧은 쪽 봉우리를 쓴다
  for (let j = 1; j < c.length - 1; j++) if (c[j] > best * 0.9 && c[j] >= c[j - 1] && c[j] >= c[j + 1]) {
    const den = c[j - 1] - 2 * c[j] + c[j + 1];
    return SR / (lo + j + (den ? (0.5 * (c[j - 1] - c[j + 1])) / den : 0));
  }
  return 0;
}

export function analyze(pcm: Float32Array, sr: number): Track | null {
  const x = down(pcm, sr);
  const n = Math.floor((x.length - WIN) / HOP);
  if (n < 20) return null;
  const db: number[] = [];
  for (let f = 0; f < n; f++) { let e = 0; for (let i = 0; i < WIN; i++) e += x[f * HOP + i] ** 2; db.push(10 * Math.log10(e / WIN + 1e-10)); }
  const top = [...db].sort((a, b) => b - a)[Math.floor(n * 0.03)];
  const floor = [...db].sort((a, b) => a - b)[Math.floor(n * 0.1)];
  if (top < -55 || top - floor < 8) return null;
  const gate = Math.max(top - 32, Math.min(top - 14, floor + 6));
  let a = 0, b = n - 1;
  const loud = (f: number) => db[f] > gate && db[f + 1] > gate && db[f + 2] > gate;
  while (a < n - 3 && !loud(a)) a++;
  while (b > a && !(db[b] > gate && db[b - 1] > gate)) b--;
  if (b - a < 20) return null;
  const hz: number[] = [];
  for (let f = a; f <= b; f++) hz.push(db[f] > gate ? pitchAt(x, f * HOP) : 0);
  const mid = median(hz.filter((h) => h > 0));
  // 가운데에서 한 옥타브 넘게 튄 값은 잘못 잡은 것
  let p = hz.map((h) => (h > 0 && mid > 0 && Math.abs(Math.log2(h / mid)) < 0.95 ? 12 * Math.log2(h / mid) : null));
  p = p.map((v, i) => { const near = p.slice(Math.max(0, i - 2), i + 3).filter((y): y is number => y != null); return v != null && near.length >= 3 ? median(near) : null; });
  const env = db.slice(a, b + 1).map((v) => Math.max(0, Math.min(1, (v - gate) / (top - gate))));
  return { dur: (b - a) / 100, env: env.map((_, i) => { const w = env.slice(Math.max(0, i - 3), i + 4); return w.reduce((q, y) => q + y, 0) / w.length; }), pitch: p };
}

function corr(a: number[], b: number[]): number {
  const n = a.length;
  if (n < 10) return 0;
  const ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n;
  let ab = 0, aa = 0, bb = 0;
  for (let i = 0; i < n; i++) { const p = a[i] - ma, q = b[i] - mb; ab += p * q; aa += p * p; bb += q * q; }
  return ab / Math.sqrt(aa * bb + 1e-9);
}

/** 두 소리를 시간에 맞춰 짝짓는다 (소리 크기와 울림으로, 어긋남은 길이의 12%까지) */
function align(a: Track, b: Track): [number, number][] {
  const n = a.env.length, m = b.env.length, w = Math.ceil(n * 0.12) + 3;
  const cost = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity));
  cost[0][0] = 0;
  const d = (i: number, j: number) => Math.abs(a.env[i] - b.env[j]) + ((a.pitch[i] == null) !== (b.pitch[j] == null) ? 0.25 : 0);
  for (let i = 1; i <= n; i++) {
    const c = (i * m) / n, r = (w * m) / n;
    for (let j = Math.max(1, Math.floor(c - r)); j <= Math.min(m, Math.ceil(c + r)); j++) {
      cost[i][j] = d(i - 1, j - 1) + Math.min(cost[i - 1][j - 1], cost[i - 1][j] + 0.12, cost[i][j - 1] + 0.12);
    }
  }
  const path: [number, number][] = [];
  let i = n, j = m;
  while (i > 0 && j > 0) {
    path.push([i - 1, j - 1]);
    const p = cost[i - 1][j - 1], q = cost[i - 1][j], r = cost[i][j - 1];
    if (p <= q && p <= r) { i--; j--; } else if (q <= r) i--; else j--;
  }
  return path.reverse();
}

const scale = (v: number, lo: number, hi: number) => Math.round(100 * Math.max(0, Math.min(1, (v - lo) / (hi - lo))));

export function match(model: Track, mine: Track): Match {
  const path = align(model, mine);
  const both = path.filter(([i, j]) => model.pitch[i] != null && mine.pitch[j] != null);
  const tone = scale(corr(both.map(([i]) => model.pitch[i]!), both.map(([, j]) => mine.pitch[j]!)), 0, 0.8);
  const beat = scale(corr(path.map(([i]) => model.env[i]), path.map(([, j]) => mine.env[j])), 0.55, 0.94);
  const ratio = mine.dur / model.dur;
  // 배우는 사람은 조금 느려도 괜찮다: 1.25배까지는 깎지 않는다
  const off = ratio > 1.25 ? Math.log2(ratio / 1.25) : ratio < 0.85 ? Math.log2(0.85 / ratio) : 0;
  const speed = Math.round(100 * Math.max(0, 1 - off));
  return { tone, beat, speed, ratio, total: Math.round(tone * 0.4 + beat * 0.4 + speed * 0.2) };
}

/** 한 줄 조언: 가장 낮은 것 하나만 */
export function advice(m: Match): string {
  const low = Math.min(m.tone, m.beat, m.speed);
  if (low >= 75) return '본보기와 아주 비슷해요. 이 느낌을 기억해요.';
  if (low === m.speed) return m.ratio > 1 ? '조금 느려요. 낱말 사이를 끊지 말고 이어서 말해 봐요.' : '조금 빨라요. 힘주는 낱말을 충분히 길게 말해 봐요.';
  if (low === m.tone) return '높낮이가 달라요. 선이 올라가는 곳에서 목소리를 더 올려 봐요.';
  return '세고 약한 곳이 달라요. 중요한 낱말만 크게, 나머지는 작고 짧게 말해 봐요.';
}

// ---------- 녹음 ----------
export const canRecord = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined' && typeof AudioContext !== 'undefined';

let ac: AudioContext | null = null;
const context = () => (ac ||= new AudioContext());
async function decode(buf: ArrayBuffer): Promise<Track | null> {
  const a = await context().decodeAudioData(buf);
  return analyze(a.getChannelData(0), a.sampleRate);
}
export const trackOf = async (url: string): Promise<Track | null> => { const r = await fetch(url); return r.ok ? decode(await r.arrayBuffer()) : null; };

let live: { stop: () => void; drop: () => void } | null = null;
export const stopRec = () => live?.stop();
export const dropRec = () => live?.drop();

/** 말이 끝나고 조용해지면 스스로 멈춘다. max초가 지나도 멈춘다 */
export async function record(max: number, onLevel: (v: number) => void): Promise<{ url: string; track: Track | null }> {
  live?.drop();
  let dropped = false;
  let stream: MediaStream | null = null, timer = 0;
  live = { stop: () => {}, drop: () => { dropped = true; } };
  const me = live;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
    if (dropped) throw new Error('dropped');
    const c = context();
    if (c.state === 'suspended') await c.resume();
    const an = c.createAnalyser();
    an.fftSize = 1024;
    const src = c.createMediaStreamSource(stream);
    src.connect(an);
    const rec = new MediaRecorder(stream);
    const parts: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    const ended = new Promise<void>((res) => { rec.onstop = () => res(); });
    const stop = () => { if (rec.state !== 'inactive') rec.stop(); };
    me.stop = stop;
    me.drop = () => { dropped = true; stop(); };
    rec.start();
    const t0 = performance.now(), buf = new Float32Array(an.fftSize);
    let peak = 0.02, last = 0;
    timer = window.setInterval(() => {
      an.getFloatTimeDomainData(buf);
      let e = 0;
      for (const v of buf) e += v * v;
      const r = Math.sqrt(e / buf.length), now = performance.now() - t0;
      peak = Math.max(peak * 0.995, r);
      if (r > peak * 0.25 && r > 0.012) last = now;
      onLevel(Math.min(1, r / 0.15));
      if ((last > 300 && now - last > 1100) || now > max * 1000) stop();
    }, 60);
    await ended;
    src.disconnect();
    if (dropped) throw new Error('dropped');
    const blob = new Blob(parts, { type: rec.mimeType });
    return { url: URL.createObjectURL(blob), track: await decode(await blob.arrayBuffer()).catch(() => null) };
  } finally {
    clearInterval(timer);
    stream?.getTracks().forEach((t) => t.stop());
    if (live === me) live = null;
  }
}
