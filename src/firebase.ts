// ════════════════════════════════════════════════════════
// firebase.ts — Firebase 인증 & Firestore (순환참조 없음)
// ════════════════════════════════════════════════════════
import { initializeApp } from 'firebase/app';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, getFirestore, doc, setDoc, getDoc, deleteDoc, onSnapshot, collection, query, where, getDocs, type DocumentReference } from 'firebase/firestore';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged,
  deleteUser,
  reauthenticateWithPopup,
  type User,
} from 'firebase/auth';
import { FIREBASE_CONFIG } from './config';
import { toast, confirmDialog } from './utils';
import { logError } from './errorLog';
import { splitLedger, mergeLedger, daysOf, shardId, shardYear, shardsToWrite, stampOf, type LedgerDays } from './ledgerShards';

const app = initializeApp(FIREBASE_CONFIG);
// 보내지 못한 쓰기를 기기에 남겨 앱을 껐다 켜도 연결되면 마저 올린다 (지원 안 하는 브라우저는 메모리 캐시)
const db = (() => {
  // 켜다가 연달아 멈췄으면(boot-guard.js) 기기 저장 캐시 없이 켠다
  if ((globalThis as { __jlSafe?: boolean }).__jlSafe) return getFirestore(app);
  try { return initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
  catch { return getFirestore(app); }
})();
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

let unsubscribeSnapshot: (() => void) | null = null;

function isInAppBrowser(): boolean {
  return /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line|wv/i.test(navigator.userAgent);
}

function getRef(): DocumentReference | null {
  const user = auth.currentUser;
  if (!user) return null;
  const hCode = localStorage.getItem('cashflow_household');
  if (hCode) return doc(db, 'households', hCode, 'data', 'main');
  return doc(db, 'users', user.uid, 'data', 'main');
}

export async function signInWithGoogle(): Promise<void> {
  const btn = document.querySelector('.btn-google-login') as HTMLElement | null;
  const txt = document.getElementById('google-login-text');

  try {
    if (isInAppBrowser()) {
      void confirmDialog({ title: '기본 브라우저에서 열어 주세요', body: '앱 안의 브라우저에서는 로그인이 잘 되지 않아요. Safari나 기본 브라우저에서 열어 주세요.', cancel: null });
      return;
    }

    btn?.classList.add('is-loading');
    if (txt) txt.innerHTML = '<span class="btn-inline-spinner"></span>로그인 중...';

    try {
      await signInWithPopup(auth, provider);
    } catch (popupErr: unknown) {
      const code = (popupErr as { code?: string })?.code;
      const blocked =
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment';
      if (blocked) {
        await signInWithRedirect(auth, provider);
        return;
      }
      throw popupErr;
    }
  } catch (e: unknown) {
    const code = (e as { code?: string })?.code;
    const message = (e as { message?: string })?.message;
    const msgs: Record<string, string> = {
      'auth/popup-closed-by-user': '로그인 창이 닫혔어요',
      'auth/cancelled-popup-request': '로그인을 취소했어요',
      'auth/unauthorized-domain': '승인되지 않은 도메인이에요',
    };
    toast(msgs[code ?? ''] || `로그인하지 못했어요: ${code || message || '알 수 없는 오류'}`);
    console.error('Google login error:', e);
  } finally {
    btn?.classList.remove('is-loading');
    if (txt) txt.textContent = 'Google로 계속하기';
  }
}

export async function signOutUser(): Promise<void> {
  if (unsubscribeSnapshot) {
    unsubscribeSnapshot();
    unsubscribeSnapshot = null;
  }
  await signOut(auth);
}

// ── 가계부 연도별 나눔 저장 ───────────────────────────
// main 문서에는 올해와 작년 거래만 두고, 더 오래된 해는 같은 컬렉션의 ledger-YYYY 문서에 둔다.
// 규칙은 그대로다: users/{uid}/data/{doc}, households/{code}/data/{doc} 가 이미 같은 권한으로 덮는다.
type ShardBook = {
  known: Record<string, string>;   // 클라우드에 있는 해별 내용 지문
  cache: Record<string, LedgerDays>; // 해별 거래 (마지막으로 읽거나 쓴 것)
  prevYears: Set<string> | null;   // 지난번 저장 때 내 기록에 있던 오래된 해들
  broken: boolean;                 // 연도 문서를 못 읽었으면 나누지 않고 예전처럼 통째로 저장
};
const shardBooks = new Map<string, ShardBook>();
function bookFor(ref: DocumentReference): ShardBook {
  const key = ref.parent.path;
  let b = shardBooks.get(key);
  if (!b) { b = { known: {}, cache: {}, prevYears: null, broken: false }; shardBooks.set(key, b); }
  return b;
}
const shardRef = (ref: DocumentReference, year: string) => doc(ref.parent, shardId(year));
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** main 문서와 연도 문서를 함께 읽어 합친 모양으로 돌려준다. 문서가 하나도 없으면 null */
async function readMerged(ref: DocumentReference): Promise<Record<string, unknown> | null> {
  const book = bookFor(ref);
  const snap = await getDoc(ref);
  try {
    const list = await getDocs(collection(db, ref.parent.path));
    book.known = {};
    book.cache = {};
    for (const d of list.docs) {
      const y = shardYear(d.id);
      if (!y) continue;
      const days = daysOf(d.data());
      book.cache[y] = days;
      book.known[y] = stampOf(days);
    }
    book.broken = false;
  } catch (e) {
    cloudFail('지난 해 거래 불러오기 실패', e);
    book.broken = true;
  }
  const main = snap.exists() ? snap.data() : null;
  const hasShards = Object.values(book.cache).some((d) => Object.keys(d).length);
  if (!main && !hasShards) return null;
  return mergeLedger(main || {}, book.cache);
}

/** 나눠서 쓰기: 바뀐 해 문서를 먼저, main 문서를 마지막에 쓴다 */
async function writeSplit(ref: DocumentReference, data: Record<string, unknown>): Promise<void> {
  const book = bookFor(ref);
  if (book.broken) { await setDoc(ref, data); return; }
  const { main, years } = splitLedger(data, new Date().getFullYear());
  const write = shardsToWrite(years, book.known);
  // 비우기는 내 기록에서 사라진 해만 (다른 기기에서 온 해를 아직 안 받은 경우는 건드리지 않는다)
  const now = new Set(Object.keys(years));
  const empty = book.prevYears ? [...book.prevYears].filter((y) => !now.has(y) && y in book.known) : [];
  await Promise.all([
    ...Object.entries(write).map(([y, days]) => setDoc(shardRef(ref, y), { year: Number(y), days })),
    ...empty.map((y) => setDoc(shardRef(ref, y), { year: Number(y), days: {} })),
  ]);
  for (const [y, days] of Object.entries(write)) { book.cache[y] = days; book.known[y] = stampOf(days); }
  for (const y of empty) { book.cache[y] = {}; book.known[y] = stampOf({}); }
  book.prevYears = now;
  checkSize('ledger', main);
  await setDoc(ref, main);
}

export async function saveToFirebase(data: unknown): Promise<boolean> {
  const ref = getRef();
  if (!ref) return true;
  try {
    await writeSplit(ref, data as Record<string, unknown>);
    return true;
  } catch (e) {
    cloudFail('가계부 저장 실패', e);
    return false;
  }
}

export async function loadFromFirebase(): Promise<unknown> {
  const ref = getRef();
  if (!ref) return null;
  try {
    return await readMerged(ref);
  } catch (e) {
    cloudFail('가계부 불러오기 실패', e);
    return null;
  }
}

export function startSync(callback: (data: unknown) => void): void {
  const ref = getRef();
  if (!ref) return;
  if (unsubscribeSnapshot) unsubscribeSnapshot();
  const book = bookFor(ref);
  let seq = 0;
  unsubscribeSnapshot = onSnapshot(ref, async (snap) => {
    if (!snap.exists()) return;
    const my = ++seq;
    const data = snap.data();
    const stamps = isRecord(data.ledgerStamp) ? (data.ledgerStamp as Record<string, string>) : {};
    // 새 방식으로 저장된 main 이면, 목록에서 빠진 해는 그 기기에서 다 지운 해다
    // (ledgerStamp 가 없는 예전 버전 저장이면 가진 것을 그대로 둔다)
    if (isRecord(data.ledgerStamp)) {
      for (const y of Object.keys(book.cache)) if (!(y in stamps)) { book.cache[y] = {}; book.known[y] = stampOf({}); }
    }
    // 다른 기기가 바꾼 해만 다시 읽는다
    const stale = Object.keys(stamps).filter((y) => stamps[y] !== book.known[y]);
    if (stale.length) {
      try {
        const got = await Promise.all(stale.map((y) => getDoc(shardRef(ref, y))));
        got.forEach((s, i) => {
          const days = daysOf(s.data());
          book.cache[stale[i]] = days;
          book.known[stale[i]] = stampOf(days);
        });
      } catch (e) {
        cloudFail('지난 해 거래 동기화 오류', e);
      }
    }
    if (my !== seq) return; // 더 새로운 변경이 이미 들어왔다
    callback(mergeLedger(data, book.cache));
  });
}

// ── 개인 문서 (건강, 성장) ─────────────────────────────
// 가계 공유 중이어도 건강, 성장 기록은 공유하지 않는다: 항상 본인 문서(users/{uid}/data/{name})에 저장.
// 기존 규칙 match /users/{uid}/data/{doc} 로 본인만 읽고 쓸 수 있다.
export type PersonalDoc = 'health' | 'growth';
function personalRef(name: PersonalDoc): DocumentReference | null {
  const user = auth.currentUser;
  return user ? doc(db, 'users', user.uid, 'data', name) : null;
}

/** 클라우드 오류를 콘솔과 오류 기록(의견 보내기에 붙는다)에 남긴다. 내용 없이 종류와 코드만 */
function cloudFail(what: string, e: unknown) {
  console.warn(`${what}:`, e);
  const code = (e as { code?: string })?.code || (e as Error)?.name || 'error';
  logError(`${what} (${code})`, 'cloud');
}

/** Firestore 문서 한 개는 1MB까지다. 800KB를 넘으면 한 번만 기록해 둔다 */
const SIZE_WARN = 800 * 1024;
const warnedSize = new Set<string>();
function checkSize(name: string, data: unknown) {
  if (warnedSize.has(name)) return;
  const bytes = new TextEncoder().encode(JSON.stringify(data)).length;
  if (bytes < SIZE_WARN) return;
  warnedSize.add(name);
  logError(`${name} 문서가 큼 (${Math.round(bytes / 1024)}KB)`, 'cloud');
}

export async function savePersonalDoc(name: PersonalDoc, data: unknown): Promise<boolean> {
  const ref = personalRef(name);
  if (!ref) return true;
  try {
    checkSize(name, data);
    // Firestore는 undefined 값을 거부하므로 JSON 왕복으로 제거
    await setDoc(ref, JSON.parse(JSON.stringify(data)) as Record<string, unknown>);
    return true;
  } catch (e) {
    cloudFail(`${name} 저장 실패`, e);
    return false;
  }
}

/** 개인 문서 실시간 구독. 콜백의 exists=false면 클라우드에 아직 문서가 없음 */
export function watchPersonalDoc(name: PersonalDoc, cb: (data: unknown, exists: boolean) => void): () => void {
  const ref = personalRef(name);
  if (!ref) return () => {};
  return onSnapshot(ref, (snap) => {
    if (snap.metadata.hasPendingWrites) return; // 내 기기에서 보낸 쓰기의 메아리
    cb(snap.exists() ? snap.data() : null, snap.exists());
  }, (e) => console.warn(`${name} 동기화 오류:`, e));
}

export async function publishSharedGoal(code: string, goalSnapshot: unknown): Promise<boolean> {
  try {
    const user = auth.currentUser;
    await setDoc(doc(db, 'sharedGoals', code.toUpperCase()), {
      ...(goalSnapshot as object),
      publisherUid: user?.uid || '',
      publisherName: user?.displayName || '알 수 없음',
      publishedAt: new Date().toISOString(),
    });
    return true;
  } catch (e) {
    console.warn('공유 목표 저장 실패:', e);
    return false;
  }
}

export async function fetchSharedGoalByCode(code: string): Promise<unknown> {
  try {
    const snap = await getDoc(doc(db, 'sharedGoals', code.toUpperCase()));
    return snap.exists() ? snap.data() : null;
  } catch (e) {
    console.warn('공유 목표 조회 실패:', e);
    return null;
  }
}

export function getCurrentHouseholdCode(): string | null {
  return localStorage.getItem('cashflow_household') || null;
}

export async function createHousehold(stateData: unknown): Promise<string | null> {
  const user = auth.currentUser;
  if (!user) return null;
  const code = Math.random().toString(36).substring(2, 8).toUpperCase();
  try {
    await setDoc(doc(db, 'households', code), {
      ownerId: user.uid,
      ownerName: user.displayName || user.email || '알 수 없음',
      members: [user.uid],
      memberNames: [user.displayName || user.email || '알 수 없음'],
      createdAt: new Date().toISOString(),
    });
    const dataRef = doc(db, 'households', code, 'data', 'main');
    await writeSplit(dataRef, stateData as Record<string, unknown>);
    localStorage.setItem('cashflow_household', code);
    return code;
  } catch (e) {
    console.warn('가계 생성 실패:', e);
    return null;
  }
}

export async function joinHousehold(code: string): Promise<unknown> {
  const user = auth.currentUser;
  if (!user) return null;
  const upper = code.trim().toUpperCase();
  try {
    const metaRef = doc(db, 'households', upper);
    const metaSnap = await getDoc(metaRef);
    if (!metaSnap.exists()) return null;
    const meta = metaSnap.data();
    const members = [...new Set([...meta.members, user.uid])];
    const memberNames = [...new Set([...meta.memberNames, user.displayName || user.email || '알 수 없음'])];
    await setDoc(metaRef, { ...meta, members, memberNames });
    localStorage.setItem('cashflow_household', upper);
    return (await readMerged(doc(db, 'households', upper, 'data', 'main'))) || {};
  } catch (e) {
    console.warn('가계 참여 실패:', e);
    return null;
  }
}

export async function leaveHousehold(): Promise<void> {
  const code = getCurrentHouseholdCode();
  if (!code) return;
  const user = auth.currentUser;
  if (user) {
    try {
      const metaRef = doc(db, 'households', code);
      const metaSnap = await getDoc(metaRef);
      if (metaSnap.exists()) {
        const meta = metaSnap.data();
        const members = meta.members.filter((uid: string) => uid !== user.uid);
        const memberNames = meta.memberNames
          ? meta.memberNames.filter((_: string, i: number) => meta.members[i] !== user.uid)
          : [];
        await setDoc(metaRef, { ...meta, members, memberNames });
      }
    } catch (e) {
      console.warn('가계 나가기 실패:', e);
    }
  }
  localStorage.removeItem('cashflow_household');
}

export async function getHouseholdMeta(): Promise<unknown> {
  const code = getCurrentHouseholdCode();
  if (!code) return null;
  try {
    const snap = await getDoc(doc(db, 'households', code));
    return snap.exists() ? { ...snap.data(), code } : null;
  } catch (_) {
    return null;
  }
}

export async function initAuth(
  onLogin: (user: User) => void,
  onLogout: () => void,
): Promise<void> {
  try {
    const result = await getRedirectResult(auth);
  } catch (e) {
    console.error('redirect 결과 처리 실패:', e);
  }

  onAuthStateChanged(auth, (user) => {
    window.currentUser = user;
    window.firebaseReady = !!user;
    window.saveToFirebase = saveToFirebase;

    if (user) onLogin(user);
    else onLogout();
  });
}

// ── 계정 삭제 (Play 정책: 앱 안에서 계정과 데이터를 지울 수 있어야 함) ──
// 1) 실시간 동기화 중단  2) 가계 공유 정리(마지막 멤버면 공유 데이터까지 삭제)
// 3) 내가 게시한 공유 목표 삭제  4) 개인 문서(가계부, 건강) 삭제  5) 인증 계정 삭제
async function deleteShards(col: ReturnType<typeof collection>): Promise<void> {
  const list = await getDocs(col);
  await Promise.all(list.docs.filter((d) => shardYear(d.id)).map((d) => deleteDoc(d.ref)));
}

export type DeleteAccountResult = 'deleted' | 'cancelled' | 'failed';

export async function deleteAccount(): Promise<DeleteAccountResult> {
  const user = auth.currentUser;
  if (!user) return 'failed';
  if (unsubscribeSnapshot) { unsubscribeSnapshot(); unsubscribeSnapshot = null; }

  try {
    // 최근 로그인 확인을 먼저 받아 두면, 데이터만 지워지고 계정은 남는 상황을 피할 수 있다
    try {
      await reauthenticateWithPopup(user, provider);
    } catch (e) {
      const code = (e as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return 'cancelled';
      // 팝업을 못 띄우는 환경이면 그대로 진행하고, 아래 deleteUser에서 재로그인 요구 시 실패 처리
    }

    const hCode = getCurrentHouseholdCode();
    if (hCode) {
      const metaRef = doc(db, 'households', hCode);
      const metaSnap = await getDoc(metaRef);
      if (metaSnap.exists()) {
        const members: string[] = metaSnap.data().members || [];
        if (members.length <= 1 && members.includes(user.uid)) {
          await deleteShards(collection(db, 'households', hCode, 'data'));
          await deleteDoc(doc(db, 'households', hCode, 'data', 'main'));
          await deleteDoc(metaRef);
        } else {
          await leaveHousehold();
        }
      }
    }

    const goals = await getDocs(query(collection(db, 'sharedGoals'), where('publisherUid', '==', user.uid)));
    await Promise.all(goals.docs.map((d) => deleteDoc(d.ref)));

    await deleteShards(collection(db, 'users', user.uid, 'data'));
    await deleteDoc(doc(db, 'users', user.uid, 'data', 'main'));
    await deleteDoc(doc(db, 'users', user.uid, 'data', 'health'));
    await deleteDoc(doc(db, 'users', user.uid, 'data', 'growth'));

    await deleteUser(user);
    try { localStorage.clear(); } catch { /* 저장소 접근 불가 */ }
    return 'deleted';
  } catch (e) {
    console.warn('계정 삭제 실패:', e);
    return 'failed';
  }
}
