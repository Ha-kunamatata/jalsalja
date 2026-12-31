import { describe, expect, it } from 'vitest';
import * as E from './engine';
import * as M from './memory';
import { PATTERNS } from './patterns';
import { CAST, STORIES } from './stories';
import { clearVoices, SOUNDS } from './sounds';
import { MISSIONS, nodeOf } from './missions';
import { UNITS, wordId } from './content';
import { gloss } from './gloss';
import { analyze, match } from './voice';

const caps = { listen: true, speak: true, lv: 2 as const, rec: true };

describe('patterns, stories, sounds', () => {
  it('is complete', () => {
    expect(PATTERNS.length).toBe(30);
    for (const p of PATTERNS) {
      expect(p.why).toBeTruthy();
      expect(p.sentences.length).toBe(6);
      for (const s of p.sentences) expect(s.en && s.ko && /[.?!]$/.test(s.en)).toBeTruthy();
    }
    expect(STORIES.length).toBe(12);
    for (const s of STORIES) {
      expect(s.scenes.length).toBe(2);
      for (const c of s.scenes) {
        expect(c.lines.length).toBe(6);
        expect(c.qs.length).toBe(2);
        for (const l of c.lines) expect(CAST[l.who] && l.en && l.ko).toBeTruthy();
        for (const q of c.qs) expect(new Set(q.opts).size).toBe(3);
      }
    }
    for (const s of SOUNDS) { expect(s.pairs.length).toBe(6); expect(s.pairs.every((p) => p.length === 2 && p[0] !== p[1])).toBe(true); }
  });
  it('builds every session', () => {
    for (const lv of [1, 2, 3] as const) {
      const c = { ...caps, lv };
      for (const p of PATTERNS) for (const n of [0, 1]) {
        const q = E.buildPattern(p.id, n, c, E.seeded(1));
        expect(q.filter((x) => x.k === 'quick').length).toBeGreaterThan(5);
      }
      for (const s of STORIES) expect(E.buildStory(s.id, c, E.seeded(2)).map((x) => x.k)).toEqual(['story', 'storyQ', 'storyQ', 'story', 'storyQ', 'storyQ', 'build', 'shadow']);
    }
    for (const s of SOUNDS) {
      const q = E.buildEar(s.id, caps, E.seeded(3)).filter((x) => x.k === 'ear');
      expect(q.length).toBe(E.EAR_N);
      expect(q.filter((x) => x.k === 'ear' && x.ans === 0).length).toBe(6);
      expect(new Set(q.map((x) => (x.k === 'ear' ? x.voice : ''))).size).toBeGreaterThan(2);
      for (const pr of s.pairs) expect(clearVoices(...pr).length, pr.join()).toBeGreaterThan(0);
    }
    expect(E.buildShadow(E.emptyEng(), E.seeded(1)).length).toBe(5);
  });
  it('opens episodes in order', () => {
    const e = E.emptyEng();
    expect([0, 1].map((i) => E.storyOpen(e, i))).toEqual([true, false]);
    e.done['st01-0'] = 50;
    expect(E.storyOpen(e, 1)).toBe(true);
  });
});

describe('gloss', () => {
  it('knows the words people can tap', () => {
    const text = [...PATTERNS.flatMap((p) => p.sentences.map((s) => s.en)), ...STORIES.flatMap((s) => s.scenes.flatMap((c) => c.lines.map((l) => l.en))), ...MISSIONS.flatMap((m) => m.nodes.map((n) => n.en))];
    const miss = [...new Set(text.flatMap((x) => x.split(' ')).filter((w) => /^[a-z]/.test(w) && !gloss(w)))];
    expect(miss).toEqual([]);
  });
});

describe('missions', () => {
  it('reaches an ending from every reply', () => {
    for (const m of MISSIONS) {
      const seen = new Set<string>();
      const go = (id: string) => { if (seen.has(id)) return; seen.add(id); const n = nodeOf(m, id); expect(n, `${m.id} ${id}`).toBeTruthy(); expect(n.end).toBe(!n.ways.length); n.ways.forEach((w) => go(w.to)); };
      go(m.nodes[0].id);
      expect(seen.size, m.id).toBe(m.nodes.length);
      expect(E.missionLeft(m, m.nodes[0].id)).toBeGreaterThan(3);
      expect(E.missionLeft(m, m.nodes[0].id)).toBeLessThan(12);
    }
  });
  it('understands every model answer as itself', () => {
    for (const m of MISSIONS) for (const n of m.nodes) for (const w of n.ways) expect(E.understand([w.model], n.ways)?.way.intent, w.model).toBe(w.intent);
  });
  it('understands free answers and rejects unrelated ones', () => {
    const a = nodeOf(MISSIONS[0], 'a').ways, c = nodeOf(MISSIONS[0], 'c').ways;
    expect(E.understand(['um could I have a latte'], a)?.way.to).toBe('b');
    expect(E.understand(["what's good here"], a)?.way.to).toBe('a2');
    expect(E.understand(["I'll take it to go"], c)?.way.intent).toBe('가져간다고 하기');
    expect(E.understand(['the weather was nice'], a)).toBe(null);
    expect(E.understand(['', '  '], a)).toBe(null);
  });
});

describe('memory', () => {
  it('forgets with time and holds longer after each success', () => {
    expect(M.recall(10, 10)).toBeCloseTo(0.9, 5);
    expect(M.recall(30, 10)).toBeLessThan(M.recall(10, 10));
    let m = M.firstMem(3);
    const ivs = [1];
    for (let i = 0; i < 6; i++) { m = M.review(m, 3, ivs[i]); ivs.push(M.nextIv(m)); }
    for (let i = 1; i < ivs.length; i++) expect(ivs[i]).toBeGreaterThan(ivs[i - 1]);
    const lost = M.review(m, 1, ivs[6]);
    expect(lost.s).toBeLessThan(m.s / 2);
    expect(lost.d).toBeGreaterThan(m.d);
    expect(M.review(m, 2, 30).s).toBeLessThan(M.review(m, 3, 30).s);
    expect(M.review(m, 3, 0).s).toBeCloseTo(m.s, 1);
  });
  it('finds how fast this person forgets', () => {
    for (const truth of [0.6, 1, 1.8]) {
      const rng = E.seeded(7);
      let pace = 1, sum = 0;
      for (let i = 0; i < 1500; i++) {
        const s = 2 + rng() * 40, t = Math.max(1, Math.round(s * (0.8 + rng())));
        pace = M.tunePace(pace, rng() < M.recall(t, s, truth), t, s);
        if (i >= 500) sum += pace;
      }
      expect(Math.abs(Math.log(sum / 1000 / truth))).toBeLessThan(0.25);
    }
  });
  it('carries old records over', () => {
    const id = wordId(UNITS[0].id, UNITS[0].words[0].en);
    const e = E.normalizeEng({ words: { [id]: { due: '2026-12-20', iv: 12, ease: 2.1, reps: 3, lapses: 1, first: '2026-11-01' } } });
    expect(e.words[id]).toMatchObject({ s: 12, last: '2026-12-08', iv: 12 });
    expect(e.words[id].d).toBeGreaterThan(5.3);
    expect(E.normalizeEng(JSON.parse(JSON.stringify(e)))).toEqual(e);
  });
});

describe('today course', () => {
  it('pays once when every slot is done, and starts over the next day', () => {
    const e = E.emptyEng(), T = '2026-12-31', id = wordId(UNITS[0].id, UNITS[0].words[0].en);
    const fin = (slot: E.Slot, today: string, wordOk = {}) => E.finishLesson(e, { id: null, accuracy: 90, sec: 60, wordOk, today, slot, skills: [{ k: 'listen', ok: true }] });
    expect(E.slotsFor(e)).toEqual(['learn', 'speak', 'listen']);
    expect(fin('learn', T, { [id]: true })).toBe(E.LESSON_XP);
    expect(E.nextSlot(e, T)).toBe('speak');
    expect(fin('speak', T)).toBe(E.LESSON_XP);
    expect(fin('listen', T)).toBe(E.LESSON_XP + E.COURSE_XP);
    expect(fin('listen', T)).toBe(E.LESSON_XP);
    expect(E.nextSlot(e, T)).toBe(null);
    expect(E.nextSlot(e, '2027-01-01')).toBe('review');
    expect(E.skillPct(e, 'listen')).toBe(null);
    expect(E.normalizeEng(JSON.parse(JSON.stringify(e)))).toEqual(e);
  });
  it('mixes patterns with missions, stories with sounds', () => {
    let e = E.emptyEng(); const kinds: string[] = [];
    for (let i = 0; i < 6; i++) { const s = E.nextSpeak(e), l = E.nextListen(e); kinds.push(s.kind, l.kind); e.done[`${s.id}-${s.n}`] = 90; e.done[`${l.id}-${l.n}`] = 90; }
    expect(new Set(kinds)).toEqual(new Set(['pattern', 'mission', 'story', 'ear']));
    for (const p of PATTERNS) { e.done[`${p.id}-0`] = 90; e.done[`${p.id}-1`] = 80; }
    for (const m of MISSIONS) e.done[`${m.id}-0`] = 80;
    for (const s of [...STORIES, ...SOUNDS]) e.done[`${s.id}-0`] = 80;
    expect(E.nextSpeak(e).kind).toBe('pattern');
    expect(E.nextListen(e).kind).toBe('ear');
    E.startFrom(e = E.emptyEng(), UNITS.findIndex((u) => u.level === 'B1'));
    expect(PATTERNS.find((p) => p.id === E.nextSpeak(e).id)!.level).toBe('B1');
  });
});

describe('voice', () => {
  // 높낮이가 오르내리는 소리와 단조로운 소리를 만들어 견준다
  const make = (hz: (t: number) => number, sec = 1.6, base = 1) => {
    const sr = 16000, x = new Float32Array(sr * (sec + 0.6));
    let ph = 0;
    for (let i = 0; i < sr * sec; i++) {
      const t = i / sr / sec;
      ph += (hz(t) * base) / sr;
      const syl = Math.max(0.08, Math.sin(t * Math.PI * 5) ** 2);
      x[i + sr * 0.3] = 0.3 * syl * (Math.sin(2 * Math.PI * ph) + 0.5 * Math.sin(4 * Math.PI * ph));
    }
    return analyze(x, sr)!;
  };
  const tune = (t: number) => 180 + 60 * Math.sin(t * 7);
  it('scores the same melody high at any voice height, and a flat one low', () => {
    const model = make(tune);
    expect(match(model, make(tune, 1.7, 0.6)).total).toBeGreaterThan(85);
    expect(match(model, make((t) => 178 + 2 * Math.sin(t * 40))).tone).toBeLessThan(50);
    expect(match(model, make(tune, 3.6)).speed).toBeLessThan(40);
  });
  it('gives up on silence', () => {
    expect(analyze(new Float32Array(32000), 16000)).toBe(null);
    expect(analyze(new Float32Array(100), 16000)).toBe(null);
  });
});
