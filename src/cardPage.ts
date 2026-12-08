// ════════════════════════════════════════════════════════
// cardPage.ts — 받는 사람이 여는 명함 화면 (card.html, 로그인 없이 열린다)
//  링크 '#' 뒤에 든 명함을 그린다. 앱 상태, Firebase는 싣지 않는다.
//  할 수 있는 것: 연락처 저장(.vcf), 잘살자 명함첩에 담기(이 폰에 잘살자를 쓰면), 내 명함 만들기.
// ════════════════════════════════════════════════════════
import './styles/theme.css';
import './styles/seal.css';
import './styles/card.css';
import { decodeCardAny } from './card/codec';
import { cardFace } from './card/face';
import { downloadVcard } from './card/share';
import { pushInbox } from './card/inbox';
import { STORAGE_KEY } from './config';

const THEMES = ['warm', 'clean', 'dark'];
function applyTheme() {
  let t = '';
  try { t = localStorage.getItem('jalsalja_theme') || ''; } catch { /* 저장 불가 */ }
  if (!THEMES.includes(t)) t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'warm';
  document.body.dataset.theme = t;
  const bg = getComputedStyle(document.body).getPropertyValue('--c-bg').trim();
  if (bg) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
}

/** 이 폰에서 잘살자를 쓰고 있는지 (명함첩에 담을 수 있는지) */
function hasApp(): boolean {
  try { return !!localStorage.getItem(STORAGE_KEY); } catch { return false; }
}

async function render() {
  const root = document.getElementById('card-root');
  if (!root) return;
  const card = await decodeCardAny(location.hash);
  if (!card) {
    document.title = '명함 | 잘살자';
    root.innerHTML = `<section class="cp-empty">
      <img src="/icon.svg" width="64" height="64" alt="">
      <h1>명함을 열 수 없어요</h1>
      <p>링크가 잘렸거나 바뀐 것 같아요. 보낸 사람에게 다시 받아 주세요.</p>
      <a class="cp-btn primary" href="/">잘살자 둘러보기</a>
    </section>`;
    return;
  }
  document.title = `${card.name} | 잘살자 명함`;
  const app = hasApp();
  root.innerHTML = `
    ${cardFace(card)}
    <div class="cp-actions">
      <button type="button" class="cp-btn primary" data-act="vcf">연락처에 저장</button>
      ${app ? `<button type="button" class="cp-btn" data-act="keep">잘살자 명함첩에 담기</button>` : ''}
    </div>
    <footer class="cp-foot">
      <a href="/" class="cp-brand"><img src="/icon.svg" width="22" height="22" alt="">잘살자 명함</a>
      <span>${app ? '' : '나도 이런 명함을 만들 수 있어요. '}이 명함은 링크 안에만 들어 있고 서버에 저장되지 않아요.</span>
    </footer>`;
  root.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'vcf') downloadVcard(card);
    if (b.dataset.act === 'keep') {
      if (!pushInbox(card)) { b.textContent = '담지 못했어요'; return; }
      b.outerHTML = `<a class="cp-btn" href="/?action=card-book">명함첩 열기</a>`;
    }
  };
}

applyTheme();
void render();
window.addEventListener('hashchange', () => { void render(); });
