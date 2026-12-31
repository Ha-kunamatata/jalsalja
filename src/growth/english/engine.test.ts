import { describe, expect, it } from 'vitest';
import * as E from './engine';
import { UNITS, allWords, wordId } from './content';
import { TALKS, TIPS } from './content2';
import { audioList } from './audio';
import { DECKS } from './decks';
import { gloss } from './gloss';
import { readdirSync } from 'node:fs';

const T = '2026-12-20';
const caps = { listen: true, speak: true };

describe('content', () => {
  it('has unique word ids and complete units', () => {
    const ids = allWords().map((w) => w.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const u of UNITS) {
      expect(u.words.length).toBe(8);
      expect(u.sentences.length).toBe(6);
      for (const s of u.sentences) expect(E.tokens(s.en).length).toBeGreaterThan(1);
    }
  });
});

describe('tips, talks and audio', () => {
  it('has a tip and a well formed talk for every unit', () => {
    for (const u of UNITS) {
      expect(TIPS[u.id].ex.length).toBe(2);
      const t = TALKS[u.id];
      expect(t.lines.map((l) => l.who).join('')).toBe('ABABAB');
      expect(t.lines.every((l) => l.en && l.ko)).toBe(true);
      expect(t.qs.length).toBe(2);
      for (const q of t.qs) expect(new Set(q.opts).size).toBe(3);
    }
  });
  it('has a recorded file for every line (scripts/en-audio/README.md)', () => {
    const files = new Set(readdirSync('public/en-audio'));
    const list = audioList();
    expect(list.filter((x) => !files.has(`${x.key}.mp3`)).map((x) => x.text)).toEqual([]);
    expect(files.size).toBe(list.length);
  });
});

describe('word decks', () => {
  it('has 20 clean words each, with the word inside its example', () => {
    const all = [...UNITS, ...DECKS].flatMap((d) => d.words.map((w) => w.en.toLowerCase()));
    expect(new Set(all).size).toBe(all.length);
    for (const d of DECKS) {
      expect(d.words.length).toBe(20);
      expect(new Set(d.words.map((w) => w.ko)).size).toBe(20);
      for (const w of d.words) {
        if (!w.gap) expect(` ${E.loose(w.ex)} `).toContain(` ${E.loose(w.en)} `);
        expect(E.gapParts(w)?.map((p) => p.t).join('')).toBe(w.ex);
      }
    }
  });
  it('teaches five at a time, then reviews', () => {
    const e = E.emptyEng(), d = DECKS.find((x) => x.id === 'dverb2')!;
    for (let n = 0; n < 4; n++) {
      expect(E.deckNext(e, d)).toBe(n);
      const ids = [...new Set(E.buildDeck(e, d.id, caps, E.seeded(n)).flatMap(E.wordsOf))];
      expect(ids.length).toBe(5);
      E.finishLesson(e, { id: E.lessonId(d.id, n), accuracy: 100, sec: 60, wordOk: Object.fromEntries(ids.map((i) => [i, true])), today: T });
    }
    expect(E.deckNext(e, d)).toBe(null);
    expect(E.deckLearned(e, d)).toBe(20);
    expect(E.buildDeck(e, d.id, caps, E.seeded(1)).length).toBe(10);
    expect(E.buildPractice(e, '2026-12-25', caps, E.seeded(2)).length).toBeGreaterThan(7);
    expect(E.deckNext(E.normalizeEng(JSON.parse(JSON.stringify(e))), d)).toBe(null);
  });
});

describe('role play, missed sentences, gloss', () => {
  it('plays every learner line, by speaking or by building', () => {
    for (const u of UNITS) {
      expect(E.buildRole(u.id, caps).map((x) => x.k)).toEqual(['talk', 'speak', 'speak', 'speak']);
      const b = E.buildRole(u.id, { listen: true, speak: false }, E.seeded(1));
      expect(b.map((x) => x.k)).toEqual(['talk', 'build', 'build', 'build']);
    }
    const x = E.buildRole('cafe', caps)[1];
    expect(E.roleToBuild(x, E.seeded(1)).k).toBe('build');
  });
  it('brings back a missed sentence until it is right', () => {
    const e = E.emptyEng(), en = UNITS[0].sentences[0].en;
    E.finishLesson(e, { id: null, accuracy: 50, sec: 9, wordOk: {}, sentOk: { [en]: false, nope: false }, today: T });
    expect(e.miss).toEqual([en]);
    expect(E.normalizeEng(JSON.parse(JSON.stringify(e))).miss).toEqual([en]);
    expect(E.buildPractice(e, T, caps, E.seeded(1)).some((x) => x.k === 'build' && x.s.en === en)).toBe(true);
    E.finishLesson(e, { id: null, accuracy: 100, sec: 9, wordOk: {}, sentOk: { [en]: true }, today: T });
    expect(e.miss).toEqual([]);
  });
  it('marks each spoken word', () => {
    expect(E.wordHits("I'm fine", 'I am fine, thanks.').map((h) => h.ok)).toEqual([true, true, true, false]);
  });
  it('finds meanings, also for changed forms', () => {
    expect(gloss('Vegetables,')?.en).toBe('vegetable');
    expect(gloss('stopped')?.en).toBe('stop');
    expect(gloss('went')?.en).toBe('go');
    expect(gloss('Emma')).toBe(null);
    const toks = Object.values(TALKS).flatMap((t) => t.lines.flatMap((l) => l.en.split(' ')));
    const miss = [...new Set(toks.filter((t) => !gloss(t)))];
    if (process.env.SHOW) console.log(miss.join(' '));
    expect(miss.length).toBeLessThan(60);
  });
});

describe('difficulty', () => {
  const at = (lv: 1 | 2 | 3) => ({ listen: true, speak: true, lv });
  const picks = (ex: E.Ex[]) => ex.filter((x) => 'opts' in x || x.k === 'pairs').length;
  it('asks for more writing as it gets harder', () => {
    for (const [u, n] of [['regret', 0], ['regret', 2], ['regret', 4]] as const) {
      const [a, b, c] = ([1, 2, 3] as const).map((l) => E.buildLesson(u, n, at(l), E.seeded(5)));
      expect(picks(c)).toBe(0);
      expect(picks(b)).toBeLessThan(picks(a));
      for (const ex of [b, c]) expect(new Set(ex.flatMap(E.wordsOf)).size).toBeGreaterThan(2);
    }
    const e = E.emptyEng();
    expect(E.buildDeck(e, 'pvwork', at(2), E.seeded(1))[0]).toEqual({ k: 'tip', u: 'pvwork' });
    expect(E.buildDeck(e, 'pvwork', { listen: false, speak: false, lv: 3 }, E.seeded(1)).some((x) => x.k === 'speak' || ('audio' in x && x.audio))).toBe(false);
    expect(E.normalizeEng({ level: 9 }).level).toBe(2);
    expect(E.normalizeEng({ level: 3 }).level).toBe(3);
  });
  it('fills split and changed phrasal verbs', () => {
    const w = allWords().find((x) => x.en === 'point out')!;
    expect(E.gapAnswer(w)).toBe('pointing out');
    expect(E.initials('turned off')).toBe('t_____ o__');
    expect(E.checkTyped('get in', ['get on'])).toBe('no');
    expect(E.checkTyped('figuer out', ['figure out'])).toBe('no');
    expect(E.checkTyped('figue out', ['figure out'])).toBe('typo');
  });
  it('checks a whole sentence', () => {
    const s = { en: 'I should have listened to you at three.', ko: '' };
    expect(E.checkSentence("i should've listened to you", s)).toBe('no');
    expect(E.checkSentence('I should have listened to you at 3', s)).toBe('ok');
    expect(E.checkSentence('I should have lisened to you at three', s)).toBe('typo');
    expect(E.checkSentence('I should have listen to you at three', s)).toBe('no');
    expect(E.checkSentence("It wasn't me", { en: 'It was not me.', ko: '' })).toBe('ok');
  });
});

describe('placement', () => {
  it('asks two questions per group and finds the start', () => {
    const q = E.buildPlacement(E.seeded(4));
    expect(q.length).toBe(20);
    expect([[true], [true, true], [true, true, true, false]].map(E.placeOver)).toEqual([false, false, true]);
    expect(E.placeAt([false, true])).toBe(0);
    expect(E.placeAt([true, true, true, true, true, false])).toBe(6);
    expect(E.placeAt(q.map(() => true))).toBe(UNITS.length - 1);
    const e = E.emptyEng();
    E.startFrom(e, 6);
    expect(E.nextLesson(e)).toEqual({ unitId: UNITS[6].id, n: 0 });
    expect(E.isUnlocked(e, UNITS[3].id, 0)).toBe(true);
    expect(E.isUnlocked(e, UNITS[7].id, 0)).toBe(false);
    expect(E.normalizeEng(JSON.parse(JSON.stringify(e))).from).toBe(UNITS[6].id);
  });
  it('points at the first wrong word', () => {
    const s = { en: 'Nice to meet you.', ko: '' };
    expect(E.firstDiff(['nice', 'to', 'you'], s)).toBe(2);
    expect(E.firstDiff(['Nice', 'to', 'meet', 'you'], s)).toBe(-1);
  });
});

describe('checking', () => {
  it('ignores case, punctuation and contractions', () => {
    expect(E.loose("I'm fine, THANK you!")).toBe('i am fine thank you');
    expect(E.checkBuilt(['nice', 'to', 'meet', 'you'], { en: 'Nice to meet you.', ko: '' })).toBe(true);
    expect(E.checkBuilt(['to', 'nice', 'meet', 'you'], { en: 'Nice to meet you.', ko: '' })).toBe(false);
  });
  it('accepts one typo on long words only', () => {
    expect(E.checkTyped('passport', ['passport'])).toBe('ok');
    expect(E.checkTyped('pasport', ['passport'])).toBe('typo');
    expect(E.checkTyped('cop', ['cup'])).toBe('no');
    expect(E.checkTyped('Mom', ['mother', 'mom'])).toBe('ok');
  });
  it('scores speech by ordered word match', () => {
    expect(E.speechScore('nice to meet you', 'Nice to meet you.')).toBe(1);
    expect(E.speechScore("it's raining outside", 'It is raining outside.')).toBe(1);
    expect(E.speechScore('nice you', 'Nice to meet you.')).toBe(0.5);
    expect(E.bestHeard(['nice too', 'nice to meet you'], 'Nice to meet you.').score).toBe(1);
  });
});

it('names the words that were not heard', () => {
  expect(E.missedWords('can I have latte', 'Can I have an iced latte, please?')).toEqual(['an', 'iced', 'please']);
});

describe('lessons', () => {
  it('builds every lesson with valid answers', () => {
    for (const u of UNITS) for (let n = 0; n < E.LESSONS_PER_UNIT; n++) {
      const ex = E.buildLesson(u.id, n, caps, E.seeded(n + 7));
      expect(ex.length).toBeGreaterThan(5);
      for (const x of ex) {
        if ('opts' in x) {
          expect(new Set(x.opts).size).toBe(x.k === 'talkQ' || x.k === 'reply' ? 3 : 4);
          expect(x.ans).toBeGreaterThanOrEqual(0);
        }
        if (x.k === 'build') expect(E.checkBuilt(E.tokens(x.s.en), x.s)).toBe(true);
        if (x.k === 'cloze') expect(x.opts[x.ans]).toBe(E.tokens(x.s.en)[x.blank].toLowerCase());
      }
    }
  });
  it('drops listening and speaking when off', () => {
    const ex = E.buildLesson('cafe', 4, { listen: false, speak: false }, E.seeded(1));
    expect(ex.some((x) => x.k === 'listen' || x.k === 'speak' || (x.k === 'build' && x.audio))).toBe(false);
  });
  it('unlocks lessons in order, or by opening a unit', () => {
    const e = E.emptyEng();
    expect(E.isUnlocked(e, 'hello', 0)).toBe(true);
    expect(E.isUnlocked(e, 'hello', 1)).toBe(false);
    expect(E.isUnlocked(e, 'family', 0)).toBe(false);
    e.done['hello-0'] = 90;
    expect(E.nextLesson(e)).toEqual({ unitId: 'hello', n: 1 });
    e.open.push('cafe');
    expect(E.isUnlocked(e, 'cafe', 0)).toBe(true);
  });
});

describe('words and xp', () => {
  it('schedules words and resets on a miss', () => {
    const e = E.emptyEng();
    const id = wordId('hello', 'name');
    E.finishLesson(e, { id: 'hello-0', accuracy: 100, sec: 120, wordOk: { [id]: true }, today: T });
    expect(e.words[id].due).toBe('2026-12-21');
    const w2 = E.gradeWord(e.words[id], true, '2026-12-21');
    expect(w2.iv).toBeGreaterThan(3);
    const w3 = E.gradeWord(w2, true, w2.due);
    expect(w3.iv).toBeGreaterThan(w2.iv);
    const miss = E.gradeWord(w3, false, w3.due);
    expect(miss.iv).toBe(1);
    expect(miss.lapses).toBe(1);
    // 같은 날 또 맞혀도 간격은 그대로
    expect(E.gradeWord(w3, true, w3.last).iv).toBe(w3.iv);
  });
  it('counts xp and streak', () => {
    const e = E.emptyEng();
    expect(E.finishLesson(e, { id: 'hello-0', accuracy: 100, sec: 60, wordOk: {}, today: '2026-12-18' })).toBe(15);
    E.finishLesson(e, { id: 'hello-1', accuracy: 80, sec: 60, wordOk: {}, today: '2026-12-19' });
    expect(E.streak(e, T)).toBe(2);
    E.finishLesson(e, { id: null, accuracy: 70, sec: 60, wordOk: {}, today: T });
    expect(E.streak(e, T)).toBe(3);
    expect(E.totalXp(e)).toBe(35);
    expect(E.streak(e, '2026-12-22')).toBe(0);
  });
  it('builds practice from due words', () => {
    const e = E.emptyEng();
    const ids = UNITS[0].words.map((w) => wordId('hello', w.en));
    for (const id of ids) E.learnWord(e, id, '2026-12-10');
    expect(E.dueWords(e, T).length).toBe(8);
    const ex = E.buildPractice(e, T, caps, E.seeded(3));
    expect(ex.length).toBeGreaterThanOrEqual(9);
  });
  it('normalizes bad data', () => {
    const e = E.normalizeEng({ done: { 'hello-0': 150, bad: 3 }, words: { 'nope:x': { due: T } }, goal: 7, xp: { [T]: 20, x: 3 } });
    expect(e.done).toEqual({ 'hello-0': 100 });
    expect(e.words).toEqual({});
    expect(e.goal).toBe(20);
    expect(e.xp).toEqual({ [T]: 20 });
  });
});
