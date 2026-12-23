// 영어 듣기(기기 음성 읽기)와 말하기(음성 인식), 효과음. 지원하지 않는 기기에서는 조용히 빠진다

let voice: SpeechSynthesisVoice | null = null;
let voicesReady = false;

function pickVoice() {
  const ss = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
  if (!ss) return;
  const vs = ss.getVoices().filter((v) => /^en[-_]/i.test(v.lang));
  if (!vs.length) return;
  voicesReady = true;
  const score = (v: SpeechSynthesisVoice) =>
    (/en[-_]US/i.test(v.lang) ? 4 : /en[-_]GB/i.test(v.lang) ? 3 : 1) + (/google|samantha|natural|neural/i.test(v.name) ? 2 : 0) + (v.localService ? 1 : 0);
  voice = vs.sort((a, b) => score(b) - score(a))[0];
}

if (typeof speechSynthesis !== 'undefined') {
  pickVoice();
  try { speechSynthesis.addEventListener('voiceschanged', pickVoice); } catch { /* 옛 브라우저 */ }
}

export const canSpeak = (): boolean => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';

/** 영어로 읽어 준다. slow면 천천히 */
export function say(text: string, slow = false) {
  if (!canSpeak()) return;
  try {
    speechSynthesis.cancel();
    if (!voicesReady) pickVoice();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice?.lang || 'en-US';
    if (voice) u.voice = voice;
    u.rate = slow ? 0.62 : 0.95;
    speechSynthesis.speak(u);
  } catch { /* 읽기 실패는 넘어간다 */ }
}

export function hush() {
  try { if (canSpeak()) speechSynthesis.cancel(); } catch { /* 무시 */ }
}

// ---------- 말하기 ----------
type Rec = {
  lang: string; interimResults: boolean; maxAlternatives: number; continuous: boolean;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecCtor = new () => Rec;

function recCtor(): RecCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}
export const canListen = (): boolean => typeof window !== 'undefined' && !!recCtor();

let current: Rec | null = null;

/**
 * 한 번 듣는다. 끝나면 들은 후보들(가장 그럴듯한 순)을 넘긴다.
 *  err: 'denied' 마이크 거절, 'none' 아무 말도 못 들음, 'fail' 그 밖
 */
export function listenOnce(done: (alts: string[] | null, err?: 'denied' | 'none' | 'fail') => void) {
  const C = recCtor();
  if (!C) { done(null, 'fail'); return; }
  stopListening();
  const r = new C();
  r.lang = 'en-US';
  r.interimResults = false;
  r.maxAlternatives = 5;
  r.continuous = false;
  let got: string[] | null = null;
  let err: 'denied' | 'none' | 'fail' | undefined;
  r.onresult = (e) => {
    const res = e.results[0];
    if (!res) return;
    got = Array.from({ length: res.length }, (_, i) => res[i].transcript).filter(Boolean);
  };
  r.onerror = (e) => { err = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'denied' : e.error === 'no-speech' ? 'none' : 'fail'; };
  r.onend = () => {
    clearTimeout(guard);
    if (current === r) current = null;
    if (got?.length) done(got);
    else done(null, err || 'none');
  };
  current = r;
  // 끝났다는 신호를 안 주는 기기에서 '듣는 중'에 갇히지 않게
  const guard = setTimeout(() => { if (current !== r) return; stopListening(); done(got?.length ? got : null, 'none'); }, 12000);
  try { r.start(); } catch { clearTimeout(guard); current = null; done(null, 'fail'); }
}

export function stopListening() {
  const r = current;
  current = null;
  if (r) { r.onend = null; try { r.abort(); } catch { /* 무시 */ } }
}

// ---------- 효과음 (짧은 음 몇 개를 만들어 낸다) ----------
let ctx: AudioContext | null = null;
function tone(freqs: number[], dur: number, type: OscillatorType = 'sine', gap = 0.09, vol = 0.12) {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx ||= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime + 0.01;
    freqs.forEach((f, i) => {
      const o = ctx!.createOscillator();
      const g = ctx!.createGain();
      o.type = type;
      o.frequency.value = f;
      const s = t0 + i * gap;
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(vol, s + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, s + dur);
      o.connect(g).connect(ctx!.destination);
      o.start(s);
      o.stop(s + dur + 0.02);
    });
  } catch { /* 소리 못 냄 */ }
}

export const sfx = {
  ok: () => tone([880, 1318.5], 0.18, 'sine', 0.08),
  no: () => tone([220, 185], 0.22, 'triangle', 0.1, 0.1),
  done: () => tone([659.3, 784, 988, 1318.5], 0.26, 'sine', 0.1),
  tap: () => tone([660], 0.05, 'sine', 0, 0.05),
};
