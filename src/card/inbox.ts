// card/inbox.ts — 받은 명함 우편함. 공개 화면(card.html)이 넣고, 앱이 켜질 때 명함첩으로 옮긴다.
//  같은 주소(출처)라 localStorage를 같이 쓴다. 앱 상태 모듈을 공개 화면에 싣지 않으려고 따로 둔다.
import { cleanShared, type SharedCard } from './model';

export const INBOX_KEY = 'jalsalja_card_inbox';

export function readInbox(): SharedCard[] {
  try {
    const raw = JSON.parse(localStorage.getItem(INBOX_KEY) || '[]');
    return (Array.isArray(raw) ? raw : []).map(cleanShared).filter((c): c is SharedCard => !!c);
  } catch { return []; }
}

export function pushInbox(c: SharedCard): boolean {
  try {
    const list = readInbox();
    list.push(c);
    localStorage.setItem(INBOX_KEY, JSON.stringify(list.slice(-50)));
    return true;
  } catch { return false; }
}

export function clearInbox(): void {
  try { localStorage.removeItem(INBOX_KEY); } catch { /* 저장 불가 */ }
}
