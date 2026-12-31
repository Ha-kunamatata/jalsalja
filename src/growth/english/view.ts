// 영어 화면 (HTML 문자열): 레슨 길, 문제 풀이, 결과
import { esc, icon as hIcon, ring } from '../../health/view';
import * as E from './engine';
import { UNITS, deckById, unitById, wordById, type Unit } from './content';
import { TALKS, TIPS } from './content2';
import { talkVoice } from './audio';
import { DECKS } from './decks';
import type { Deck } from './parse';
import { gloss } from './gloss';
import { PATTERNS, patternById } from './patterns';
import { CAST, STORIES, storyById } from './stories';
import { clearVoices, SOUNDS, soundById } from './sounds';
import { MISSIONS, missionById } from './missions';
import { advice, type Match, type Track } from './voice';

export type Pane = 'path' | 'words' | 'speak' | 'listen' | 'skill';

const EXTRA: Record<string, string> = {
  speaker: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 010 6M18 6.5a8 8 0 010 11"/>',
  slow: '<path d="M4 15a7 5.5 0 0114 0z"/><path d="M18 13.5c1.8 0 3-1 3-2.5a1.7 1.7 0 00-3 0M6.5 15v2.5M15 15v2.5"/>',
  mic: '<rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3.5M8.5 21.5h7"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 018 0v3"/>',
  star: '<path d="M12 3.2l2.6 5.5 6 .8-4.4 4.2 1.1 6L12 16.8l-5.3 2.9 1.1-6L3.4 9.5l6-.8z"/>',
  chat: '<path d="M4 5.5h16v11H10.5L6 20.5v-4H4z"/><path d="M8 9.5h8M8 12.5h5"/>',
  bulb: '<path d="M9 17.5h6M10 20.5h4"/><path d="M8.8 14.6a6 6 0 116.4 0c-.6.5-.9 1.100-.9 1.900H9.700c0-.8-.3-1.400-.9-1.900z"/>',
  ear: '<path d="M7 9.500a5.500 5.500 0 1111 0c0 4-3.500 4.500-3.500 7.500a3 3 0 01-5.500 1.500"/><path d="M10 9.500a2.500 2.500 0 115 0c0 1.500-1.500 2-1.500 3.500"/>',
  bolt: '<path d="M13 2.500L5 13.500h6l-1 8 8-11h-6z"/>',
  wave: '<path d="M3 12h2l2-6 3 13 3-16 3 13 2-4h3"/>',
  pause: '<path d="M8.500 5.500v13M15.500 5.500v13"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 016.5 17H20V3H6.5A2.5 2.5 0 004 5.5zM4 19.5A2.5 2.5 0 006.5 22H20v-5"/>',
};
export const icon = (n: string, cls = '') => (EXTRA[n]
  ? `<svg class="hl-i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${EXTRA[n]}</svg>`
  : hIcon(n as Parameters<typeof hIcon>[0], cls));

// ---------- 상태 ----------
export interface Result { ok: boolean; typo?: boolean; answer: string; note?: string }
export interface Done { xp: number; acc: number; sec: number; streak: number; goalHit: boolean; todayXp: number; wrong: string[]; hasNext: boolean; nextLabel: string; course: boolean; react: number | null; week: { d: string; on: boolean }[]; /** 실력 확인 결과: 시작할 단원 번호 */ place?: number }
export interface Shadow { state: 'rec' | 'work' | 'done' | 'fail'; url?: string; model?: Track; mine?: Track; match?: Match; best?: number; err?: string }
export interface Session {
  kind: 'lesson' | 'practice' | 'place' | 'deck' | 'role' | 'pattern' | 'story' | 'ear' | 'shadow' | 'mission';
  unitId: string | null;
  n: number;
  queue: E.Ex[];
  /** 다시 나온 문제 (정답률에 넣지 않는다) */
  retry: boolean[];
  i: number;
  gradedN: number;
  okN: number;
  combo: number;
  start: number;
  wordOk: Record<string, boolean>;
  /** 문장(영어)마다 한 번도 안 틀렸는지 */
  sentOk: Record<string, boolean>;
  /** 문제 순서대로 맞았는지 */
  oks: boolean[];
  // 대화 듣기: 지금 줄, 재생 중, 들은 데까지, 해석 보기
  line: number;
  playing: boolean;
  heardTo: number;
  showKo: boolean;
  wrong: string[];
  /** 이야기를 글 없이 소리로만 */
  blind: boolean;
  /** 이번 판의 갈래별 결과, 스스로 쓴 단어, 첫마디까지 걸린 초 */
  skills: { k: E.Skill; ok: boolean }[];
  wrote: string[];
  react: number[];
  /** 상황 미션에서 오간 말 */
  log: { me: boolean; en: string; ko?: string }[];
  noListen: boolean;
  noSpeak: boolean;
  /** 음성 인식을 쓸 수 없거나 껐다 */
  noMic: boolean;
  // 지금 문제
  pick: number | null;
  built: number[];
  typed: string;
  pairL: string | null;
  pairR: string | null;
  pairDone: string[];
  pairBad: { l: string; r: string } | null;
  pairMiss: number;
  heard: string | null;
  hearing: boolean;
  micErr: string;
  result: Result | null;
  /** 이 문제가 처음 보인 때 */
  shown: number;
  /** 미션에서 내 말이 통한 뜻 (보기 번호) */
  way: number;
  /** 따라 말하기 */
  shadow: Shadow | null;
  played: number;
  done: Done | null;
}

const pct = (r: number) => Math.round(r * 100);
const minText = (s: number) => (s < 60 ? `${s}초` : `${Math.floor(s / 60)}분${s % 60 ? ` ${s % 60}초` : ''}`);

// ---------- 영어 홈 ----------
const HOOK = [0, 40, 64, 48, 12];
const CIRC = ['단어 1', '단어 2', '문장', '대화', '마무리'];

function lessonNode(e: E.EngData, u: Unit, n: number, cur: boolean) {
  const id = E.lessonId(u.id, n);
  const best = e.done[id];
  const open = E.isUnlocked(e, u.id, n);
  const state = best != null ? 'done' : open ? (cur ? 'cur' : 'open') : 'lock';
  const ic = best != null ? (best >= 100 ? 'star' : 'check') : open ? (n === 2 ? 'edit' : n === 3 ? 'chat' : n === 4 ? 'trophy' : 'play') : 'lock';
  const label = `${u.title} ${E.LESSON_NAMES[n]}${best != null ? `, 최고 정답률 ${best}%` : open ? '' : ', 잠김'}`;
  return `
    <div class="en-node-row" style="--off:${HOOK[n]}px">
      <button class="en-node ${state}" data-eact="start" data-unit="${u.id}" data-n="${n}" aria-label="${esc(label)}">
        ${icon(ic)}
      </button>
      ${cur ? '<span class="en-bubble">여기부터</span>' : `<span class="en-node-lb ${open || best != null ? '' : 'off'}">${CIRC[n]}</span>`}
    </div>`;
}

function unitCard(e: E.EngData, u: Unit, i: number, cur: { unitId: string; n: number } | null) {
  const d = E.unitDone(e, u);
  const openAny = E.isUnlocked(e, u.id, 0);
  const isCur = cur?.unitId === u.id;
  const all = d === E.LESSONS_PER_UNIT;
  const head = `<span class="en-unit-mark" aria-hidden="true">${u.mark}</span>
        <div class="en-unit-t"><span>${i + 1}단원 (${u.level})</span><b>${esc(u.title)}</b></div>`;
  const path = () => `<div class="en-path">${Array.from({ length: E.LESSONS_PER_UNIT }, (_, n) => lessonNode(e, u, n, isCur && cur!.n === n)).join('')}</div>`;
  // 끝낸 단원은 접어 둔다 (누르면 다시 풀 수 있다)
  if (all) return `<details class="en-unit" data-k="en-u-${u.id}"><summary class="en-unit-head">${head}<span class="en-unit-n ok">${icon('check')}완료</span></summary>${path()}</details>`;
  if (!openAny) return `<section class="en-unit locked"><div class="en-unit-head">${head}<button class="hl-link" data-eact="jump" data-unit="${u.id}" aria-label="${esc(u.title)} 단원 건너뛰고 열기">${icon('lock')}바로 열기</button></div></section>`;
  return `
    <section class="en-unit ${isCur ? 'now' : ''}">
      <div class="en-unit-head">${head}<span class="en-unit-n">${d}/${E.LESSONS_PER_UNIT}</span></div>
      ${path()}
    </section>`;
}

/** 잠긴 단원은 가까운 셋만 보여 주고 나머지는 접는다 */
function unitList(e: E.EngData, cur: { unitId: string; n: number } | null) {
  const near: string[] = [], far: string[] = [];
  let locked = 0;
  UNITS.forEach((u, i) => {
    const shut = !E.isUnlocked(e, u.id, 0) && !E.unitDone(e, u);
    if (shut) locked++;
    (shut && locked > 3 ? far : near).push(unitCard(e, u, i, cur));
  });
  return near.join('') + (far.length ? `<details class="en-more" data-k="en-more"><summary class="hl-btn ghost block">다음 단원 ${far.length}개 더 보기</summary>${far.join('')}</details>` : '');
}

function deckCard(e: E.EngData, d: Deck) {
  const n = E.deckLearned(e, d), all = d.words.length;
  const next = E.deckNext(e, d);
  const say = next == null ? '복습하기' : n ? '이어서' : '시작';
  return `<button class="en-deck ${next == null ? 'ok' : ''}" data-eact="deck" data-id="${d.id}" aria-label="${esc(d.title)}, ${all}개 중 ${n}개 배움, ${say}">
    <span class="en-deck-m" aria-hidden="true">${d.mark}</span><b>${esc(d.title)}</b><small>${n}/${all}개, ${say}</small>
    <i class="en-deck-b"><i style="width:${(n / all) * 100}%"></i></i></button>`;
}

const isPhrasal = (d: Deck) => d.id.startsWith('pv');
const LEVEL = { A1: '기초', A2: '초급', B1: '중급 첫걸음', B2: '중급' };
const LEVELS = ['A1', 'A2', 'B1', 'B2'] as const;
const doneOf = (e: E.EngData, id: string, n = 0) => e.done[E.lessonId(id, n)];
const best = (v: number | undefined, ic: string) => (v != null ? `<span class="en-unit-n ok">${icon('check')}${v}%</span>` : icon(ic));

/** 접히는 묶음 */
const fold = (k: string, title: string, sub: string, count: string, html: string, open = false) => `
    <details class="hl-card en-fold" data-k="en-f-${k}" ${open ? 'open' : ''}><summary><span class="en-w-t"><b>${title}</b><small>${sub}</small></span><span class="en-fold-n">${count}</span></summary>${html}</details>`;
const row = (act: string, attrs: string, mark: string, title: string, sub: string, right: string, off = false) =>
  `<button class="en-talk-row ${off ? 'off' : ''}" data-eact="${act}" ${attrs}><span class="en-row-m" aria-hidden="true">${mark}</span><span class="en-w-t"><b>${title}</b><small>${sub}</small></span>${right}</button>`;

function wordsPane(e: E.EngData) {
  const pv = DECKS.filter(isPhrasal);
  const got = pv.reduce((s, d) => s + E.deckLearned(e, d), 0);
  return `<p class="hl-hint en-deck-hint">좋아하는 주제부터 골라요. 한 번에 다섯 개씩 배우고, 배운 단어는 잊을 때쯤 복습에 나와요.</p>
    ${LEVELS.map((l) => `<h3 class="en-deck-h">${LEVEL[l]} (${l})</h3><div class="en-decks">${DECKS.filter((d) => d.level === l && !isPhrasal(d)).map((d) => deckCard(e, d)).join('')}</div>`).join('')}
    ${fold('pv', '구동사', 'put off, figure out처럼 쉬운 동사가 뜻을 바꾸는 말', `${got}/${pv.length * 20}`, `<div class="en-decks">${pv.map((d) => deckCard(e, d)).join('')}</div>`, got > 0)}`;
}

function speakPane(e: E.EngData, rec: boolean) {
  const nx = E.nextSpeak(e);
  const pd = PATTERNS.filter((p) => E.patternNext(e, p.id) == null).length;
  const rd = UNITS.filter((u) => doneOf(e, u.id, E.ROLE_N) != null).length;
  return `
    <button class="en-big-card" data-eact="open" data-kind="${nx.kind}" data-id="${nx.id}" data-n="${nx.n}"><span class="en-big-ic">${icon(nx.kind === 'mission' ? 'chat' : 'bolt')}</span><span class="en-w-t"><small>${nx.kind === 'mission' ? '추천 상황 미션' : '추천 바로 말하기'}</small><b>${esc(nx.title)}</b></span>${icon('play')}</button>
    ${rec ? `<button class="en-big-card soft" data-eact="open" data-kind="shadow"><span class="en-big-ic">${icon('wave')}</span><span class="en-w-t"><small>배운 문장 다섯 개</small><b>따라 말하고 억양 견주기</b></span>${icon('play')}</button>` : ''}
    <h3 class="en-deck-h">상황 미션</h3>
    <p class="hl-hint en-deck-hint">정해진 대사가 없어요. 하고 싶은 말을 골라 자유롭게 말하면 상대가 거기에 맞춰 답해요.</p>
    <div class="en-talks">${MISSIONS.map((m) => row('open', `data-kind="mission" data-id="${m.id}"`, MARK[m.id], esc(m.title), `${esc(m.goal)} (${m.level})`, best(doneOf(e, m.id), 'chat'))).join('')}</div>
    <h3 class="en-deck-h">바로 말하기, 문장 패턴 ${PATTERNS.length}개</h3>
    <p class="hl-hint en-deck-hint">틀 하나로 여섯 문장을 만들고, 해석만 보고 몇 초 안에 입 밖으로 꺼내요. ${pd ? `${pd}개를 끝냈어요.` : ''}</p>
    ${LEVELS.map((l) => { const ps = PATTERNS.filter((p) => p.level === l); const n = ps.filter((p) => E.patternNext(e, p.id) == null).length;
      return fold(`pt-${l}`, `${LEVEL[l]} (${l})`, esc(ps.slice(0, 3).map((p) => p.en.replace(/ \.\.\..*/, '')).join(', ')) + ' 등', `${n}/${ps.length}`,
        `<div class="en-talks flat">${ps.map((p) => { const k = E.patternNext(e, p.id); return row('open', `data-kind="pattern" data-id="${p.id}" data-n="${k ?? 1}"`, `<i class="en-two ${k == null ? 'two' : k ? 'one' : ''}"></i>`, esc(p.en), esc(p.ko), k == null ? best(doneOf(e, p.id, 1), 'bolt') : icon('bolt')); }).join('')}</div>`, nx.kind === 'pattern' && patternById(nx.id)!.level === l); }).join('')}
    ${fold('role', '역할극', '레슨에 나온 대화에서 한 사람을 맡아요', `${rd}/${UNITS.length}`, `<div class="en-talks flat">${UNITS.map((u) => row('role', `data-unit="${u.id}"`, u.mark, esc(TALKS[u.id].place), `${esc(u.title)} (${u.level})`, best(doneOf(e, u.id, E.ROLE_N), 'mic'))).join('')}</div>`)}`;
}
const MARK: Record<string, string> = { ms01: '☕', ms02: '🧭', ms03: '🏨', ms04: '🩺', ms05: '👕', ms06: '📅', ms07: '🛫', ms08: '💼', ms09: '🙅', ms10: '🔧' };

function listenPane(e: E.EngData) {
  const at = STORIES.findIndex((s) => doneOf(e, s.id) == null);
  const n = STORIES.filter((s) => doneOf(e, s.id) != null).length;
  return `
    <section class="en-show">
      <span>연속 이야기, ${n}/${STORIES.length}화</span><h3 lang="en">The Blue Umbrella</h3>
      <p>낯선 도시에 온 세나가 카페에서 주운 파란 우산. 안쪽에는 오십 년 전 날짜와 이름이 적혀 있어요.</p>
      ${at >= 0 ? `<button class="hl-btn primary block" data-eact="open" data-kind="story" data-id="${STORIES[at].id}">${icon('play')}${at + 1}화 ${esc(STORIES[at].ko)} 듣기</button>` : '<p><b>이야기를 끝까지 들었어요.</b> 글을 숨기고 다시 들으면 새롭게 들려요.</p>'}
    </section>
    <div class="en-talks">${STORIES.map((s, i) => { const open = E.storyOpen(e, i); return row('open', `data-kind="story" data-id="${s.id}" ${open ? '' : 'data-lock="1"'}`, `<i class="en-num">${i + 1}</i>`, esc(s.ko), esc(open ? s.blurb : `앞 화를 들으면 열려요 (${s.level})`), open ? best(doneOf(e, s.id), 'play') : icon('lock'), !open); }).join('')}</div>
    <h3 class="en-deck-h">귀 트기, 헷갈리는 소리 ${SOUNDS.length}쌍</h3>
    <p class="hl-hint en-deck-hint">네 사람 목소리로 섞어 들으며 어느 쪽인지 골라요. 여러 목소리로 익혀야 처음 듣는 사람 말도 들려요.</p>
    <div class="en-decks">${SOUNDS.map((s) => { const b = doneOf(e, s.id); return `<button class="en-deck ${b != null && b >= 85 ? 'ok' : ''}" data-eact="open" data-kind="ear" data-id="${s.id}"><b class="en-snd"><span>${esc(s.a)}</span><span>${esc(s.b)}</span></b><small>${esc(s.title)}${b != null ? `, 최고 ${b}%` : ''}</small><i class="en-deck-b"><i style="width:${b ?? 0}%"></i></i></button>`; }).join('')}</div>`;
}

const SKILL_NAME: Record<E.Skill, [string, string, string]> = { listen: ['듣기', 'ear', 'listen'], speak: ['말하기', 'mic', 'speak'], write: ['쓰기', 'edit', 'path'], know: ['뜻 알기', 'book', 'words'] };
function skillPane(e: E.EngData, today: string) {
  const all = E.SKILLS.map((k) => ({ k, v: E.skillPct(e, k) }));
  const known = all.filter((x) => x.v != null).sort((a, b) => a.v! - b.v!);
  const low = known.length > 1 && known[0].v! < known[known.length - 1].v! - 4 ? known[0] : null;
  const ws = Object.values(e.words), now = E.remembered(e, today), later = E.remembered(e, today, 30);
  const st = [0, 0, 0, 0];
  for (const w of ws) st[E.strength(w) - 1]++;
  const re = e.react.slice(-12), max = Math.max(...re, 1);
  const weak = SOUNDS.map((s) => ({ s, v: doneOf(e, s.id) })).filter((x) => x.v != null && x.v < 85).sort((a, b) => a.v! - b.v!)[0];
  return `
    <section class="hl-card"><h2>${icon('target')}갈래별 최근 정답률</h2>
      <div class="en-sk">${all.map(({ k, v }) => `<div><span>${icon(SKILL_NAME[k][1])}${SKILL_NAME[k][0]}</span><i class="en-deck-b"><i style="width:${v ?? 0}%"></i></i><b>${v == null ? '아직' : `${v}%`}</b></div>`).join('')}</div>
      <p class="hl-hint">${low ? `지금은 ${SKILL_NAME[low.k][0]}가 가장 약해요. 하루 한 판만 더해도 금방 따라와요.` : known.length > 1 ? '네 갈래가 고르게 자라고 있어요.' : '갈래마다 다섯 문제를 풀면 보여요. 새로 푼 문제일수록 크게 반영해요.'}</p>
      ${low ? `<button class="hl-btn tonal block" data-eact="pane" data-v="${SKILL_NAME[low.k][2]}">${SKILL_NAME[low.k][0]} 연습하러 가기</button>` : ''}
    </section>
    <section class="hl-card"><h2>${icon('book')}기억 상태</h2>
      ${ws.length ? `<p class="en-mem"><b>${now}개</b><span>배운 ${ws.length}개 가운데 지금 떠올릴 수 있을 것으로 보여요</span></p>
      <div class="en-stack" role="img" aria-label="막 배움 ${st[0]}개, 익숙 ${st[1]}개, 거의 외움 ${st[2]}개, 외움 ${st[3]}개">${st.map((n, i) => (n ? `<i class="m${i + 1}" style="flex:${n}"></i>` : '')).join('')}</div>
      <ul class="en-leg">${['막 배움', '익숙', '거의 외움', '외움'].map((x, i) => `<li><i class="m${i + 1}"></i>${x} <b>${st[i]}</b></li>`).join('')}</ul>
      <p class="hl-hint">복습을 한 달 쉬면 약 ${later}개로 줄어요. ${Math.abs(e.pace - 1) < 0.06 ? '복습 때는 내가 맞히고 틀린 결과에 맞춰 정해요.' : e.pace > 1 ? '예상보다 자주 잊는 편이라 복습을 조금 더 자주 넣고 있어요.' : '예상보다 오래 기억하는 편이라 복습 사이를 넓히고 있어요.'}</p>` : '<p class="hl-hint">단어를 배우면 얼마나 오래 기억할지 셈해서 보여 드려요.</p>'}
    </section>
    <section class="hl-card"><h2>${icon('bolt')}말이 나오는 빠르기</h2>
      ${re.length ? `<div class="en-re" role="img" aria-label="최근 ${re.length}판의 첫마디까지 걸린 시간">${re.map((x, i) => `<span><i style="height:calc((100% - 22px) * ${(x / max).toFixed(2)})"></i>${i === re.length - 1 || i === 0 ? `<small>${(x / 10).toFixed(1)}초</small>` : '<small></small>'}</span>`).join('')}</div>
      <p class="hl-hint">바로 말하기에서 해석을 보고 마이크를 누르기까지 걸린 평균이에요. 막대가 짧아질수록 생각하지 않고 나오는 거예요.</p>` : '<p class="hl-hint">바로 말하기를 한 판 하면 첫마디까지 몇 초 걸리는지 보여 드려요.</p>'}
    </section>
    ${weak ? `<button class="en-big-card soft" data-eact="open" data-kind="ear" data-id="${weak.s.id}"><span class="en-big-ic">${icon('ear')}</span><span class="en-w-t"><small>가장 헷갈리는 소리, 최고 ${weak.v}%</small><b>${esc(weak.s.a)}, ${esc(weak.s.b)} 다시 듣기</b></span>${icon('play')}</button>` : ''}`;
}

/** 오늘 코스: 복습, 새로 배우기, 말하기, 듣기를 한 판씩 */
export function slotText(e: E.EngData, s: E.Slot, today: string): { name: string; what: string; ic: string } {
  if (s === 'review') { const n = E.dueWords(e, today).length; return { name: '복습', what: n ? `잊기 직전 단어 ${n}개` : '약한 단어 다지기', ic: 'sparkle' }; }
  if (s === 'learn') { const c = E.nextLesson(e); return { name: '배우기', what: c ? `${unitById(c.unitId)!.title}, ${E.LESSON_NAMES[c.n]}` : '단어장', ic: 'book' }; }
  if (s === 'speak') { const x = E.nextSpeak(e); return { name: '말하기', what: x.title, ic: x.kind === 'mission' ? 'chat' : 'bolt' }; }
  const x = E.nextListen(e);
  return { name: '듣기', what: x.title, ic: x.kind === 'story' ? 'speaker' : 'ear' };
}
function courseList(e: E.EngData, today: string) {
  const slots = E.slotsFor(e), next = E.nextSlot(e, today), n = slots.filter((s) => E.slotDone(e, s, today)).length;
  return `<div class="en-course"><div class="en-course-h"><b>오늘 코스</b><span>${next ? `${n}/${slots.length}, 다 하면 +${E.COURSE_XP} XP` : '모두 끝냈어요'}</span></div>
    ${slots.map((s) => { const x = slotText(e, s, today), ok = E.slotDone(e, s, today);
      return `<button class="en-step ${ok ? 'ok' : s === next ? 'now' : ''}" data-eact="slot" data-v="${s}"><i>${icon(ok ? 'check' : x.ic)}</i><span><b>${x.name}</b><small>${esc(ok ? '오늘 했어요. 한 번 더 하려면 눌러요' : x.what)}</small></span>${ok ? '' : icon('play')}</button>`; }).join('')}</div>`;
}

function weekStrip(e: E.EngData, today: string) {
  const wk = E.week(e, today);
  const max = Math.max(e.goal, ...wk.map((w) => w.xp));
  return `<div class="en-week">${wk.map((w) => {
    const day = '일월화수목금토'[new Date(`${w.d}T12:00:00`).getDay()];
    return `<div class="en-wd ${w.xp >= e.goal ? 'hit' : w.xp > 0 ? 'some' : ''} ${w.d === today ? 'today' : ''}"><i style="height:${Math.max(w.xp ? 12 : 4, (w.xp / max) * 100)}%"></i><span>${day}</span></div>`;
  }).join('')}</div>`;
}

export function viewHome(e: E.EngData, today: string, tts: boolean, stt: boolean, pane: Pane, rec: boolean) {
  const cur = E.nextLesson(e);
  const st = E.streak(e, today);
  const xp = e.xp[today] || 0;
  const { learned, mastered } = E.wordCounts(e);
  const next = E.nextSlot(e, today);
  const start = !Object.keys(e.done).length;
  const words = Object.entries(e.words).map(([id, w]) => ({ id, w, r: wordById(id)! })).filter((x) => x.r)
    .sort((a, b) => a.w.iv - b.w.iv || (a.r.en < b.r.en ? -1 : 1));
  return `
    <div class="en-pane" role="tablist" aria-label="무엇으로 공부할까요">
      ${([['path', '코스'], ['words', '단어'], ['speak', '말하기'], ['listen', '듣기'], ['skill', '실력']] as const).map(([k, n]) => `<button role="tab" aria-selected="${pane === k}" data-eact="pane" data-v="${k}">${n}</button>`).join('')}
    </div>
    ${pane === 'path' ? `
    <section class="hl-card en-hero">
      <div class="en-hero-top">
        ${ring(Math.min(1, xp / e.goal), 74, 8, { cls: 'en-ring', label: `<b>${xp}</b><small>/${e.goal} XP</small>` })}
        <div class="en-hero-t">
          <h2>${xp >= e.goal ? '오늘 목표를 채웠어요' : start ? '영어, 하루 5분부터' : '오늘의 영어'}</h2>
          <p>${start ? '짧은 레슨으로 단어를 배우고, 듣고, 말하고, 문장을 만들어요.' : xp >= e.goal ? '한 판 더 하면 기억이 더 오래가요.' : `오늘 목표까지 ${e.goal - xp} XP 남았어요.`}</p>
        </div>
      </div>
      <div class="en-stats">
        <div><span>${icon('flame', st ? 'en-fire' : '')}연속</span><b>${st}일</b></div>
        <div><span>${icon('book')}배운 단어</span><b>${learned}개</b></div>
        <div><span>${icon('star')}외운 단어</span><b>${mastered}개</b></div>
      </div>
      ${weekStrip(e, today)}
      ${courseList(e, today)}
      <button class="hl-btn primary block en-go" data-eact="slot" data-v="${next || 'learn'}">${icon('play')}${next ? `${slotText(e, next, today).name} 시작` : '새 레슨 하나 더'}</button>
      ${start && !e.from ? `<button class="hl-btn ghost block" data-eact="place">${icon('target')}영어를 좀 한다면, 실력 확인하고 시작</button>` : ''}
      <div class="en-lv"><span>난이도</span><div class="en-lv-b" role="radiogroup" aria-label="난이도">${(['쉽게', '보통', '어렵게'] as const).map((t, i) => `<button role="radio" aria-checked="${e.level === i + 1}" data-eact="level" data-v="${i + 1}">${t}</button>`).join('')}</div></div>
    </section>` : ''}
    ${pane === 'words' ? wordsPane(e) : pane === 'speak' ? speakPane(e, rec) : pane === 'listen' ? listenPane(e) : pane === 'skill' ? skillPane(e, today) : unitList(e, cur)}
    ${words.length && pane === 'words' ? `
    <details class="hl-card en-words" data-k="en-words"><summary><h2>${icon('book')}내 단어장</h2><span class="hl-muted">${words.length}개</span></summary>
      <ul>${words.slice(0, 200).map(({ id, w, r }) => `<li><button class="en-say" data-eact="say" data-text="${esc(r.en)}" aria-label="${esc(r.en)} 듣기">${icon('speaker')}</button><span class="en-w-t"><b>${esc(r.en)}</b><small>${esc(r.ko)}</small></span><span class="en-str s${E.strength(w)}" aria-label="기억 세기 ${E.strength(w)}단계"><i></i><i></i><i></i><i></i></span></li>`).join('')}</ul>
      <p class="hl-hint">막대가 많을수록 오래 기억한 단어예요. 다 차면 21일 넘게 기억한 거예요.${words.length > 200 ? ' 기억이 약한 200개만 보여요.' : ''}</p>
    </details>` : ''}
    <details class="hl-card en-set" data-k="en-set"><summary><h2>${icon('target')}영어 설정</h2></summary>
      <div class="en-set-row"><span>하루 목표</span><div class="gr-chips">${E.GOALS.map((x) => `<button class="gr-chip ${e.goal === x ? 'on' : ''}" data-eact="goal" data-v="${x}">${x} XP</button>`).join('')}</div></div>
      <p class="hl-hint">레슨 하나가 10 XP, 한 문제도 안 틀리면 15 XP예요.</p>
      ${toggle('listen', '듣기 문제', e.listen, tts ? '' : '이 기기에서는 영어 소리를 낼 수 없어요')}
      ${toggle('speak', '말하기 문제', e.speak, stt ? '' : '이 기기에서는 음성 인식을 쓸 수 없어요')}
      ${start ? '' : `<div class="en-set-row"><span>실력 확인<small>갈수록 어려워져요. 막히는 곳에서 끝나요</small></span><button class="hl-btn tonal sm" data-eact="place">풀어 보기</button></div>`}
      ${toggle('sfx', '효과음', e.sfx, '')}
    </details>`;
}

function toggle(k: string, name: string, on: boolean, note: string) {
  return `<div class="en-set-row"><span>${name}${note ? `<small>${note}</small>` : ''}</span><button class="en-tg ${on && !note ? 'on' : ''}" data-eact="toggle" data-k="${k}" role="switch" aria-checked="${on && !note}" aria-label="${name}" ${note ? 'disabled' : ''}><i></i></button></div>`;
}

/** 오늘 탭의 영어 카드 */
export function todayCard(e: E.EngData, today: string) {
  const st = E.streak(e, today);
  const xp = e.xp[today] || 0;
  const next = E.nextSlot(e, today);
  const step = slotText(e, next || 'learn', today);
  const left = E.slotsFor(e).filter((x) => !E.slotDone(e, x, today)).length;
  return `
    <section class="hl-card en-today">
      <div class="hl-head"><h2>${icon('speaker')}영어</h2><button class="hl-link" data-gact="tab" data-tab="english">${E.hasEng(e) ? '전체' : '둘러보기'}</button></div>
      <div class="en-today-row">
        ${ring(Math.min(1, xp / e.goal), 48, 6, { cls: 'en-ring' })}
        <div class="en-today-t"><b>${next ? esc(`${step.name}, ${step.what}`) : '오늘 코스를 끝냈어요'}</b>
        <span>${st ? `${st}일 연속, ` : ''}오늘 ${xp}/${e.goal} XP${next ? `, 코스 ${left}칸 남음` : ''}</span></div>
        <button class="hl-btn ${xp >= e.goal ? 'tonal' : 'primary'} sm" data-gact="english-start">${xp || E.hasEng(e) ? '이어서' : '시작'}</button>
      </div>
    </section>`;
}

// ---------- 레슨 ----------
function speakBtn(text: string, big = false, tag = '') {
  return `<button class="en-play ${big ? 'big' : ''}" data-eact="say" data-text="${esc(text)}" data-tag="${tag}" aria-label="다시 듣기">${icon('speaker')}</button>
    <button class="en-play slow" data-eact="say-slow" data-text="${esc(text)}" data-tag="${tag}" aria-label="천천히 듣기">${icon('slow')}</button>`;
}

function options(s: Session, opts: string[], ans: number, en: boolean) {
  return `<div class="en-opts" role="radiogroup" aria-label="보기">${opts.map((o, j) => {
    const cls = s.result ? (j === ans ? 'right' : j === s.pick ? 'wrong' : 'dim') : j === s.pick ? 'on' : '';
    return `<button class="en-opt ${cls}" role="radio" aria-checked="${j === s.pick}" data-eact="pick" data-j="${j}" ${s.result ? 'disabled' : ''} ${en ? 'lang="en"' : ''}><i>${j + 1}</i><span>${esc(o)}</span></button>`;
  }).join('')}</div>`;
}

function body(s: Session, x: E.Ex): { q: string; html: string } {
  switch (x.k) {
    case 'learn': {
      const w = wordById(x.w)!;
      return { q: '새 단어', html: `
        <div class="en-learn">
          <div class="en-learn-w"><b lang="en">${esc(w.en)}</b><span>${esc(w.ko)}</span></div>
          <div class="en-plays">${speakBtn(w.en, true)}</div>
          <button class="en-ex" data-eact="say" data-text="${esc(w.ex)}"><span lang="en">${icon('speaker')}${gapped(w, (t) => `<mark>${esc(t)}</mark>`)}</span><small>${esc(w.exKo)}</small></button>
        </div>` };
    }
    case 'mcKo': {
      const w = wordById(x.w)!;
      return { q: '무슨 뜻일까요?', html: `<div class="en-prompt"><b class="en-big" lang="en">${esc(w.en)}</b><div class="en-plays">${speakBtn(w.en)}</div></div>${options(s, x.opts, x.ans, false)}` };
    }
    case 'mcEn': {
      const w = wordById(x.w)!;
      return { q: '영어로 뭐라고 할까요?', html: `<div class="en-prompt"><b class="en-big">${esc(w.ko)}</b></div>${options(s, x.opts, x.ans, true)}` };
    }
    case 'listen': {
      const w = wordById(x.w)!;
      return { q: '들은 단어를 골라요', html: `<div class="en-prompt"><div class="en-plays">${speakBtn(w.en, true)}</div>${s.result ? `<span class="en-reveal">${esc(w.en)}, ${esc(w.ko)}</span>` : ''}</div>${options(s, x.opts, x.ans, true)}${s.result ? '' : skipLink('listen')}` };
    }
    case 'pairs': {
      const L = x.ws.map((id) => wordById(id)!);
      const side = (id: string, txt: string, lr: 'L' | 'R', en: boolean) => {
        const done = s.pairDone.includes(id);
        const sel = (lr === 'L' ? s.pairL : s.pairR) === id;
        const bad = s.pairBad && (lr === 'L' ? s.pairBad.l : s.pairBad.r) === id;
        return `<button class="en-opt en-pair ${done ? 'right' : bad ? 'wrong' : sel ? 'on' : ''}" data-eact="pair" data-side="${lr}" data-id="${esc(id)}" ${done ? 'disabled' : ''} aria-pressed="${sel}" ${en ? 'lang="en"' : ''}><span>${esc(txt)}</span></button>`;
      };
      return { q: '짝을 맞춰요', html: `<div class="en-pairs"><div>${L.map((w) => side(w.id, w.en, 'L', true)).join('')}</div><div>${x.right.map((id) => side(id, wordById(id)!.ko, 'R', false)).join('')}</div></div>` };
    }
    case 'type': {
      const w = wordById(x.w)!;
      return { q: '영어로 써 봐요', html: `
        <div class="en-prompt"><b class="en-big">${esc(w.ko)}</b><small lang="en">${gapped(w, () => '____')}</small></div>
        <input class="en-input ${s.result ? (s.result.ok ? 'right' : 'wrong') : ''}" id="en-input" lang="en" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" maxlength="40" value="${esc(s.typed)}" placeholder="영어로 입력" aria-label="영어로 쓰기: ${esc(w.ko)}" ${s.result ? 'disabled' : ''}>` };
    }
    case 'fill': {
      const w = wordById(x.w)!, want = E.gapAnswer(w);
      const cls = s.result ? (s.result.ok ? 'right' : 'wrong') : '';
      return { q: '빈칸에 들어갈 말을 써요', html: `
        <div class="en-prompt"><p class="en-cloze" lang="en">${gapped(w, (t) => (s.result ? `<u class="${cls}">${esc(t)}</u>` : `<u style="min-width:${Math.max(2, t.length * 0.55)}em">&nbsp;</u>`))}</p><small>${esc(w.exKo)}</small><span class="en-mean">${esc(w.ko)}</span></div>
        ${field(s, `빈칸 쓰기: ${w.ko}`, 40)}${s.result ? '' : hint(s, want)}` };
    }
    case 'write': {
      return { q: x.audio ? '듣고 받아써요' : '영어 문장으로 써요', html: `
        <div class="en-prompt">${x.audio ? `<div class="en-plays">${speakBtn(x.s.en, true)}</div>${s.result || s.showKo ? `<small>${esc(x.s.ko)}</small>` : ''}` : `<b class="en-sent">${esc(x.s.ko)}</b>`}</div>
        ${x.audio || s.result ? '' : `<p class="en-skel" lang="en">${esc(E.initials(x.s.en))}</p>`}
        ${field(s, x.audio ? '받아쓰기' : `영어로 쓰기: ${x.s.ko}`, 160)}${s.result || !x.audio ? '' : hint(s, x.s.en)}${x.audio && !s.result ? skipLink('listen') : ''}` };
    }
    case 'build': {
      const slot = s.built.map((ti) => `<button class="en-tile" data-eact="unpick" data-ti="${ti}" lang="en" ${s.result ? 'disabled' : ''}>${esc(x.tiles[ti])}</button>`).join('');
      const bank = x.tiles.map((t, ti) => (s.built.includes(ti) ? `<span class="en-tile ghost" aria-hidden="true">${esc(t)}</span>` : `<button class="en-tile" data-eact="tile" data-ti="${ti}" lang="en" ${s.result ? 'disabled' : ''}>${esc(t)}</button>`)).join('');
      return { q: x.audio ? '들은 문장을 만들어요' : '영어 문장을 만들어요', html: `
        <div class="en-prompt">${x.audio ? `<div class="en-plays">${speakBtn(x.s.en, true)}</div>${s.result ? `<span class="en-reveal">${esc(x.s.ko)}</span>` : ''}` : `<b class="en-sent">${esc(x.s.ko)}</b>`}</div>
        <div class="en-line" aria-label="내가 만든 문장">${slot}</div>
        <div class="en-bank">${bank}</div>${x.audio && !s.result ? skipLink('listen') : ''}` };
    }
    case 'cloze': {
      const toks = x.s.en.split(/\s+/);
      const fill = s.pick != null ? x.opts[s.pick] : '';
      const show = toks.map((t, j) => (j === x.blank ? t.replace(/[A-Za-z0-9'-]+/, `<u class="${s.result ? (s.result.ok ? 'right' : 'wrong') : ''}">${esc(s.result ? x.opts[x.ans] : fill) || '&nbsp;'}</u>`) : esc(t))).join(' ');
      return { q: '빈칸에 알맞은 말은?', html: `<div class="en-prompt"><p class="en-cloze" lang="en">${show}</p><small>${esc(x.s.ko)}</small></div>${options(s, x.opts, x.ans, true)}` };
    }
    case 'tip': {
      const t = TIPS[x.u];
      return { q: '알아 두면 쉬워요', html: `
        <div class="en-tip"><span class="en-tip-ic">${icon('bulb')}</span><b>${esc(t.title)}</b><p>${esc(t.body)}</p></div>
        ${t.ex.map((l) => `<button class="en-ex en-tip-ex" data-eact="say" data-text="${esc(l.en)}"><span lang="en">${icon('speaker')}${esc(l.en)}</span><small>${esc(l.ko)}</small></button>`).join('')}` };
    }
    case 'talk': {
      const t = TALKS[x.u];
      return { q: t.place, html: `
        <div class="en-talk-bar"><button class="hl-btn tonal sm" data-eact="talk-play">${icon(s.playing ? 'pause' : 'play')}${s.playing ? '멈추기' : '처음부터 듣기'}</button>
          <button class="hl-btn ghost sm" data-eact="talk-ko" aria-pressed="${s.showKo}">${s.showKo ? '해석 숨기기' : '해석 보기'}</button></div>
        <div class="en-talk">${t.lines.slice(0, Math.max(1, s.heardTo)).map((l, j) => bubble(l, j, s.line === j && s.playing, s.showKo)).join('')}</div>
        ${s.heardTo < t.lines.length ? '<button class="hl-link en-skip" data-eact="talk-all">한 번에 다 보기</button>' : ''}` };
    }
    case 'talkQ':
      return { q: '대화를 떠올려 봐요', html: `<div class="en-prompt"><b class="en-sent">${esc(x.q)}</b></div>${options(s, x.opts, x.ans, false)}` };
    case 'reply': {
      const l = TALKS[x.u].lines[x.at];
      return { q: '대화에서 뭐라고 답했나요?', html: `<div class="en-cue">${bubble(l, 0, false, true, talkVoice(x.u, l.who))}<div class="en-plays">${speakBtn(l.en, false, talkVoice(x.u, l.who))}</div></div>${options(s, x.opts, x.ans, true)}` };
    }
    case 'pattern': {
      const p = patternById(x.p)!;
      return { q: '이 틀 하나로 여섯 문장', html: `
        <div class="en-tip"><span class="en-tip-ic">${icon('bolt')}</span><b lang="en">${esc(p.en)}</b><b class="en-pt-ko">${esc(p.ko)}</b><p>${esc(p.why)}</p></div>
        ${p.sentences.slice(0, 2).map((l) => `<button class="en-ex en-tip-ex" data-eact="say" data-text="${esc(l.en)}"><span lang="en">${icon('speaker')}${esc(l.en)}</span><small>${esc(l.ko)}</small></button>`).join('')}` };
    }
    case 'quick': {
      const open = s.showKo || !!s.result, C = 2 * Math.PI * 20, gone = (Date.now() - s.shown) / 1000;
      return { q: '바로 말해 봐요', html: `
        <div class="en-prompt"><b class="en-sent">${esc(x.s.ko)}</b>
          ${open ? `<b class="en-quick-en" lang="en">${spoken(s, x.s.en)}</b><div class="en-plays">${speakBtn(x.s.en)}</div>`
          : `<svg class="en-count" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20"/><circle class="go" cx="24" cy="24" r="20" stroke-dasharray="${C}" style="animation-duration:${x.sec}s;animation-delay:-${gone.toFixed(2)}s${s.hearing ? ';animation-play-state:paused' : ''}"/></svg><small>${x.sec}초 안에 첫마디를 꺼내 봐요. 틀려도 괜찮아요.</small>`}</div>
        ${s.result ? (s.heard ? micBox(s) : '') : open ? `<div class="en-self"><p>소리 내어 말했나요?</p><div class="en-foot-2"><button class="hl-btn ghost" data-eact="self" data-v="0">막혔어요</button><button class="hl-btn primary" data-eact="self" data-v="1">바로 나왔어요</button></div></div>`
        : `${s.noMic ? '' : micBox(s)}<button class="hl-btn ${s.noMic ? 'primary' : 'ghost'} block en-peek" data-eact="talk-ko">${s.noMic ? '말했어요, 정답 보기' : '마이크 없이 정답 보기'}</button>`}` };
    }
    case 'story': {
      const st = storyById(x.st)!, ls = st.scenes[x.sc].lines, n = STORIES.indexOf(st) + 1;
      return { q: `${n}화 ${st.ko}, ${x.sc ? '뒷이야기' : '앞이야기'}`, html: `
        <div class="en-talk-bar"><button class="hl-btn tonal sm" data-eact="talk-play">${icon(s.playing ? 'pause' : 'play')}${s.playing ? '멈추기' : '처음부터'}</button>
          <button class="hl-btn ghost sm" data-eact="blind" aria-pressed="${s.blind}">${s.blind ? '글 보기' : '글 숨기기'}</button>
          <button class="hl-btn ghost sm" data-eact="talk-ko" aria-pressed="${s.showKo}">${s.showKo ? '해석 숨기기' : '해석 보기'}</button></div>
        <div class="en-talk en-story">${ls.slice(0, Math.max(1, s.heardTo)).map((l, j) => `<button class="en-bub ${l.who === 'N' ? 'nar' : ''} ${s.line === j && s.playing ? 'on' : ''}" data-eact="talk-line" data-j="${j}">${l.who === 'N' ? '' : `<i>${CAST[l.who].name}</i>`}${s.blind ? `<span class="en-blind">${icon('speaker')}<u style="width:${Math.min(88, 16 + l.en.length * 1.1)}%"></u></span>` : `<b lang="en">${tappable(l.en)}</b>`}${s.showKo ? `<small>${esc(l.ko)}</small>` : ''}</button>`).join('')}</div>
        ${s.heardTo < ls.length ? '<button class="hl-link en-skip" data-eact="talk-all">한 번에 다 보기</button>' : ''}` };
    }
    case 'storyQ':
      return { q: '이야기를 떠올려 봐요', html: `<div class="en-prompt"><b class="en-sent">${esc(x.q)}</b></div>${options(s, x.opts, x.ans, false)}` };
    case 'sound': {
      const d = soundById(x.sd)!;
      return { q: '두 소리의 차이', html: `
        <div class="en-tip"><b class="en-snd big"><span>${esc(d.a)}</span><span>${esc(d.b)}</span></b><p>${esc(d.how)}</p></div>
        <div class="en-snd-list">${d.pairs.slice(0, 4).map((p) => p.map((w) => `<button class="en-tile" data-eact="say" data-text="${esc(w)}" data-tag="${clearVoices(...p)[0]}" lang="en">${icon('speaker')}${esc(w)}</button>`).join('')).join('')}</div>` };
    }
    case 'ear': {
      return { q: '어느 쪽으로 들렸나요?', html: `
        <div class="en-prompt"><div class="en-plays"><button class="en-play big" data-eact="say" data-text="${esc(x.pr[x.ans])}" data-tag="${x.voice}" aria-label="다시 듣기">${icon('speaker')}</button><button class="en-play slow" data-eact="say-slow" data-text="${esc(x.pr[x.ans])}" data-tag="${x.voice}" aria-label="천천히 듣기">${icon('slow')}</button></div>${s.result ? '<small>낱말을 눌러 두 소리를 견줘 봐요</small>' : ''}</div>
        <div class="en-ears">${x.pr.map((w, j) => `<button class="en-opt en-pair ${s.result ? (j === x.ans ? 'right' : j === s.pick ? 'wrong' : '') : j === s.pick ? 'on' : ''}" data-eact="${s.result ? 'say' : 'ear'}" data-j="${j}" data-text="${esc(w)}" data-tag="${x.voice}" lang="en"><span>${esc(w)}</span></button>`).join('')}</div>${s.result ? '' : skipLink('listen')}` };
    }
    case 'shadow': return { q: '듣고 그대로 따라 해요', html: shadowBody(s, x) };
    case 'mission': return missionBody(s, x);
    case 'speak':
      if (x.role) return roleBody(s, x, x.role);
      return { q: x.cue ? '내 차례예요, 답해 보세요' : '소리 내어 말해요', html: `
        ${x.cue ? `<div class="en-cue">${bubble({ who: 'A', ...x.cue }, 0, false, false, talkVoice(s.unitId!, 'A'))}</div>` : ''}
        <div class="en-prompt"><b class="en-sent" lang="en">${spoken(s, x.s.en)}</b><small>${esc(x.s.ko)}</small><div class="en-plays">${speakBtn(x.s.en, false, x.cue ? talkVoice(s.unitId!, 'B') : '')}</div></div>
        ${micBox(s)}${s.result ? '' : skipLink('speak')}` };
  }
}

/** 말풍선. tag를 주면 누를 때 그 목소리로 읽기만 한다 */
function bubble(l: { who: 'A' | 'B'; en: string; ko: string }, j: number, on: boolean, ko: boolean, tag = '') {
  return `<button class="en-bub ${l.who === 'B' ? 'me' : ''} ${on ? 'on' : ''}" ${tag ? `data-eact="say" data-text="${esc(l.en)}" data-tag="${tag}"` : `data-eact="talk-line" data-j="${j}"`}><b lang="en">${tappable(l.en)}</b>${ko ? `<small>${esc(l.ko)}</small>` : ''}</button>`;
}
const skipLink = (k: 'listen' | 'speak') => `<button class="hl-link en-skip" data-eact="skip-${k}">${k === 'listen' ? '지금은 들을 수 없어요' : '지금은 말할 수 없어요'}</button>`;
/** 예문에서 배우는 말이 있는 자리만 바꿔 그린다 */
function gapped(w: { en: string; ex: string; gap?: string[] }, f: (t: string) => string) {
  const p = E.gapParts(w);
  return p ? p.map((x) => (x.gap ? f(x.t) : esc(x.t))).join('') : esc(w.ex);
}
const field = (s: Session, label: string, max: number) => `<input class="en-input ${s.result ? (s.result.ok ? 'right' : 'wrong') : ''}" id="en-input" lang="en" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" maxlength="${max}" value="${esc(s.typed)}" placeholder="영어로 입력" aria-label="${esc(label)}" ${s.result ? 'disabled' : ''}>`;
const hint = (s: Session, want: string) => (s.showKo ? `<p class="en-skel" lang="en">${esc(E.initials(want))}</p>` : '<button class="hl-link en-skip" data-eact="talk-ko">첫 글자 힌트 보기</button>');

/** 뜻을 아는 낱말은 눌러 볼 수 있게 */
function tappable(en: string) {
  return en.split(/\s+/).map((t) => (gloss(t) ? `<span class="en-gl" data-eact="gloss" data-w="${esc(t)}">${esc(t)}</span>` : esc(t))).join(' ');
}
/** 말한 뒤에는 낱말마다 들렸는지 색으로, 말하기 전에는 눌러서 뜻 보기 */
function spoken(s: Session, en: string) {
  if (s.heard == null || !s.result) return tappable(en);
  return E.wordHits(s.heard, en).map((h) => `<span class="${h.ok ? 'en-hit' : 'en-mis'}">${esc(h.t)}</span>`).join(' ');
}
function micBox(s: Session) {
  return `<div class="en-mic">
          <button class="en-mic-b ${s.hearing ? 'live' : ''}" data-eact="mic" aria-label="${s.hearing ? '듣는 중, 누르면 그만' : '눌러서 말하기'}" ${s.result?.ok ? 'disabled' : ''}>${icon('mic')}</button>
          <p>${s.hearing ? '듣고 있어요. 문장을 말해 보세요.' : s.heard ? `들은 말: <b lang="en">${esc(s.heard)}</b>` : s.micErr || '마이크를 누르고 말해요.'}</p>
        </div>`;
}
/** 역할극: 앞 대화를 보고 내 줄을 해석만으로 떠올려 말한다 */
function roleBody(s: Session, x: Extract<E.Ex, { k: 'speak' }>, role: { u: string; at: number }) {
  const lines = TALKS[role.u].lines;
  const open = s.showKo || !!s.result;
  return { q: TALKS[role.u].place, html: `
        <div class="en-talk en-role">${lines.slice(Math.max(0, role.at - 3), role.at).map((l, j) => bubble(l, j, false, false, talkVoice(role.u, l.who))).join('')}
          <div class="en-bub me now"><small>${esc(x.s.ko)}</small>${open ? `<b lang="en">${spoken(s, x.s.en)}</b>` : '<button class="hl-link" data-eact="talk-ko">영어 힌트 보기</button>'}</div></div>
        ${micBox(s)}${s.result ? '' : skipLink('speak')}` };
}

/** 높낮이 선: 본보기는 굵고 흐리게, 내 것은 가늘고 또렷하게 */
function curve(t: Track, cls: string) {
  const n = t.pitch.length, X = (i: number) => ((i / n) * 300).toFixed(1), Y = (v: number) => (40 - Math.max(-9, Math.min(9, v)) * 3.6).toFixed(1);
  let d = '', pen = false;
  t.pitch.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${X(i)} ${Y(v)}`; pen = true; });
  return `<path class="${cls}" d="${d}"/>`;
}
function shadowBody(s: Session, x: Extract<E.Ex, { k: 'shadow' }>) {
  const w = s.shadow, m = w?.match;
  return `<div class="en-prompt"><b class="en-sent" lang="en">${tappable(x.s.en)}</b><small>${esc(x.s.ko)}</small><div class="en-plays">${speakBtn(x.s.en, false, x.tag)}</div></div>
    ${m ? `<div class="en-sh"><div class="en-sh-top"><b>${m.total}</b><span>${advice(m)}</span></div>
      <svg viewBox="0 0 300 80" preserveAspectRatio="none" role="img" aria-label="목소리 높낮이 선">${curve(w!.model!, 'md')}${curve(w!.mine!, 'me')}</svg>
      <p class="en-sh-leg"><span><i class="md"></i>본보기</span><span><i class="me"></i>나</span></p>
      <div class="en-sh-n">${([['억양', m.tone], ['리듬', m.beat], ['빠르기', m.speed]] as const).map(([n, v]) => `<div><span>${n}</span><i class="en-deck-b"><i style="width:${v}%"></i></i><b>${v}</b></div>`).join('')}</div>
      <button class="hl-btn tonal block" data-eact="sh-mine">${icon('speaker')}본보기와 내 소리 이어 듣기</button></div>` : ''}
    <div class="en-mic ${m ? 'sm' : ''}"><button class="en-mic-b ${w?.state === 'rec' ? 'live' : ''}" data-eact="sh-rec" aria-label="${w?.state === 'rec' ? '녹음 끝내기' : '녹음하기'}" ${w?.state === 'work' ? 'disabled' : ''}>${icon(w?.state === 'rec' ? 'pause' : 'mic')}</button>
      <p>${w?.state === 'rec' ? '듣고 있어요. 다 말하면 저절로 멈춰요.' : w?.state === 'work' ? '견주고 있어요...' : w?.state === 'fail' ? esc(w.err!) : m ? '한 번 더 하면 더 비슷해져요.' : '먼저 듣고, 마이크를 누르고 따라 해요.'}</p></div>
    <p class="hl-hint en-sh-hint">높낮이, 세기, 길이만 견줘요. 낱말을 맞게 말했는지는 말하기 문제에서 확인해요. 녹음은 이 기기에서만 쓰고 바로 지워요.</p>`;
}

/** 상황 미션: 오간 말, 상대의 지금 말, 내가 할 수 있는 말의 뜻 */
function missionBody(s: Session, x: Extract<E.Ex, { k: 'mission' }>): { q: string; html: string } {
  const m = missionById(x.ms)!, n = E.missionNode(x);
  const say = (en: string, ko: string | undefined, me: boolean, tag: string) => `<button class="en-bub ${me ? 'me' : ''}" data-eact="say" data-text="${esc(en)}" data-tag="${tag}"><b lang="en">${tappable(en)}</b>${ko ? `<small>${esc(ko)}</small>` : ''}</button>`;
  const past = s.log.slice(-4).map((l) => say(l.en, undefined, l.me, l.me ? '' : m.voice)).join('');
  const pick = s.pick != null ? n.ways[s.pick] : null;
  return { q: n.end ? '미션 완료!' : m.title, html: `
    <div class="en-talk en-role">${past}${say(n.en, s.showKo || n.end || !!s.result ? n.ko : undefined, false, m.voice)}</div>
    ${n.end ? '' : s.result ? `<div class="en-talk en-role">${say(s.result.ok ? s.heard || s.typed : n.ways[s.way].model, undefined, true, '')}</div>` : `
    <div class="en-ways"><p>무슨 뜻으로 답할까요? 하나를 골라 영어로 말하거나 써요.</p>
      ${n.ways.map((w, j) => `<button class="gr-chip ${s.pick === j ? 'on' : ''}" data-eact="way" data-j="${j}" aria-pressed="${s.pick === j}">${esc(w.intent)}</button>`).join('')}
      ${pick ? `<p class="en-skel" lang="en">${esc(E.initials(pick.model))}</p>` : ''}
      ${s.showKo ? '' : '<button class="hl-link en-skip" data-eact="talk-ko">상대 말 해석 보기</button>'}</div>
    ${s.noMic ? '' : micBox(s)}
    ${field(s, '영어로 답하기', 120)}`}` };
}

/** 확인 버튼을 누를 수 있나 */
export function ready(s: Session, x: E.Ex): boolean {
  if (!E.graded(x)) return true;
  if (x.k === 'mcKo' || x.k === 'mcEn' || x.k === 'listen' || x.k === 'cloze' || x.k === 'talkQ' || x.k === 'reply') return s.pick != null;
  if (x.k === 'build') return s.built.length > 0;
  if (x.k === 'storyQ' || x.k === 'ear') return s.pick != null;
  if (x.k === 'type' || x.k === 'fill' || x.k === 'write' || x.k === 'mission') return !!s.typed.trim();
  return false;
}

const GOOD = ['정답이에요!', '좋아요!', '훌륭해요!', '맞았어요!'];

export function viewLesson(s: Session, fresh = false): string {
  if (s.done) return viewDone(s.done, s);
  const x = s.queue[s.i];
  const { q, html } = body(s, x);
  const r = s.result;
  const again = s.retry[s.i];
  // 미션은 길이 갈라져 문제 수가 정해져 있지 않다: 가장 긴 길로 셈한다
  const far = x.k === 'mission' ? s.i / (s.i + E.missionLeft(missionById(x.ms)!, x.at)) : s.i / s.queue.length;
  const foot = r
    ? `<div class="en-foot ${r.ok ? 'ok' : 'no'}" role="status">
        <div class="en-fb"><b>${icon(r.ok ? 'check' : 'close')}${r.ok ? (r.typo ? '맞았어요, 철자만 확인해요' : s.combo >= 3 ? `${s.combo}번 연속 정답!` : x.k === 'mission' ? '잘 통했어요!' : GOOD[s.i % GOOD.length]) : x.k === 'mission' ? '잘 못 알아들었어요. 이렇게 말해 봐요' : x.k === 'quick' ? '괜찮아요, 이렇게 말해요' : x.k === 'speak' ? '조금 더 또박또박 말해 볼까요?' : '아쉬워요, 정답은'}</b>
        ${r.answer && (!r.ok || r.typo) ? `<p>${esc(r.answer)}</p>` : ''}${r.note ? `<small>${esc(r.note)}</small>` : ''}</div>
        ${!r.ok && x.k === 'mission' ? `<div class="en-foot-2"><button class="hl-btn ghost" data-eact="mission-again">다시 해 보기</button><button class="hl-btn primary" data-eact="next">이 말로 넘어가기</button></div>` : !r.ok && (x.k === 'speak' || (x.k === 'quick' && s.heard != null)) ? `<div class="en-foot-2"><button class="hl-btn ghost" data-eact="mic-again">다시 말하기</button><button class="hl-btn primary" data-eact="next">넘어가기</button></div>`
        : `<button class="hl-btn primary block en-next" data-eact="next">계속</button>`}
      </div>`
    : `<div class="en-foot" ${x.k === 'speak' || x.k === 'pairs' || x.k === 'quick' || x.k === 'ear' ? 'hidden' : ''}><button class="hl-btn primary block" data-eact="${E.graded(x) ? 'check' : 'next'}" id="en-check" ${ready(s, x) ? '' : 'disabled'}>${x.k === 'mission' ? (E.graded(x) ? '이렇게 말하기' : '대화 끝내기') : E.graded(x) ? '확인' : x.k === 'talk' || x.k === 'story' ? '다 들었어요' : x.k === 'shadow' ? (s.shadow?.match ? '다음' : '넘어가기') : '알겠어요'}</button></div>`;
  return `
    <section class="en-lesson" aria-label="영어 레슨">
      <header class="en-top">
        <button class="en-x" data-eact="quit" aria-label="레슨 그만하기">${icon('close')}</button>
        <div class="en-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct(far)}" aria-label="진행도"><i style="width:${Math.max(4, far * 100)}%"></i></div>
        ${s.combo >= 3 ? `<span class="en-combo">${icon('flame')}${s.combo}</span>` : ''}
      </header>
      <div class="en-body ${fresh ? 'fresh' : ''}">
        <h2 class="en-q">${again ? '<span class="en-again">다시 풀어요</span>' : ''}${q}</h2>
        ${html}
      </div>
      ${foot}
    </section>`;
}

function viewPlaced(at: number) {
  const u = UNITS[at];
  return `
    <section class="en-lesson en-done" aria-label="실력 확인 결과">
      <div class="en-done-mid">
        <div class="en-burst" aria-hidden="true">${icon('target', 'big')}</div>
        <h2>${at + 1}단원부터 시작해요</h2>
        <p>${u.mark} ${esc(u.title)} (${u.level})</p>
        <p>${at ? '앞 단원도 열어 뒀으니 언제든 돌아가 볼 수 있어요.' : '기초부터 차근차근 하면 금방 늘어요.'}</p>
      </div>
      <div class="en-foot"><button class="hl-btn primary block" data-eact="finish-next">첫 레슨 시작</button><button class="hl-btn ghost block" data-eact="finish">나중에 할게요</button></div>
    </section>`;
}

function viewDone(d: Done, s: Session) {
  if (d.place != null) return viewPlaced(d.place);
  const u = s.unitId ? unitById(s.unitId) : null;
  const role = s.kind === 'role';
  const lab = s.kind === 'pattern' ? `바로 말하기, ${patternById(s.unitId!)!.en}` : s.kind === 'story' ? `${STORIES.findIndex((x) => x.id === s.unitId) + 1}화 ${storyById(s.unitId!)!.ko}` : s.kind === 'ear' ? `귀 트기, ${soundById(s.unitId!)!.title}` : s.kind === 'mission' ? `상황 미션, ${missionById(s.unitId!)!.title}` : s.kind === 'shadow' ? '따라 말하기' : '';
  const dk = s.kind === 'deck' ? deckById(s.unitId!)! : null;
  return `
    <section class="en-lesson en-done" aria-label="레슨 결과">
      <div class="en-done-mid">
        ${d.acc >= 80 ? `<div class="en-conf" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => `<i style="--x:${(i * 53) % 100}%;--d:${(i % 6) * 90}ms;--r:${i * 47}deg"></i>`).join('')}</div>` : ''}
        <div class="en-burst" aria-hidden="true">${icon(d.acc >= 100 ? 'star' : 'trophy', 'big')}</div>
        <h2>${d.acc >= 100 ? '한 문제도 안 틀렸어요!' : d.acc >= 80 ? '정말 잘했어요!' : '레슨을 끝냈어요!'}</h2>
        <p>${lab ? esc(lab) : role ? esc(`역할극, ${TALKS[s.unitId!].place}`) : u ? esc(`${u.title}, ${E.LESSON_NAMES[s.n]}`) : dk ? esc(s.n < 0 ? `${dk.title}, 다시 보기` : `${dk.title}, ${s.n + 1}/${E.deckParts(dk)}번째 묶음`) : '단어 복습'}</p>
        <div class="en-done-cards">
          <div class="xp"><span>얻은 XP</span><b>+${d.xp}</b></div>
          <div class="acc"><span>정답률</span><b>${d.acc}%</b></div>
          <div class="time"><span>걸린 시간</span><b>${minText(d.sec)}</b></div>
        </div>
        ${d.course ? `<div class="en-course-ok">${icon('trophy')}오늘 코스를 모두 끝냈어요, +${E.COURSE_XP} XP</div>` : ''}
        ${d.react != null ? `<div class="en-done-line">${icon('bolt')}<span>첫마디까지 평균 <b>${d.react.toFixed(1)}초</b></span></div>` : ''}
        <div class="en-done-line">${icon('flame', 'en-fire')}<span><b>${d.streak}일 연속</b>${d.goalHit ? '이고, 오늘 목표를 채웠어요!' : `이에요. 오늘 ${d.todayXp} XP를 모았어요.`}</span></div>
        <div class="en-dots" aria-hidden="true">${d.week.map((w) => `<span class="${w.on ? 'on' : ''}"><i>${w.on ? icon('check') : ''}</i>${'일월화수목금토'[new Date(`${w.d}T12:00:00`).getDay()]}</span>`).join('')}</div>
        ${d.wrong.length ? `<div class="en-wrong"><span>다시 볼 단어</span>${d.wrong.slice(0, 6).map((id) => { const w = wordById(id)!; return `<button data-eact="say" data-text="${esc(w.en)}">${icon('speaker')}<b lang="en">${esc(w.en)}</b> ${esc(w.ko)}</button>`; }).join('')}</div>` : ''}
      </div>
      <div class="en-foot">${d.hasNext ? `<button class="hl-btn primary block" data-eact="finish-next">${esc(d.nextLabel)}</button>` : ''}<button class="hl-btn ${d.hasNext ? 'ghost' : 'primary'} block" data-eact="finish">${d.hasNext ? '여기까지 할게요' : '계속'}</button></div>
    </section>`;
}
