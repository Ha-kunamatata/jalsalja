// ════════════════════════════════════════════════════════
// feedback.ts — 의견 보내기 (테스트하는 지인이 불편, 오류, 바라는 점을 보낸다)
//  서버 없이 메일 앱을 연다: 받는 주소는 개인정보처리방침의 문의 주소와 같다.
//  기기 정보(버전, 화면 크기, 테마, 지금 화면)는 이용자가 켜 둔 경우에만 본문 끝에 붙는다.
//  가계부 금액이나 기록 내용은 붙이지 않는다.
// ════════════════════════════════════════════════════════
import { openSheet, closeSheet, toast, escapeHtml as esc } from './utils';
import { icon } from './money/icons';
import { recentErrors, errorsText } from './errorLog';

export const FEEDBACK_TO = 'hhhhhy96@naver.com';
const SHEET = 'feedback-sheet';
/** 쓰던 의견 (보내면 비운다) */
let draft = '';
const KINDS = [
  { key: 'bug', label: '오류가 있어요' },
  { key: 'hard', label: '쓰기 불편해요' },
  { key: 'idea', label: '이런 게 있으면' },
  { key: 'good', label: '좋았어요' },
] as const;
type Kind = (typeof KINDS)[number]['key'];

export const appBuild = (): string => (typeof __APP_BUILD__ === 'string' ? __APP_BUILD__ : 'dev');

/** 지금 화면 이름 (어디서 생긴 일인지) */
function whereNow(): string {
  const b = document.body.classList;
  if (b.contains('at-profile')) return '프로필';
  if (b.contains('at-hub')) return '홈';
  const space = b.contains('space-growth') ? '성장' : b.contains('space-health') ? '건강' : '자금';
  const page = document.querySelector('.page.active')?.id?.replace(/^page-/, '') || '';
  return page ? `${space} (${page})` : space;
}

function inApp(): string {
  if (document.referrer.startsWith('android-app://')) return '안드로이드 앱';
  if (matchMedia('(display-mode: standalone)').matches) return '설치한 웹앱';
  return '브라우저';
}

/** 메일 본문 끝에 붙는 기기 정보 (순수하게 문자열만 만든다) */
export function deviceInfo(o: { build: string; where: string; app: string; ua: string; w: number; h: number; theme: string }): string {
  return [
    '----',
    `버전: ${o.build}`,
    `화면: ${o.where}`,
    `실행: ${o.app}`,
    `크기: ${o.w}x${o.h}, 테마 ${o.theme}`,
    `기기: ${o.ua}`,
  ].join('\n');
}

export function feedbackMailto(kind: string, text: string, info: string): string {
  const label = KINDS.find((k) => k.key === kind)?.label || '의견';
  const subject = `[잘살자 의견] ${label}`;
  const body = `${text.trim()}\n\n${info}`.trim();
  return `mailto:${FEEDBACK_TO}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

let kind: Kind = 'bug';

function ensure() {
  if (document.getElementById(SHEET)) return;
  const el = document.createElement('div');
  el.className = 'sheet-overlay imp-overlay cd-overlay';
  el.id = SHEET;
  el.innerHTML = `
    <div class="sheet-panel imp-panel cd-panel fb-panel" role="dialog" aria-modal="true" aria-labelledby="fb-t">
      <div class="sheet-handle"></div>
      <header class="imp-head">
        <span></span>
        <h2 id="fb-t">의견 보내기</h2>
        <button type="button" class="imp-icon-btn" data-fb="close" aria-label="닫기">${icon('close', 20)}</button>
      </header>
      <div class="imp-body cd-body" id="fb-body"></div>
      <footer class="cd-foot"><button type="button" class="cd-btn primary" data-fb="send">메일로 보내기</button></footer>
    </div>`;
  document.body.appendChild(el);
  el.addEventListener('click', (e) => {
    if (e.target === el) { closeSheet(SHEET); return; }
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-fb]');
    if (!b) return;
    if (b.dataset.fb === 'close') closeSheet(SHEET);
    if (b.dataset.fb === 'send') send();
  });
  el.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.name === 'fb-kind') kind = t.value as Kind;
  });
}

function paint() {
  const body = document.getElementById('fb-body');
  if (!body) return;
  const errs = recentErrors().length;
  body.innerHTML = `
    <p class="fb-lead">불편한 점이나 바라는 점을 알려 주세요. 짧게 적어도 큰 도움이 돼요.</p>
    <div class="cd-spaces fb-kinds" role="radiogroup" aria-label="의견 종류">${KINDS.map((k) =>
      `<label class="cd-chip"><input type="radio" name="fb-kind" value="${k.key}"${k.key === kind ? ' checked' : ''}><span>${k.label}</span></label>`).join('')}</div>
    <label class="cd-f"><span>내용</span><textarea id="fb-text" rows="6" maxlength="1500" placeholder="어떤 화면에서 무엇을 했을 때 어떻게 됐는지 적어 주세요. 캡처는 메일 앱에서 붙이면 돼요.">${esc(draft)}</textarea></label>
    <label class="cd-tg fb-info"><input type="checkbox" id="fb-info" checked><span class="cd-tg-ui" aria-hidden="true"></span><span class="cd-tg-tx">${errs ? `버전, 기기 정보, 최근 오류 ${errs}개 같이 보내기` : '버전과 기기 정보 같이 보내기'}</span></label>
    <p class="cd-note">메일 앱이 열려요. 가계부 금액이나 기록 내용은 붙지 않아요.</p>`;
  // 시트를 닫았다 열어도 쓰던 글이 남게
  body.querySelector('#fb-text')?.addEventListener('input', (e) => { draft = (e.target as HTMLTextAreaElement).value; });
}

function send() {
  const text = (document.getElementById('fb-text') as HTMLTextAreaElement | null)?.value || '';
  if (!text.trim()) {
    toast('내용을 한 줄이라도 적어 주세요');
    document.getElementById('fb-text')?.focus();
    return;
  }
  const withInfo = (document.getElementById('fb-info') as HTMLInputElement | null)?.checked;
  const info = withInfo
    ? deviceInfo({ build: appBuild(), where: whereNow(), app: inApp(), ua: navigator.userAgent, w: innerWidth, h: innerHeight, theme: document.body.dataset.theme || '' })
    : `----\n버전: ${appBuild()}`;
  const errs = withInfo ? errorsText(recentErrors()) : '';
  location.href = feedbackMailto(kind, text, errs ? `${info}\n${errs}` : info);
  draft = '';
  setTimeout(() => {
    closeSheet(SHEET);
    toast(`메일 앱에서 보내기를 눌러야 전달돼요. 메일 앱이 없으면 ${FEEDBACK_TO}로 보내 주세요`);
  }, 600);
}

export function openFeedback(k: Kind = 'bug') {
  ensure();
  kind = k;
  paint();
  openSheet(SHEET);
}
