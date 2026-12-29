import { describe, it, expect } from 'vitest';
import { fitLevel, shrunkFactors, nearHoliday, payPhase, HOLIDAY_DATES } from './spendLevel';
import { buildSpendModel, dayWeight, simulateBalance, rng } from './spendModel';
import { fixedFits } from './fixedSpread';
import type { Entry, LedgerData } from './types';

const pad = (n: number) => String(n).padStart(2, '0');
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

describe('fitLevel', () => {
  const ones = (n: number) => Array(n).fill(1);
  it('stays on a flat level and is sure of it', () => {
    const r = rng(1);
    const xs = Array.from({ length: 180 }, () => 20000 * (0.5 + r()));
    const f = fitLevel(xs, ones(180))!;
    expect(f.level).toBeGreaterThan(18500);
    expect(f.level).toBeLessThan(21500);
    expect(f.sd).toBeLessThan(0.15);
  });
  it('moves most of the way after a lasting jump', () => {
    const r = rng(2);
    const xs = Array.from({ length: 210 }, (_, i) => (i < 160 ? 20000 : 34000) * (0.5 + r()));
    expect(fitLevel(xs, ones(210))!.level).toBeGreaterThan(29000);
  });
  it('is less sure with a short record', () => {
    const r = rng(3);
    const xs = Array.from({ length: 300 }, () => 60000 * r() ** 2);
    expect(fitLevel(xs.slice(0, 35), ones(35))!.sd).toBeGreaterThan(fitLevel(xs, ones(300))!.sd);
    expect(fitLevel(xs.slice(0, 20), ones(20))).toBeNull();
  });
});

describe('factors', () => {
  it('pulls a noisy, rarely seen group toward 1', () => {
    const r = rng(4);
    const day = Array.from({ length: 200 }, (_, i) => (i % 50 === 0 ? 30000 : 10000) * (0.2 + 1.6 * r()));
    const few = shrunkFactors(day.slice(0, 60), day.slice(0, 60).map((_, i) => (i % 50 === 0 ? 1 : 0)), 2, Array(60).fill(1), 0.35);
    const many = shrunkFactors(day.map((v, i) => (i % 4 === 0 ? v * 2 : v)), day.map((_, i) => (i % 4 === 0 ? 1 : 0)), 2, Array(200).fill(1), 0.35);
    expect(few[1]).toBeLessThan(2);
    expect(many[1]).toBeGreaterThan(1.3);
  });
  it('knows the run-up to Seollal and Chuseok', () => {
    expect(nearHoliday(new Date(2027, 1, 7))).toBe(true);
    expect(nearHoliday(new Date(2027, 1, 1))).toBe(true);
    expect(nearHoliday(new Date(2027, 1, 8))).toBe(false);
    // 음력 1/1, 8/15와 맞는지 달력으로 되짚는다
    const f = new Intl.DateTimeFormat('en-u-ca-dangi', { month: 'numeric', day: 'numeric', timeZone: 'UTC' });
    for (const h of HOLIDAY_DATES) expect(f.format(new Date(`${h}T00:00:00Z`))).toMatch(/^(1\/1|8\/15)\b/);
  });
  it('counts days since payday across short months', () => {
    expect(payPhase(new Date(2027, 1, 28), 31)).toBe(0);
    expect(payPhase(new Date(2027, 2, 5), 31)).toBe(1);
    expect(payPhase(new Date(2027, 0, 24), 25)).toBe(3);
    expect(payPhase(new Date(2027, 0, 24), 0)).toBe(-1);
  });
});

describe('forecast quality on made-up households', () => {
  // 들쭉날쭉하고 한쪽으로 치우친 소비를 하는 40가구: 80% 범위와 치우침이 크게 어긋나지 않아야 한다
  it('covers about 80% and does not lean low', () => {
    let hit = 0, n = 0, lean = 0;
    for (let s = 1; s <= 40; s++) {
      const r = rng(s * 977);
      const nrm = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
      const hist = [75, 140, 260][s % 3], base = new Date(2026, 9, 5), l: LedgerData = {};
      let lv = 0, sum = 0;
      for (let i = -hist; i < 30; i++) {
        const d = new Date(2026, 9, 5 + i);
        if (d.getDate() === 1) lv = 0.4 * lv + 0.15 * nrm();
        const a = Math.round(30000 * Math.exp(lv) * -Math.log(1 - r()) * (d.getDay() % 6 ? 0.85 : 1.4));
        if (i < 0) l[key(d)] = [{ id: `${i}`, type: 'expense', category: '식비', amount: a }];
        else sum += a;
      }
      const m = buildSpendModel(l, [], [], base);
      const days = Array.from({ length: 30 }, (_, i) => { const d = new Date(2026, 9, 5 + i); return { fixedDelta: 0, weekday: d.getDay(), est: m.daily * dayWeight(m, d), bills: [] }; });
      const sim = simulateBalance(0, days, m, -1e15, { runs: 300, seed: s });
      if (sum >= -sim.p90[29] && sum <= -sim.p10[29]) hit++;
      lean += (-sim.p50[29] - sum) / sum; n++;
    }
    expect(hit / n).toBeGreaterThanOrEqual(0.68);
    expect(hit / n).toBeLessThanOrEqual(0.93);
    expect(Math.abs(lean / n)).toBeLessThan(0.12);
  });
});

describe('fixedFits', () => {
  const today = new Date(2026, 11, 3);
  const e = (amount: number, type: 'income' | 'expense' = 'expense'): Entry[] => [{ id: 'g', type, category: '공과금', name: '관리비', amount, repeat: '매월', day: 20 }];
  const led = (xs: number[], type: 'income' | 'expense' = 'expense') => {
    const l: LedgerData = {};
    xs.forEach((a, i) => { l[key(new Date(2026, 11 - xs.length + i, 20))] = [{ id: `u${i}`, type, category: '공과금', amount: a, memo: '관리비' }]; });
    return l;
  };
  it('measures how much a utility bill moves', () => {
    const f = fixedFits(led([120000, 135000, 118000, 142000, 125000]), e(128000), today).get('g')!;
    expect(f.sd).toBeGreaterThan(0.05);
    expect(f.sd).toBeLessThan(0.2);
    expect(f).toMatchObject({ amount: 128000, moved: false });
  });
  it('moves an entry that is always lower than what is really paid', () => {
    const f = fixedFits(led([120000, 135000, 118000, 142000, 125000]), e(100000), today).get('g')!;
    expect(f).toMatchObject({ amount: 125000, moved: true });
  });
  it('leaves a rent that rose once, and a freshly raised entry, alone', () => {
    expect(fixedFits(led([500000, 500000, 500000, 550000, 550000]), e(550000), today).has('g')).toBe(false);
    expect(fixedFits(led([120000, 135000, 118000]), e(160000), today).get('g')!.amount).toBe(160000);
  });
});
