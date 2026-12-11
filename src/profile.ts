// ════════════════════════════════════════════════════════
// profile.ts — 프로필 탭 (하단 맨 오른쪽)
//  위에서부터 프로필 카드(이름, 한 줄 소개, 태그), 나의 기록(세 공간), 메뉴(설정, 로그아웃).
//  "내 명함"은 밖으로 보내는 전자명함이다 (src/card/: 데이터, 링크, QR, NFC, 받은 명함첩).
//  계산은 profileStats.ts, 이름과 사진은 설정 화면의 계정 카드에서 읽는다 (로그인, 둘러보기 모두 채워짐).
// ════════════════════════════════════════════════════════
import './styles/profile.css';
import { state, save } from './state';
import { getGrowth } from './growth';
import { getHealth } from './health/store';
import * as D from './health/date';
import { profileStats, cleanProfile, type ProfileFact } from './profileStats';
import { registerProfile, setSpace, showSpaceIntro, type Space } from './space';
import { seal } from './seal';
import { icon } from './money/icons';
import { escapeHtml as esc, toast } from './utils';
import { initCardUI, hasCard, sharedNow, openCardEditor, openCardShare, openCardBook, drainInbox } from './card/ui';
import { cardFace } from './card/face';
import { openFeedback, appBuild } from './feedback';
import { openWhatsNew, NOTES, noteDate } from './whatsNew';

const $ = (id: string) => document.getElementById(id);
const safe = <T>(fn: () => T, fallback: T): T => { try { return fn(); } catch { return fallback; } };
let editing = false;

const SPACES: { key: Space; name: string; empty: string }[] = [
  { key: 'growth', name: '성장', empty: '공부나 독서를 적으면 여기에 쌓여요' },
  { key: 'money', name: '자금', empty: '가계부를 쓰면 여기에 쌓여요' },
  { key: 'health', name: '건강', empty: '운동이나 체중을 적으면 여기에 쌓여요' },
];

/** 설정 화면 계정 카드에 채워진 이름, 이메일, 사진 */
function account() {
  const name = $('settings-profile-name')?.textContent?.trim() || '사용자';
  const email = $('settings-profile-email')?.textContent?.trim() || '';
  const img = $('settings-profile-avatar')?.querySelector('img')?.getAttribute('src') || '';
  return { name, email: email === '-' ? '' : email, img };
}

function avatar(name: string, img: string, cls: string) {
  return img
    ? `<span class="${cls}"><img src="${esc(img)}" alt="" referrerpolicy="no-referrer"></span>`
    : `<span class="${cls}">${esc((name || '?').slice(0, 1).toUpperCase())}</span>`;
}

function facts(list: ProfileFact[]) {
  return `<span class="pf-facts">${list.map((f) => `<span class="pf-fact"><b>${esc(f.value)}</b><small>${esc(f.label)}</small></span>`).join('')}</span>`;
}

function card() {
  const a = account();
  const p = state.profile || { nick: '', bio: '', tags: [] };
  const name = p.nick || a.name;
  if (editing) {
    return `<section class="pf-card pf-card-edit" aria-label="프로필 고치기">
      <form class="pf-form" id="pf-form">
        <label>부를 이름<input name="nick" maxlength="20" value="${esc(p.nick)}" placeholder="${esc(a.name)}" autocomplete="nickname"></label>
        <label>한 줄 소개<input name="bio" maxlength="60" value="${esc(p.bio)}" placeholder="예: 매일 조금씩 나아지는 중" autocomplete="off"></label>
        <label>관심사 <small>쉼표로 나눠 5개까지</small><input name="tags" maxlength="80" value="${esc(p.tags.join(', '))}" placeholder="예: 자격증, 러닝, 재테크" autocomplete="off"></label>
        <div class="pf-form-btns"><button type="button" class="pf-btn" data-pf="cancel">취소</button><button class="pf-btn primary">저장</button></div>
      </form>
    </section>`;
  }
  return `<section class="pf-card" aria-label="내 프로필">
    <div class="pf-card-top">
      ${avatar(name, a.img, 'pf-avatar')}
      <div class="pf-id"><b>${esc(name)}</b>${a.email ? `<small>${esc(a.email)}</small>` : ''}</div>
      <button type="button" class="pf-edit" data-pf="edit" aria-label="프로필 고치기"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>편집</button>
    </div>
    ${p.bio ? `<p class="pf-bio">${esc(p.bio)}</p>` : `<button type="button" class="pf-bio empty" data-pf="edit">한 줄 소개를 적어 보세요</button>`}
    ${p.tags.length ? `<div class="pf-tags">${p.tags.map((t) => `<span>#${esc(t)}</span>`).join('')}</div>` : ''}
    <div class="pf-seals" aria-hidden="true">${SPACES.map((s) => seal(s.key, { size: 's', solid: true })).join('')}</div>
  </section>`;
}

function stats() {
  const today = D.today();
  return profileStats({
    today,
    growth: safe(getGrowth, null),
    health: safe(getHealth, null),
    ledger: state.ledgerData || {},
    goals: state.goals || [],
    noSpendDays: (state as { noSpendDays?: string[] }).noSpendDays || [],
  });
}

/** 명함에 넣을 것: 이름과 소개가 비었을 때 쓸 프로필 값, 사진, 기록 (체중은 밖으로 내보내지 않는다) */
function cardExtras() {
  const a = account();
  const p = state.profile || { nick: '', bio: '', tags: [] };
  const st = stats();
  return { fallbackName: p.nick || a.name, fallbackTagline: p.bio, photo: a.img, email: a.email, facts: { growth: st.growth, money: st.money, health: st.health.filter((f) => !f.label.includes('체중')) } };
}

function cardSection() {
  const n = (state.cardBook || []).length;
  const book = `<button type="button" class="pf-mi pf-book" data-pf="book"><span class="pf-mi-ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 9h4M7 13h6M15.5 9.5h2"/></svg></span><span>받은 명함</span><small>${n ? `${n}장` : '아직 없어요'}</small>${icon('chev', 16)}</button>`;
  if (!hasCard()) {
    return `<section class="pf-sec" aria-labelledby="pf-card-h">
      <h2 class="pf-h" id="pf-card-h">내 명함</h2>
      <button type="button" class="pf-cta" data-pf="card-new">
        <span class="pf-cta-mock" aria-hidden="true"><i></i><i></i><i></i></span>
        <span class="pf-cta-tx"><b>전자명함 만들기</b><small>QR, 링크, NFC 태그로 주고받는 명함이에요. 소개와 포트폴리오도 붙일 수 있어요.</small></span>
      </button>
      <div class="pf-menu pf-menu-1">${book}</div>
    </section>`;
  }
  return `<section class="pf-sec" aria-labelledby="pf-card-h">
    <h2 class="pf-h" id="pf-card-h">내 명함</h2>
    <div class="pf-ecard">${cardFace(sharedNow(), { preview: true })}</div>
    <div class="pf-ecard-btns">
      <button type="button" class="pf-btn primary" data-pf="card-share"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3M21 14v.01M14 21h3M21 17v4"/></svg>명함 보내기</button>
      <button type="button" class="pf-btn" data-pf="card-edit">고치기</button>
    </div>
    <div class="pf-menu pf-menu-1">${book}</div>
  </section>`;
}

export function renderProfile() {
  const root = $('profile-root');
  if (!root) return;
  const st = stats();
  const since = st.since
    ? `<p class="pf-since"><b>${st.days.toLocaleString('ko-KR')}일째</b> 잘살자와 함께하고 있어요<small>${Number(st.since.slice(0, 4))}년 ${Number(st.since.slice(5, 7))}월 ${Number(st.since.slice(8, 10))}일 첫 기록</small></p>`
    : `<p class="pf-since">첫 기록을 남기면 여기서 함께한 날을 세요</p>`;

  root.innerHTML = `
    ${card()}
    ${since}
    ${cardSection()}
    <section class="pf-sec" aria-labelledby="pf-rec-h">
      <h2 class="pf-h" id="pf-rec-h">나의 기록</h2>
      <div class="pf-rows">${SPACES.map((s) => {
        const list = st[s.key];
        return `<button type="button" class="pf-row sp-${s.key}" data-pf-go="${s.key}" aria-label="${s.name}으로 가기">
          ${seal(s.key, { size: 'm', solid: true, cls: 'pf-row-seal' })}
          <span class="pf-row-body"><b>${s.name}</b>${list.length ? facts(list) : `<small class="pf-empty">${s.empty}</small>`}</span>
          <span class="pf-chev" aria-hidden="true">${icon('chev', 16)}</span>
        </button>`;
      }).join('')}</div>
    </section>
    <section class="pf-sec" aria-label="메뉴">
      <div class="pf-menu">
        <button type="button" class="pf-mi" data-pf="feedback"><span class="pf-mi-ic">${icon('message', 18)}</span><span>의견 보내기</span><small>오류, 불편한 점, 바라는 점</small>${icon('chev', 16)}</button>
        <button type="button" class="pf-mi" data-pf="whatsnew"><span class="pf-mi-ic">${icon('sparkle', 18)}</span><span>새로 바뀐 점</span><small>${NOTES[0] ? esc(noteDate(NOTES[0].id)) : ''}</small>${icon('chev', 16)}</button>
        <button type="button" class="pf-mi" data-pf="settings"><span class="pf-mi-ic">${icon('palette', 18)}</span><span>설정</span><small>테마, 알림, 백업, 앱 잠금</small>${icon('chev', 16)}</button>
        <a class="pf-mi" href="/privacy.html" target="_blank" rel="noopener"><span class="pf-mi-ic">${icon('shield', 18)}</span><span>개인정보처리방침</span><small></small>${icon('chev', 16)}</a>
        <button type="button" class="pf-mi danger" data-pf="signout"><span class="pf-mi-ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/></svg></span><span>${document.documentElement.classList.contains('is-demo') ? '둘러보기 끝내기' : '로그아웃'}</span><small></small></button>
      </div>
      <p class="pf-ver">잘살자 ${esc(appBuild().split(' ')[0])}</p>
    </section>`;
}

function saveForm(form: HTMLFormElement) {
  const fd = new FormData(form);
  state.profile = cleanProfile({ nick: fd.get('nick'), bio: fd.get('bio'), tags: fd.get('tags') });
  save();
  editing = false;
  renderProfile();
  toast('프로필을 저장했어요');
}

let bound = false;
export function initProfile() {
  if (bound) return;
  bound = true;
  initCardUI({ extras: cardExtras, onChange: () => renderProfile() });
  registerProfile({
    enter: () => {
      editing = false;
      const n = drainInbox();
      renderProfile();
      if (n) toast(`받은 명함 ${n}장을 명함첩에 담았어요`);
    },
  });
  const root = $('profile-root');
  root?.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const go = t.closest<HTMLElement>('[data-pf-go]');
    if (go) { const s = go.dataset.pfGo as Space; setSpace(s); showSpaceIntro(s); return; }
    const b = t.closest<HTMLElement>('[data-pf]');
    if (!b) return;
    switch (b.dataset.pf) {
      case 'edit':
        editing = true;
        renderProfile();
        ($('pf-form')?.querySelector('input') as HTMLInputElement | null)?.focus();
        break;
      case 'cancel': editing = false; renderProfile(); break;
      case 'card-new': case 'card-edit': openCardEditor(); break;
      case 'card-share': openCardShare(); break;
      case 'book': openCardBook(); break;
      case 'feedback': openFeedback(); break;
      case 'whatsnew': openWhatsNew(); break;
      case 'settings': (window as unknown as { _nav?: (p: string) => void })._nav?.('settings'); break;
      case 'signout': $('btn-settings-signout')?.click(); break;
    }
  });
  root?.addEventListener('submit', (e) => {
    const form = (e.target as HTMLElement).closest<HTMLFormElement>('#pf-form');
    if (!form) return;
    e.preventDefault();
    saveForm(form);
  });
}
