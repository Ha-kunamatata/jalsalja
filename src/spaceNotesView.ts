/**
 * 공간별 알림(spaceNotes.ts)을 적어 두고, 때가 된 것은 앱을 연 김에 바로 보낸다.
 * 설정 탭에서 건강, 공부 알림을 따로 끌 수 있다. 자금 알림은 기존 알림 권한을 따른다.
 */
import { state } from './state';
import { getHealth } from './health/store';
import { getGrowth } from './growth';
import { fmtShort, dateKey, showBadge } from './utils';
import { moneyNotes, healthNotes, growthNotes, addDay } from './spaceNotes';

const PREF_KEY = 'jalsalja_space_notes';
const SENT_KEY = 'jalsalja_space_notes_sent';
export interface SpaceNotePrefs { health: boolean; growth: boolean }

const readJson = <T>(k: string, fb: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : fb; } catch { return fb; } };
const writeJson = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장소 없음 */ } };

export function spaceNotePrefs(): SpaceNotePrefs {
  const p = readJson<Partial<SpaceNotePrefs> | null>(PREF_KEY, null) || {};
  return { health: p.health !== false, growth: p.growth !== false };
}

const granted = () => typeof Notification !== 'undefined' && Notification.permission === 'granted';
const safe = <T>(f: () => T, fb: T): T => { try { return f(); } catch { return fb; } };

let running = false;
export async function refreshSpaceNotes(): Promise<void> {
  if (running || !granted()) return;
  running = true;
  try {
    const S = await import('./notifySchedule');
    const today = dateKey(new Date());
    const p = spaceNotePrefs();
    const groups: [string, ReturnType<typeof moneyNotes>][] = [
      ['money2', safe(() => moneyNotes({ assets: state.assets || [], cards: state.cards || [], entries: state.entries || [], ledger: state.ledgerData || {} }, today, fmtShort), [])],
      ['health', p.health ? safe(() => healthNotes(getHealth(), today), []) : []],
      ['growth', p.growth ? safe(() => growthNotes(getGrowth(), today), []) : []],
    ];
    const sentHere = readJson<Record<string, string>>(SENT_KEY, {});
    const now = new Date();
    for (const [group, items] of groups) {
      await S.saveSchedule(items, group);
      for (const n of items) {
        if (!S.isDue(n, now, sentHere) || (await S.wasSent(n.key))) continue;
        sentHere[n.key] = today;
        await S.showNote(n.key, n.title, n.body, n.url);
      }
    }
    const cut = addDay(today, -60);
    writeJson(SENT_KEY, Object.fromEntries(Object.entries(sentHere).filter(([, v]) => v >= cut)));
  } catch { /* 알림은 없어도 앱은 돈다 */ } finally { running = false; }
}

let timer: ReturnType<typeof setTimeout> | null = null;
/** 기록이 바뀔 때 부른다. 몇 초 모았다가 한 번만 다시 적는다 */
export function scheduleSpaceNotes(): void {
  if (!granted() || timer) return;
  timer = setTimeout(() => { timer = null; void refreshSpaceNotes(); }, 4000);
}

// ── 설정 탭 ──
const $ = (id: string) => document.getElementById(id);

export function paintSpaceNoteSettings(): void {
  const p = spaceNotePrefs();
  const usable = granted();
  for (const k of ['health', 'growth'] as const) {
    const sw = $(`space-note-${k}`) as HTMLButtonElement | null;
    if (!sw) continue;
    sw.disabled = !usable;
    sw.setAttribute('aria-checked', String(usable && p[k]));
  }
  const sub = $('space-note-sub');
  if (sub) sub.textContent = usable ? '건강은 병원 가기 전날과 덜 챙긴 영양제, 공부는 시험 7일 전과 전날, 밀린 복습 카드를 알려 드려요' : '위에서 알림을 켜면 쓸 수 있어요';
}

let bound = false;
export function initSpaceNoteSettings(): void {
  if (bound) return;
  bound = true;
  for (const k of ['health', 'growth'] as const) {
    $(`space-note-${k}`)?.addEventListener('click', (e) => {
      if ((e.currentTarget as HTMLButtonElement).disabled) return;
      const p = spaceNotePrefs();
      p[k] = !p[k];
      writeJson(PREF_KEY, p);
      paintSpaceNoteSettings();
      void refreshSpaceNotes();
      showBadge(`${k === 'health' ? '건강' : '공부'} 알림을 ${p[k] ? '켰어요' : '껐어요'}`);
    });
  }
  paintSpaceNoteSettings();
}
