// 영어 레슨 진행 (상태와 누름 처리). 화면은 view.ts, 문제와 채점은 engine.ts
import * as D from '../../health/date';
import { confirmDialog } from '../../utils';
import * as E from './engine';
import * as V from './view';
import * as SP from './speech';
import { UNITS, deckById, unitById, wordById } from './content';
import { TALKS, TIPS } from './content2';
import { talkVoice } from './audio';
import { gloss } from './gloss';

export interface Ctx {
  data: () => E.EngData;
  /** 저장하고 성장 화면을 다시 그린다 */
  save: (msg?: string) => void;
  render: () => void;
  vibrate: (p?: number | number[]) => void;
  toast: (msg: string) => void;
  /** 오늘 영어 공부한 시간(초)을 공부 기록에 맞춘다 */
  logStudy: (sec: number) => void;
}

// 자판이 올라오면 레슨 화면을 보이는 높이에 맞춘다 (확인 버튼이 자판에 가리지 않게)
if (typeof window !== 'undefined' && window.visualViewport) {
  const vv = window.visualViewport;
  vv.addEventListener('resize', () => document.documentElement.style.setProperty('--en-vh', `${Math.round(vv.height)}px`));
}

let s: V.Session | null = null;
/** 영어 홈에서 보는 쪽: 레슨 길, 주제별 단어장, 대화 */
let pane: V.Pane = 'path';
let advance: ReturnType<typeof setTimeout> | null = null;

export const active = () => !!s;
/** 지금 레슨 (화면 점검용) */
export const session = () => s;
export const homeHtml = (e: E.EngData) => V.viewHome(e, D.today(), SP.canSpeak(), SP.canListen(), pane);
/** 새 문제로 넘어온 첫 그림에만 들어오는 움직임을 준다 */
export const lessonHtml = () => (s ? V.viewLesson(s, s.played !== s.i) : '');

function freshItem(): Pick<V.Session, 'pick' | 'built' | 'typed' | 'pairL' | 'pairR' | 'pairDone' | 'pairBad' | 'pairMiss' | 'heard' | 'hearing' | 'micErr' | 'result'> {
  return { pick: null, built: [], typed: '', pairL: null, pairR: null, pairDone: [], pairBad: null, pairMiss: 0, heard: null, hearing: false, micErr: '', result: null };
}

function begin(kind: V.Session['kind'], unitId: string | null, n: number, queue: E.Ex[]) {
  s = {
    kind, unitId, n, queue, retry: queue.map(() => false), i: 0, gradedN: 0, okN: 0, combo: 0, start: Date.now(),
    wordOk: {}, sentOk: {}, oks: [], line: 0, playing: false, showKo: false, wrong: [], noListen: false, noSpeak: false, heardTo: 0, played: -1, done: null, ...freshItem(),
  };
  SP.preload(queue.flatMap((x) => {
    if ('w' in x) { const w = wordById(x.w)!; return x.k === 'learn' || x.k === 'fill' ? [{ text: w.en }, { text: w.ex }] : [{ text: w.en }]; }
    if (x.k === 'talk') return TALKS[x.u].lines.map((l) => ({ text: l.en, tag: talkVoice(x.u, l.who) }));
    if (x.k === 'tip') return TIPS[x.u].ex.map((l) => ({ text: l.en }));
    return 's' in x ? [{ text: x.s.en, tag: tagOf(x) }] : [];
  }));
}

/** 대화 문장은 그 역할의 목소리로 */
const tagOf = (x: E.Ex): string => {
  if (x.k !== 'build' && x.k !== 'speak' && x.k !== 'write') return '';
  const u = s?.unitId;
  const l = u ? TALKS[u]?.lines.find((y) => y.en === x.s.en) : undefined;
  return u && l && (s!.n === 3 || s!.kind === 'role') ? talkVoice(u, l.who) : '';
};

/** 대화를 한 줄씩 이어 들려준다 */
function playTalk(ctx: Ctx, from: number) {
  if (!s) return;
  const x = s.queue[s.i], me = s, at = s.i;
  if (x.k !== 'talk') return;
  const lines = TALKS[x.u].lines;
  s.playing = true;
  const step = (i: number) => {
    if (s !== me || s.i !== at || !s.playing) return;
    if (i >= lines.length) { s.playing = false; ctx.render(); return; }
    s.line = i;
    s.heardTo = Math.max(s.heardTo, i + 1);
    ctx.render();
    SP.say(lines[i].en, false, talkVoice(x.u, lines[i].who), () => { advance = setTimeout(() => step(i + 1), 350); });
  };
  step(from);
}

const caps = (e: E.EngData): E.Caps => ({ listen: e.listen && SP.canSpeak(), speak: e.speak && SP.canListen(), lv: e.level });

function startDeck(ctx: Ctx, id: string) {
  const e = ctx.data(), d = deckById(id)!;
  // 다 배운 묶음의 복습은 레슨 기록을 건드리지 않는다 (n = -1)
  begin('deck', id, E.deckNext(e, d) ?? -1, E.buildDeck(e, id, caps(e)));
  ctx.render();
}

export function startNext(ctx: Ctx) {
  const e = ctx.data();
  const c = E.nextLesson(e);
  if (c) begin('lesson', c.unitId, c.n, E.buildLesson(c.unitId, c.n, caps(e)));
  else begin('practice', null, 0, E.buildPractice(e, D.today(), caps(e)));
  if (!s!.queue.length) s = null;
  ctx.render();
}

/** 그린 뒤: 새 문제면 소리를 한 번 들려주고, 쓰기 칸에 초점을 준다 */
export function afterRender(ctx: Ctx) {
  if (s && !s.done && s.queue[s.i].k === 'talk') {
    // 다시 그려도 지금 듣는 줄이 보이게
    const b = document.querySelector<HTMLElement>('.en-body');
    const row = b?.querySelectorAll<HTMLElement>('.en-bub')[s.line];
    if (b && row) b.scrollTop = Math.max(0, row.offsetTop + row.offsetHeight + 16 - b.offsetTop - b.clientHeight);
  }
  if (!s || s.done || s.played === s.i) return;
  s.played = s.i;
  const x = s.queue[s.i];
  if (x.k === 'learn' || x.k === 'mcKo' || x.k === 'listen') SP.say(wordById(x.w)!.en);
  else if (x.k === 'write') { if (x.audio) SP.say(x.s.en, false, tagOf(x)); document.getElementById('en-input')?.focus({ preventScroll: true }); }
  else if (x.k === 'build' && x.audio) SP.say(x.s.en, false, tagOf(x));
  else if (x.k === 'talk') playTalk(ctx, 0);
  else if (x.k === 'speak' && x.cue) SP.say(x.cue.en, false, talkVoice(s.unitId!, 'A'));
  else if (x.k === 'reply') { const l = TALKS[x.u].lines[x.at]; SP.say(l.en, false, talkVoice(x.u, l.who)); }
  else if (x.k === 'type' || x.k === 'fill') document.getElementById('en-input')?.focus({ preventScroll: true });
  document.querySelector('.en-body')?.scrollTo({ top: 0 });
}

/** 다른 공간을 보는 동안에는 소리와 마이크만 끈다 (하던 레슨은 남는다) */
export function quiet() {
  if (!s) return;
  SP.hush();
  SP.stopListening();
  s.hearing = false;
  s.playing = false;
}

/** 탭을 옮기거나 로그아웃할 때 */
export function stop() {
  if (advance) clearTimeout(advance);
  advance = null;
  SP.hush();
  SP.stopListening();
  s = null;
}

function answerText(x: E.Ex): string {
  if (x.k === 'mcKo') return wordById(x.w)!.ko;
  if (x.k === 'mcEn' || x.k === 'listen' || x.k === 'type') return wordById(x.w)!.en;
  if (x.k === 'fill') return wordById(x.w)!.ex;
  if (x.k === 'build' || x.k === 'cloze' || x.k === 'speak' || x.k === 'write') return x.s.en;
  if (x.k === 'reply' || x.k === 'talkQ') return x.opts[x.ans];
  return '';
}

/** 왜 그게 답인지 한 줄 */
function noteText(x: E.Ex, me: V.Session): string {
  if (x.k === 'mcKo' || x.k === 'mcEn' || x.k === 'listen' || x.k === 'type') { const w = wordById(x.w)!; return `${w.ex} (${w.exKo})`; }
  if (x.k === 'fill') {
    const w = wordById(x.w)!, want = E.gapAnswer(w);
    return E.loose(me.typed) === E.loose(w.en) && E.loose(want) !== E.loose(w.en) ? `말은 맞았는데 문장에 맞게 꼴이 바뀌어요: ${w.en} → ${want}` : `${w.en}, ${w.ko}`;
  }
  if (x.k === 'write') return x.s.ko;
  if (x.k === 'build') {
    const i = E.firstDiff(me.built.map((j) => x.tiles[j]), x.s);
    const want = E.tokens(x.s.en);
    return i < 0 ? '' : i >= want.length ? '뒤에 필요 없는 낱말이 붙었어요.' : `${i + 1}번째 낱말부터 달라요: ${want[i]}`;
  }
  if (x.k === 'cloze') return x.s.ko;
  if (x.k === 'speak' && me.heard) {
    const miss = E.missedWords(me.heard, x.s.en);
    // 거의 다 다르게 들렸으면 들은 말을 보여 주는 편이 낫다
    return miss.length * 2 > E.tokens(x.s.en).length ? `이렇게 들렸어요: ${me.heard}` : `안 들린 말: ${miss.join(', ')}`;
  }
  if (x.k === 'reply') return TALKS[x.u].lines[x.at + 1].ko;
  return '';
}

function settle(ctx: Ctx, ok: boolean, typo = false) {
  if (!s) return;
  const x = s.queue[s.i];
  const first = !s.retry[s.i];
  s.result = { ok, typo, answer: answerText(x), note: ok ? '' : noteText(x, s) };
  s.oks[s.i] = ok;
  if (first) { s.gradedN++; if (ok && !s.pairMiss) s.okN++; }
  s.combo = ok ? s.combo + 1 : 0;
  const speaking = x.k === 'speak';
  // 말하기는 인식이 틀릴 수 있어 단어 복습 간격에 반영하지 않는다
  if (!speaking) for (const id of E.wordsOf(x)) {
    if (!ok) { s.wordOk[id] = false; if (!s.wrong.includes(id)) s.wrong.push(id); }
    else if (s.wordOk[id] === undefined) s.wordOk[id] = true;
  }
  if ((x.k === 'build' || x.k === 'cloze' || x.k === 'write') && s.kind !== 'place') { if (!ok) s.sentOk[x.s.en] = false; else s.sentOk[x.s.en] ??= true; }
  if (!ok && !speaking && s.kind !== 'place') { s.queue.push(x); s.retry.push(true); }
  if (ctx.data().sfx) (ok ? SP.sfx.ok : SP.sfx.no)();
  ctx.vibrate(ok ? 12 : [30, 40, 30]);
  if (ok && (x.k === 'mcEn' || x.k === 'build' || x.k === 'type' || x.k === 'fill' || x.k === 'write' || x.k === 'cloze' || x.k === 'reply')) SP.say(answerText(x), false, x.k === 'reply' ? talkVoice(x.u, 'B') : tagOf(x));
  ctx.render();
}

function check(ctx: Ctx) {
  if (!s || s.result) return;
  const x = s.queue[s.i];
  if (!V.ready(s, x)) return;
  if (x.k === 'mcKo' || x.k === 'mcEn' || x.k === 'listen' || x.k === 'cloze' || x.k === 'talkQ' || x.k === 'reply') settle(ctx, s.pick === x.ans);
  else if (x.k === 'build') settle(ctx, E.checkBuilt(s.built.map((i) => x.tiles[i]), x.s));
  else if (x.k === 'write') { const r = E.checkSentence(s.typed, x.s); settle(ctx, r !== 'no', r === 'typo'); }
  else if (x.k === 'fill') { const r = E.checkTyped(s.typed, [E.gapAnswer(wordById(x.w)!)]); settle(ctx, r !== 'no', r === 'typo'); }
  else if (x.k === 'type') {
    const w = wordById(x.w)!;
    const r = E.checkTyped(s.typed, [w.en, ...(w.alt || [])]);
    settle(ctx, r !== 'no', r === 'typo');
  }
}

function next(ctx: Ctx) {
  if (!s) return;
  SP.stopListening();
  const x = s.queue[s.i];
  if (x.k === 'learn' && s.wordOk[x.w] === undefined) s.wordOk[x.w] = true;
  s.i++;
  s.line = 0; s.playing = false; s.heardTo = 0; s.showKo = false;
  SP.hush();
  Object.assign(s, freshItem());
  if (s.i >= s.queue.length || (s.kind === 'place' && E.placeOver(s.oks))) { complete(ctx); return; }
  ctx.render();
}

function complete(ctx: Ctx) {
  if (!s) return;
  const e = ctx.data();
  if (s.kind === 'place') {
    const at = E.placeAt(s.oks);
    E.startFrom(e, at);
    s.done = { xp: 0, acc: Math.round((s.okN / s.gradedN) * 100), sec: 0, streak: 0, goalHit: false, todayXp: 0, wrong: [], week: [], hasNext: true, place: at };
    if (e.sfx) SP.sfx.done();
    ctx.save();
    return;
  }
  const today = D.today();
  const before = e.xp[today] || 0;
  // 자리를 비운 시간이 섞이지 않게 문제당 1분까지만
  const sec = Math.min(Math.round((Date.now() - s.start) / 1000), s.queue.length * 60);
  const acc = s.gradedN ? Math.round((s.okN / s.gradedN) * 100) : 100;
  const xp = E.finishLesson(e, { id: s.unitId && s.n >= 0 ? E.lessonId(s.unitId, s.n) : null, accuracy: acc, sec, wordOk: s.wordOk, sentOk: s.sentOk, today });
  ctx.logStudy(e.sec[today]);
  const now = before + xp;
  s.done = { xp, acc, sec, streak: E.streak(e, today), goalHit: before < e.goal && now >= e.goal, todayXp: now, wrong: s.wrong, week: E.week(e, today).map((w) => ({ d: w.d, on: w.xp > 0 })), hasNext: s.kind === 'role' || s.kind === 'practice' ? false : s.kind === 'deck' ? E.deckNext(e, deckById(s.unitId!)!) != null : !!E.nextLesson(e) };
  if (e.sfx) SP.sfx.done();
  ctx.vibrate([20, 40, 20, 40, 60]);
  ctx.save();
}

function dropKind(ctx: Ctx, listen: boolean) {
  if (!s) return;
  if (listen) s.noListen = true; else s.noSpeak = true;
  const bad = (x: E.Ex) => (listen ? x.k === 'listen' || ((x.k === 'build' || x.k === 'write') && x.audio) : x.k === 'speak');
  // 역할극은 말하기 대신 문장 만들기로 이어 간다
  if (!listen && s.kind === 'role') s.queue = s.queue.map((x, j) => (j < s!.i ? x : E.roleToBuild(x)));
  const keep = s.queue.map((x, j) => ({ x, r: s!.retry[j] })).filter(({ x }, j) => j < s!.i || !bad(x));
  s.queue = keep.map((k) => k.x);
  s.retry = keep.map((k) => k.r);
  s.played = -1;
  SP.hush();
  SP.stopListening();
  Object.assign(s, freshItem());
  ctx.toast(listen ? '이번 레슨에서 듣기 문제를 뺐어요' : s.kind === 'role' ? '말하기 대신 문장 만들기로 바꿨어요' : '이번 레슨에서 말하기 문제를 뺐어요');
  if (s.i >= s.queue.length) complete(ctx); else ctx.render();
}

/** 누른 낱말의 뜻을 잠깐 보여 준다 */
function showGloss(ctx: Ctx, raw: string) {
  const g = gloss(raw);
  if (!g || !s) return;
  if (s.playing) { s.playing = false; ctx.render(); }
  const host = document.querySelector('.en-lesson');
  if (!host) return;
  SP.say(g.en);
  host.querySelector('.en-pop')?.remove();
  const el = document.createElement('div');
  el.className = 'en-pop';
  el.setAttribute('role', 'status');
  const b = document.createElement('b');
  b.textContent = raw.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
  el.append(b, ` ${g.ko}`);
  host.append(el);
  setTimeout(() => el.remove(), 2600);
}

function mic(ctx: Ctx) {
  if (!s) return;
  const x = s.queue[s.i];
  if (x.k !== 'speak') return;
  if (s.hearing) { SP.stopListening(); s.hearing = false; ctx.render(); return; }
  SP.hush();
  s.hearing = true;
  s.heard = null;
  s.micErr = '';
  const at = s.i, me = s;
  ctx.render();
  SP.listenOnce((alts, err) => {
    if (s !== me || s.i !== at) return;
    s.hearing = false;
    if (!alts) {
      s.micErr = err === 'denied' ? '마이크를 쓸 수 없어요. 앱 설정에서 마이크를 허용해 주세요.' : err === 'none' ? '소리가 안 들렸어요. 다시 눌러 말해 보세요.' : '음성 인식이 안 돼요. 인터넷 연결을 확인해 주세요.';
      ctx.render();
      return;
    }
    const best = E.bestHeard(alts, x.s.en);
    s.heard = best.text;
    settle(ctx, best.score >= E.SPEAK_PASS);
  });
}

function pair(ctx: Ctx, side: string, id: string) {
  if (!s || s.result || s.pairBad) return;
  const x = s.queue[s.i];
  if (x.k !== 'pairs') return;
  if (side === 'L') { s.pairL = s.pairL === id ? null : id; SP.say(wordById(id)!.en); }
  else s.pairR = s.pairR === id ? null : id;
  if (s.pairL && s.pairR) {
    if (s.pairL === s.pairR) {
      s.pairDone.push(s.pairL);
      s.pairL = s.pairR = null;
      if (ctx.data().sfx) SP.sfx.tap();
      ctx.vibrate(8);
      if (s.pairDone.length === x.ws.length) { settle(ctx, true); return; }
    } else {
      for (const w of [s.pairL, s.pairR]) { s.wordOk[w] = false; if (!s.wrong.includes(w)) s.wrong.push(w); }
      s.pairMiss++;
      s.pairBad = { l: s.pairL, r: s.pairR };
      s.pairL = s.pairR = null;
      ctx.vibrate([20, 30, 20]);
      const me = s;
      advance = setTimeout(() => { if (s === me && s.pairBad) { s.pairBad = null; ctx.render(); } }, 500);
    }
  }
  ctx.render();
}

/** 휴대폰 뒤로가기: 하던 레슨이 있으면 먼저 그만할지 묻는다 */
export async function quit(ctx: Ctx) {
  if (!s) return;
  if (!s.done && s.i > 0) {
    const ok = await confirmDialog({ title: '레슨을 그만할까요?', body: '지금 그만하면 이번 결과는 기록되지 않아요.', ok: '그만하기', cancel: '계속하기' });
    if (!ok) return;
  }
  stop();
  ctx.render();
  window.scrollTo({ top: 0 });
}

export function onInput(t: HTMLInputElement) {
  if (!s || t.id !== 'en-input') return;
  s.typed = t.value;
  const b = document.getElementById('en-check') as HTMLButtonElement | null;
  if (b) b.disabled = !s.typed.trim();
}

/** 엔터: 확인 또는 계속 */
export function onEnter(ctx: Ctx) {
  if (!s || s.done) return;
  if (s.result) next(ctx); else check(ctx);
}

export function onClick(t: HTMLElement, ctx: Ctx): void {
  const e = ctx.data();
  const d = t.dataset;
  switch (d.eact) {
    case 'say': SP.say(d.text!, false, d.tag || ''); return;
    case 'say-slow': SP.say(d.text!, true, d.tag || ''); return;
    case 'gloss': showGloss(ctx, d.w!); return;
    case 'role': begin('role', d.unit!, E.ROLE_N, E.buildRole(d.unit!, caps(e))); ctx.render(); return;
    case 'talk-play': if (s?.playing) { s.playing = false; SP.hush(); ctx.render(); } else playTalk(ctx, 0); return;
    case 'talk-line': {
      const x = s?.queue[s.i];
      if (!s || x?.k !== 'talk') return;
      const i = Number(d.j), l = TALKS[x.u].lines[i];
      s.playing = false; s.line = i;
      SP.say(l.en, false, talkVoice(x.u, l.who));
      ctx.render();
      return;
    }
    case 'talk-ko': if (s) { s.showKo = !s.showKo; ctx.render(); } return;
    case 'talk-all': if (s) { const x = s.queue[s.i]; if (x.k === 'talk') { s.playing = false; SP.hush(); s.heardTo = TALKS[x.u].lines.length; ctx.render(); } } return;
    case 'place': begin('place', null, 0, E.buildPlacement()); ctx.render(); return;
    case 'start': {
      const n = Number(d.n);
      if (!E.isUnlocked(e, d.unit!, n)) { ctx.toast('앞 레슨을 먼저 끝내면 열려요'); return; }
      begin('lesson', d.unit!, n, E.buildLesson(d.unit!, n, caps(e)));
      ctx.render();
      return;
    }
    case 'practice': {
      const q = E.buildPractice(e, D.today(), caps(e));
      if (!q.length) return;
      begin('practice', null, 0, q);
      ctx.render();
      return;
    }
    case 'jump': {
      const u = unitById(d.unit!)!;
      void confirmDialog({ title: `'${u.title}' 단원을 바로 열까요?`, body: '여기서부터 이어서 해요. 앞 단원도 언제든 돌아가 할 수 있어요.', ok: '열기' })
        .then((ok) => { if (ok) { const x = ctx.data(); E.startFrom(x, UNITS.indexOf(u)); ctx.save(`'${u.title}' 단원을 열었어요`); } });
      return;
    }
    case 'goal': e.goal = Number(d.v); ctx.save(); return;
    case 'level': {
      e.level = Number(d.v) as E.Level;
      ctx.save(e.level === 1 ? '보기에서 고르는 문제가 많이 나와요' : e.level === 2 ? '예문의 빈칸을 직접 채워요' : '받아쓰기와 문장 쓰기가 나와요');
      return;
    }
    case 'toggle': { const k = d.k as 'listen' | 'speak' | 'sfx'; e[k] = !e[k]; ctx.save(); return; }
    case 'quit': void quit(ctx); return;
    case 'finish': stop(); ctx.render(); window.scrollTo({ top: 0 }); return;
    case 'finish-next': { const dk = s?.kind === 'deck' ? s.unitId : null; stop(); if (dk) startDeck(ctx, dk); else startNext(ctx); return; }
    case 'pane': pane = d.v as typeof pane; ctx.render(); return;
    case 'deck': startDeck(ctx, d.id!); return;
    case 'next': next(ctx); return;
    case 'check': check(ctx); return;
    case 'skip-listen': dropKind(ctx, true); return;
    case 'skip-speak': dropKind(ctx, false); return;
    case 'mic': mic(ctx); return;
    case 'mic-again': if (s) { s.result = null; s.heard = null; s.gradedN = Math.max(0, s.gradedN - 1); mic(ctx); } return;
    case 'pair': pair(ctx, d.side!, d.id!); return;
  }
  if (!s || s.result) return;
  if (d.eact === 'pick') { s.pick = Number(d.j); const x = s.queue[s.i]; if (x.k === 'mcEn') SP.say(x.opts[s.pick]); ctx.render(); }
  else if (d.eact === 'tile') { const ti = Number(d.ti); if (!s.built.includes(ti)) s.built.push(ti); const x = s.queue[s.i]; if (x.k === 'build' && !x.audio) SP.say(x.tiles[ti]); ctx.render(); }
  else if (d.eact === 'unpick') { s.built = s.built.filter((x) => x !== Number(d.ti)); ctx.render(); }
}
