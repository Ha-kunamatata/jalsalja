// ════════════════════════════════════════════════════════
// card/ui.ts — 프로필 탭의 전자명함 시트 세 개
//  card-edit-sheet: 명함 고치기 (앞면, 링크, 블록) + 바로 보이는 미리보기
//  card-share-sheet: 명함 보내기 (QR, 링크, 연락처 파일, NFC 태그)
//  card-book-sheet: 받은 명함첩
//  시트는 utils의 openSheet를 써서 뒤로가기로 닫힌다.
// ════════════════════════════════════════════════════════
import '../styles/card.css';
import '../styles/cardui.css';
import { state, save } from '../state';
import { openSheet, closeSheet, toast, confirmDialog, escapeHtml as esc } from '../utils';
import { icon } from '../money/icons';
import {
  BLOCK_TYPES, BLOCK_ORDER, LINK_KINDS, CARD_ACCENTS, MAX_LINKS, cleanCard, newBlock, canAddBlock, toShared, addToBook,
  type CardData, type CardBlock, type BlockType, type LinkKind, type ShareExtras, type SavedCard, type CardAccent,
} from './model';
import { cardFace, cardIcon, prettyUrl } from './face';
import { cardUrlZip, fitInfo } from './codec';
import { qrSvg, nfcSupported, writeNfcTag, nfcErrorText, shareLink, downloadVcard, copyText } from './share';
import { readInbox, clearInbox } from './inbox';

const EDIT = 'card-edit-sheet';
const SHARE = 'card-share-sheet';
const BOOK = 'card-book-sheet';
const $ = (id: string) => document.getElementById(id);

let getExtras: () => ShareExtras = () => ({});
let onChange: () => void = () => {};
let draft: CardData | null = null;
let nfcAbort: AbortController | null = null;
let bookOpen: string | null = null;
let bookQuery = '';

const ACCENT_NAME: Record<CardAccent, string> = { ink: '먹색', growth: '남색', money: '호박색', health: '산호색' };
const SPACE_NAME = { growth: '성장', money: '자금', health: '건강' } as const;

export function hasCard(): boolean {
  return (state.card?.updatedAt || 0) > 0;
}

/** 지금 명함을 밖으로 나가는 모양으로 */
export function sharedNow(card: CardData = state.card) {
  return toShared(card, getExtras());
}

// ── 시트 틀 ──
function ensure(id: string, title: string, bodyId: string, foot = '') {
  if ($(id)) return;
  const el = document.createElement('div');
  el.className = 'sheet-overlay imp-overlay cd-overlay';
  el.id = id;
  el.innerHTML = `
    <div class="sheet-panel imp-panel cd-panel" role="dialog" aria-modal="true" aria-labelledby="${id}-t">
      <div class="sheet-handle"></div>
      <header class="imp-head">
        <span class="cd-head-l" id="${id}-l"></span>
        <h2 id="${id}-t">${title}</h2>
        <button type="button" class="imp-icon-btn" data-cd="close" aria-label="닫기">${icon('close', 20)}</button>
      </header>
      <div class="imp-body cd-body" id="${bodyId}"></div>
      ${foot}
    </div>`;
  document.body.appendChild(el);
  el.addEventListener('click', (e) => {
    if (e.target === el) { closeSheet(id); return; }
    onSheetClick(id, e);
  });
  el.addEventListener('input', (e) => onSheetInput(id, e));
  el.addEventListener('change', (e) => onSheetInput(id, e));
}

function onSheetClick(id: string, e: Event) {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-cd]');
  if (!b) return;
  const act = b.dataset.cd || '';
  if (act === 'close') { closeSheet(id); return; }
  if (id === EDIT) editAction(act, b);
  else if (id === SHARE) shareAction(act, b);
  else if (id === BOOK) bookAction(act, b);
}

function onSheetInput(id: string, e: Event) {
  if (id === EDIT) { readForm(); paintPreview(); return; }
  if (id === BOOK) {
    const t = e.target as HTMLInputElement;
    if (t.id === 'cd-book-q') { bookQuery = t.value; paintBookList(); }
    if (t.dataset.memo && e.type === 'change') {
      const s = state.cardBook.find((x) => x.id === t.dataset.memo);
      if (s) { s.memo = t.value.replace(/\s+/g, ' ').trim().slice(0, 80); save(); }
    }
  }
}

// ════════════════════════════════════════════════════════
// 고치기
// ════════════════════════════════════════════════════════
export function openCardEditor() {
  ensure(EDIT, '명함 고치기', 'cd-edit-body', `<footer class="cd-foot"><button type="button" class="cd-btn primary" data-cd="save">저장</button></footer>`);
  const x = getExtras();
  draft = cleanCard(JSON.parse(JSON.stringify(state.card)));
  if (!hasCard()) {
    // 처음: 프로필과 계정에 있는 것으로 채워 둔다
    draft.name = (x.fallbackName || '').slice(0, 20);
    draft.tagline = (x.fallbackTagline || '').slice(0, 60);
    if (x.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.email)) draft.email = x.email;
    draft.blocks = [newBlock('intro'), newBlock('records')];
  }
  paintEditor();
  openSheet(EDIT);
}

const field = (label: string, name: string, value: string, o: { ph?: string; max?: number; type?: string; mode?: string; ac?: string } = {}) =>
  `<label class="cd-f"><span>${label}</span><input name="${name}" value="${esc(value)}" maxlength="${o.max || 40}"${o.type ? ` type="${o.type}"` : ''}${o.mode ? ` inputmode="${o.mode}"` : ''} autocomplete="${o.ac || 'off'}" placeholder="${esc(o.ph || '')}"></label>`;

const toggle = (name: string, on: boolean, label: string) =>
  `<label class="cd-tg"><input type="checkbox" name="${name}"${on ? ' checked' : ''}><span class="cd-tg-ui" aria-hidden="true"></span><span class="cd-tg-tx">${label}</span></label>`;

function linkRow(l: { kind: LinkKind; url: string }, i: number) {
  return `<div class="cd-link" data-li="${i}">
    <span class="cd-link-ic" aria-hidden="true">${cardIcon(l.kind in LINK_KINDS ? (l.kind as never) : 'web', 18)}</span>
    <select name="lk-kind" aria-label="링크 종류">${(Object.keys(LINK_KINDS) as LinkKind[]).map((k) => `<option value="${k}"${k === l.kind ? ' selected' : ''}>${LINK_KINDS[k]}</option>`).join('')}</select>
    <input name="lk-url" value="${esc(l.url)}" maxlength="300" inputmode="url" autocomplete="off" placeholder="주소 (예: instagram.com/아이디)" aria-label="링크 주소">
    <button type="button" class="cd-x" data-cd="link-del" data-i="${i}" aria-label="링크 빼기">${icon('close', 16)}</button>
  </div>`;
}

function itemRow(b: CardBlock, it: { title: string; sub: string; url: string }, i: number) {
  const portfolio = b.type === 'portfolio';
  return `<div class="cd-item" data-ii="${i}">
    <div class="cd-item-f">
      <input name="it-title" value="${esc(it.title)}" maxlength="40" autocomplete="off" placeholder="${portfolio ? '제목 (예: 앱 잘살자 기획, 개발)' : '이름 (예: 내 블로그 글)'}" aria-label="제목">
      ${portfolio ? `<input name="it-sub" value="${esc(it.sub)}" maxlength="80" autocomplete="off" placeholder="한 줄 설명 (기간, 역할, 결과)" aria-label="설명">` : ''}
      <input name="it-url" value="${esc(it.url)}" maxlength="300" inputmode="url" autocomplete="off" placeholder="링크 (없어도 돼요)" aria-label="링크">
    </div>
    <button type="button" class="cd-x" data-cd="item-del" data-b="${b.id}" data-i="${i}" aria-label="항목 빼기">${icon('close', 16)}</button>
  </div>`;
}

function blockBody(b: CardBlock) {
  const meta = BLOCK_TYPES[b.type];
  if (b.type === 'intro') {
    return `<textarea name="body" maxlength="300" rows="4" placeholder="하는 일, 관심사, 함께하고 싶은 일을 적어 보세요">${esc(b.body)}</textarea>`;
  }
  if (b.type === 'records') {
    const facts = getExtras().facts || {};
    return `<div class="cd-spaces">${(['growth', 'money', 'health'] as const).map((s) => {
      const n = facts[s]?.length || 0;
      return `<label class="cd-chip sp-${s}"><input type="checkbox" name="space" value="${s}"${b.spaces.includes(s) ? ' checked' : ''}><span>${SPACE_NAME[s]}${n ? '' : ' (아직 없음)'}</span></label>`;
    }).join('')}</div>
    <p class="cd-note">보낼 때의 기록이 명함에 담겨요. 금액과 체중은 담지 않아요.</p>`;
  }
  const max = meta.items || 0;
  return `<div class="cd-items">${b.items.map((it, i) => itemRow(b, it, i)).join('')}</div>
    ${b.items.length < max ? `<button type="button" class="cd-add-line" data-cd="item-add" data-b="${b.id}">${PLUS}항목 더하기 <small>${b.items.length}/${max}</small></button>` : ''}`;
}

function blockCard(b: CardBlock, i: number, n: number) {
  const meta = BLOCK_TYPES[b.type];
  return `<section class="cd-block${b.on ? '' : ' is-off'}" data-bid="${b.id}">
    <header class="cd-block-h">
      <span class="cd-block-type">${meta.label}</span>
      <span class="cd-block-tools">
        <button type="button" class="cd-ic" data-cd="blk-up" data-b="${b.id}" aria-label="위로"${i === 0 ? ' disabled' : ''}>${chevron('up')}</button>
        <button type="button" class="cd-ic" data-cd="blk-down" data-b="${b.id}" aria-label="아래로"${i === n - 1 ? ' disabled' : ''}>${chevron('down')}</button>
        <button type="button" class="cd-ic" data-cd="blk-del" data-b="${b.id}" aria-label="${meta.label} 블록 빼기">${icon('trash', 16)}</button>
      </span>
    </header>
    <div class="cd-block-row">
      <input class="cd-block-title" name="title" value="${esc(b.title)}" maxlength="24" autocomplete="off" aria-label="블록 제목" placeholder="${esc(meta.title)}">
      ${toggle('on', b.on, '보내기')}
    </div>
    ${blockBody(b)}
  </section>`;
}

const PLUS = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`;
const chevron = (d: 'up' | 'down') =>
  `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d === 'up' ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'}"/></svg>`;

function paintEditor() {
  const body = $('cd-edit-body');
  if (!body || !draft) return;
  const d = draft;
  const x = getExtras();
  body.innerHTML = `
    <div class="cd-preview" id="cd-preview" aria-label="미리보기"></div>
    <form class="cd-form" id="cd-form" onsubmit="return false">
      <fieldset class="cd-sec">
        <legend>색</legend>
        <div class="cd-accents" role="radiogroup" aria-label="명함 색">${CARD_ACCENTS.map((a) =>
          `<label class="cd-acc acc-${a}"><input type="radio" name="accent" value="${a}"${d.accent === a ? ' checked' : ''}><span aria-hidden="true"></span><small>${ACCENT_NAME[a]}</small></label>`).join('')}</div>
      </fieldset>
      <fieldset class="cd-sec">
        <legend>앞면</legend>
        ${field('이름', 'name', d.name, { ph: x.fallbackName || '이름', max: 20, ac: 'name' })}
        <div class="cd-2">
          ${field('하는 일', 'role', d.role, { ph: '예: 프로덕트 디자이너', max: 30, ac: 'organization-title' })}
          ${field('소속', 'org', d.org, { ph: '예: 잘살자 스튜디오', max: 30, ac: 'organization' })}
        </div>
        ${field('한 줄 소개', 'tagline', d.tagline, { ph: x.fallbackTagline || '예: 매일 조금씩 나아지는 중', max: 60 })}
        <div class="cd-with-tg">${field('전화', 'phone', d.phone, { ph: '010-0000-0000', max: 20, type: 'tel', mode: 'tel', ac: 'tel' })}${toggle('show-phone', d.show.phone, '넣기')}</div>
        <div class="cd-with-tg">${field('이메일', 'email', d.email, { ph: 'name@example.com', max: 80, type: 'email', mode: 'email', ac: 'email' })}${toggle('show-email', d.show.email, '넣기')}</div>
        ${x.photo ? `<div class="cd-line">${toggle('show-photo', d.show.photo, '계정 사진을 명함에 넣기')}</div>` : ''}
      </fieldset>
      <fieldset class="cd-sec">
        <legend>링크 <small>${d.links.length}/${MAX_LINKS}</small></legend>
        <div class="cd-links">${d.links.map(linkRow).join('')}</div>
        ${d.links.length < MAX_LINKS ? `<button type="button" class="cd-add-line" data-cd="link-add">${PLUS}링크 더하기</button>` : ''}
      </fieldset>
      <fieldset class="cd-sec">
        <legend>블록 <small>앞면 아래에 붙는 카드예요</small></legend>
        <div class="cd-blocks">${d.blocks.map((b, i) => blockCard(b, i, d.blocks.length)).join('') || '<p class="cd-note">아직 블록이 없어요. 아래에서 골라 붙여 보세요.</p>'}</div>
        <div class="cd-add-blocks">${BLOCK_ORDER.map((t) => {
          const ok = canAddBlock(d, t);
          return `<button type="button" class="cd-add-block" data-cd="blk-add" data-t="${t}"${ok ? '' : ' disabled'}><b>${PLUS}${BLOCK_TYPES[t].label}</b><small>${BLOCK_TYPES[t].hint}</small></button>`;
        }).join('')}</div>
      </fieldset>
      <p class="cd-note cd-privacy">명함은 보내기를 눌렀을 때만 밖으로 나가요. 꺼 둔 칸과 블록은 담기지 않아요.</p>
    </form>`;
  paintPreview();
}

function paintPreview() {
  const p = $('cd-preview');
  if (p && draft) p.innerHTML = cardFace(toShared(draft, getExtras()), { preview: true });
}

/** 화면의 입력을 draft로 (구조를 바꾸기 전에, 저장 전에) */
function readForm() {
  const f = $('cd-form') as HTMLFormElement | null;
  if (!f || !draft) return;
  const v = (n: string) => (f.elements.namedItem(n) as HTMLInputElement | null)?.value ?? '';
  const c = (n: string) => !!(f.elements.namedItem(n) as HTMLInputElement | null)?.checked;
  const d = draft;
  d.accent = ((f.querySelector('input[name="accent"]:checked') as HTMLInputElement | null)?.value || d.accent) as CardAccent;
  d.name = v('name'); d.role = v('role'); d.org = v('org'); d.tagline = v('tagline'); d.phone = v('phone'); d.email = v('email');
  d.show = { phone: c('show-phone'), email: c('show-email'), photo: f.elements.namedItem('show-photo') ? c('show-photo') : d.show.photo };
  d.links = [...f.querySelectorAll<HTMLElement>('.cd-link')].map((row) => ({
    kind: (row.querySelector('select') as HTMLSelectElement).value as LinkKind,
    url: (row.querySelector('input') as HTMLInputElement).value,
  }));
  for (const el of f.querySelectorAll<HTMLElement>('.cd-block')) {
    const b = d.blocks.find((x) => x.id === el.dataset.bid);
    if (!b) continue;
    const q = (s: string) => el.querySelector(s) as HTMLInputElement | null;
    b.title = q('[name="title"]')?.value ?? b.title;
    b.on = !!q('[name="on"]')?.checked;
    el.classList.toggle('is-off', !b.on);
    if (b.type === 'intro') b.body = (el.querySelector('textarea') as HTMLTextAreaElement).value;
    if (b.type === 'records') b.spaces = [...el.querySelectorAll<HTMLInputElement>('input[name="space"]:checked')].map((i) => i.value as CardBlock['spaces'][number]);
    if (b.type === 'portfolio' || b.type === 'links') {
      b.items = [...el.querySelectorAll<HTMLElement>('.cd-item')].map((r) => ({
        title: (r.querySelector('[name="it-title"]') as HTMLInputElement)?.value || '',
        sub: (r.querySelector('[name="it-sub"]') as HTMLInputElement)?.value || '',
        url: (r.querySelector('[name="it-url"]') as HTMLInputElement)?.value || '',
      }));
    }
  }
}

function editAction(act: string, b: HTMLElement) {
  if (!draft) return;
  readForm();
  const d = draft;
  const blk = d.blocks.find((x) => x.id === b.dataset.b);
  const i = Number(b.dataset.i);
  let focus = '';
  switch (act) {
    case 'save': return saveCard();
    case 'link-add': if (d.links.length < MAX_LINKS) { d.links.push({ kind: 'web', url: '' }); focus = '.cd-link:last-child input'; } break;
    case 'link-del': d.links.splice(i, 1); break;
    case 'blk-add': {
      const t = b.dataset.t as BlockType;
      if (!canAddBlock(d, t)) return;
      const nb = newBlock(t);
      if (BLOCK_TYPES[t].items) nb.items.push({ title: '', sub: '', url: '' });
      d.blocks.push(nb);
      focus = `[data-bid="${nb.id}"] ${t === 'intro' ? 'textarea' : t === 'records' ? 'input' : '.cd-item input'}`;
      break;
    }
    case 'blk-del': d.blocks = d.blocks.filter((x) => x !== blk); break;
    case 'blk-up': case 'blk-down': {
      if (!blk) return;
      const k = d.blocks.indexOf(blk);
      const j = act === 'blk-up' ? k - 1 : k + 1;
      if (j < 0 || j >= d.blocks.length) return;
      [d.blocks[k], d.blocks[j]] = [d.blocks[j], d.blocks[k]];
      focus = `[data-bid="${blk.id}"] [data-cd="${act}"]`;
      break;
    }
    case 'item-add': if (blk && blk.items.length < (BLOCK_TYPES[blk.type].items || 0)) { blk.items.push({ title: '', sub: '', url: '' }); focus = `[data-bid="${blk.id}"] .cd-item:last-child input`; } break;
    case 'item-del': if (blk) blk.items.splice(i, 1); break;
    default: return;
  }
  const scroller = $('cd-edit-body');
  const y = scroller?.scrollTop || 0;
  paintEditor();
  if (scroller) scroller.scrollTop = y;
  if (focus) (document.querySelector(`#${EDIT} ${focus}`) as HTMLElement | null)?.focus();
}

function saveCard() {
  if (!draft) return;
  readForm();
  const typed = draft.links.filter((l) => l.url.trim()).length + draft.blocks.reduce((n, b) => n + b.items.filter((it) => it.url.trim()).length, 0);
  if (draft.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
    toast('이메일 주소를 다시 봐 주세요');
    (document.querySelector(`#${EDIT} [name="email"]`) as HTMLElement | null)?.focus();
    return;
  }
  const clean = cleanCard({ ...draft, updatedAt: Date.now() });
  const kept = clean.links.length + clean.blocks.reduce((n, b) => n + b.items.filter((it) => it.url).length, 0);
  state.card = clean;
  save();
  closeSheet(EDIT);
  onChange();
  toast(kept < typed ? '저장했어요. 주소가 아닌 링크는 뺐어요' : '명함을 저장했어요');
}

// ════════════════════════════════════════════════════════
// 보내기
// ════════════════════════════════════════════════════════
export function openCardShare() {
  if (!hasCard()) { openCardEditor(); return; }
  ensure(SHARE, '명함 보내기', 'cd-share-body');
  shareUrlNow = '';
  void paintShare();
  openSheet(SHARE);
}

/** 지금 보내기 시트에 띄운 링크 (줄인 형식은 만드는 데 한 박자 걸려 담아 둔다) */
let shareUrlNow = '';

async function paintShare() {
  const body = $('cd-share-body');
  if (!body) return;
  const c = sharedNow();
  const url = await cardUrlZip(location.origin, c);
  shareUrlNow = url;
  const fit = fitInfo(url);
  const nfc = nfcSupported();
  body.innerHTML = `
    <div class="cd-qr acc-${c.accent}">
      <div class="cd-qr-box">${qrSvg(url)}</div>
      <p><b>${esc(c.name)}</b>${c.role || c.org ? `<small>${esc([c.role, c.org].filter(Boolean).join(', '))}</small>` : ''}</p>
      <small class="cd-qr-hint">상대 폰 카메라로 찍으면 명함이 열려요${fit.qrEasy ? '' : '. 블록이 많아 촘촘하니 화면을 밝게 해 주세요'}</small>
    </div>
    <div class="cd-ways">
      <button type="button" class="cd-way" data-cd="link">${cardIcon('link', 20)}<b>링크 보내기</b><small>메신저, 문자로</small></button>
      <button type="button" class="cd-way" data-cd="vcf">${icon('users', 20)}<b>연락처 파일</b><small>바로 연락처에 저장</small></button>
      ${nfc ? `<button type="button" class="cd-way" data-cd="nfc">${nfcIcon()}<b>NFC 태그에 쓰기</b><small>${fit.nfcTag ? '스티커, 카드에 명함을 담아요' : '내용이 길어 큰 태그가 필요해요'}</small></button>` : ''}
      <div class="cd-way is-soon" aria-disabled="true">${phonesIcon()}<b>폰끼리 맞대기</b><small>준비 중이에요</small></div>
    </div>
    <div class="cd-nfc" id="cd-nfc" role="status" hidden></div>
    <div class="cd-share-more">
      <button type="button" class="cd-text-btn" data-cd="copy">링크 복사</button>
      <a class="cd-text-btn" href="${esc(url)}" target="_blank" rel="noopener">받는 사람 화면 보기</a>
    </div>
    <p class="cd-note">명함 내용은 링크 안에만 들어 있고 서버에 올라가지 않아요. 명함을 고치면 새로 보낸 링크부터 바뀌어요.</p>`;
}

const nfcIcon = () => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8.5a5 5 0 0 1 0 7M9.5 6a9 9 0 0 1 0 12M13 3.5a13 13 0 0 1 0 17"/><rect x="15.5" y="6" width="6" height="12" rx="1.5"/></svg>`;
const phonesIcon = () => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4" width="8" height="15" rx="2"/><rect x="13.5" y="4" width="8" height="15" rx="2"/><path d="M11 9.5h2M11 13.5h2"/></svg>`;

async function shareAction(act: string, _b: HTMLElement) {
  const c = sharedNow();
  const url = shareUrlNow || (await cardUrlZip(location.origin, c));
  if (act === 'link') {
    const r = await shareLink(url, c);
    if (r === 'copied') toast('명함 링크를 복사했어요');
  } else if (act === 'copy') {
    await copyText(url); toast('명함 링크를 복사했어요');
  } else if (act === 'vcf') {
    downloadVcard(c);
  } else if (act === 'nfc') {
    const box = $('cd-nfc');
    if (!box) return;
    nfcAbort?.abort();
    nfcAbort = new AbortController();
    box.hidden = false;
    box.innerHTML = `<span class="cd-nfc-pulse" aria-hidden="true">${nfcIcon()}</span><span>빈 NFC 태그를 폰 뒤에 대 주세요</span><button type="button" class="cd-text-btn" data-cd="nfc-stop">그만</button>`;
    try {
      await writeNfcTag(url, nfcAbort.signal);
      box.innerHTML = `<span>${icon('check', 18)}</span><span>태그에 명함을 담았어요. 다른 폰을 대면 명함이 열려요</span>`;
    } catch (e) {
      box.innerHTML = `<span>${esc(nfcErrorText(e))}</span>`;
    } finally { nfcAbort = null; }
  } else if (act === 'nfc-stop') {
    nfcAbort?.abort();
  }
}

// ════════════════════════════════════════════════════════
// 받은 명함첩
// ════════════════════════════════════════════════════════
/** 공개 화면에서 '명함첩에 담기'로 넣어 둔 명함을 옮긴다. 옮긴 장수 */
export function drainInbox(): number {
  const list = readInbox();
  if (!list.length) return 0;
  let book = state.cardBook || [];
  for (const c of list) book = addToBook(book, c);
  state.cardBook = book;
  clearInbox();
  save();
  return list.length;
}

export function openCardBook() {
  const n = drainInbox();
  ensure(BOOK, '받은 명함', 'cd-book-body');
  bookOpen = null;
  bookQuery = '';
  paintBook();
  openSheet(BOOK);
  if (n) toast(`명함 ${n}장을 명함첩에 담았어요`);
}

function paintBook() {
  const body = $('cd-book-body');
  const left = $(`${BOOK}-l`);
  if (!body) return;
  const s = state.cardBook.find((x) => x.id === bookOpen);
  if (left) left.innerHTML = s ? `<button type="button" class="imp-icon-btn" data-cd="book-back" aria-label="명함첩으로">${chevron('up').replace('M6 15l6-6 6 6', 'M15 6l-6 6 6 6')}</button>` : '';
  if (s) {
    body.innerHTML = `
      ${cardFace(s.card)}
      <label class="cd-f cd-memo"><span>메모 <small>어디서 만났는지 적어 두면 좋아요</small></span><input data-memo="${s.id}" value="${esc(s.memo)}" maxlength="80" autocomplete="off" placeholder="예: 12월 스타트업 밋업"></label>
      <div class="cd-book-acts">
        <button type="button" class="cd-btn primary" data-cd="book-vcf" data-id="${s.id}">연락처에 저장</button>
        <button type="button" class="cd-btn danger" data-cd="book-del" data-id="${s.id}">명함첩에서 빼기</button>
      </div>
      <p class="cd-note">${new Date(s.at).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })}에 받은 명함이에요</p>`;
    return;
  }
  if (!state.cardBook.length) {
    body.innerHTML = `<div class="cd-empty">
      ${phonesIcon()}
      <b>아직 받은 명함이 없어요</b>
      <p>누가 보낸 잘살자 명함을 열고 '잘살자 명함첩에 담기'를 누르면 여기에 모여요.</p>
    </div>`;
    return;
  }
  body.innerHTML = `
    ${state.cardBook.length > 6 ? `<input class="cd-search" id="cd-book-q" type="search" value="${esc(bookQuery)}" placeholder="이름, 소속, 메모로 찾기" autocomplete="off" aria-label="명함 찾기">` : ''}
    <div class="cd-book" id="cd-book-list"></div>`;
  paintBookList();
}

function paintBookList() {
  const box = $('cd-book-list');
  if (!box) return;
  const q = bookQuery.trim().toLowerCase();
  const list = state.cardBook.filter((s) => !q || [s.card.name, s.card.role, s.card.org, s.memo].join(' ').toLowerCase().includes(q));
  box.innerHTML = list.map((s: SavedCard) => `
    <button type="button" class="cd-bk acc-${s.card.accent}" data-cd="book-open" data-id="${s.id}">
      <span class="cd-bk-ph">${s.card.photo ? `<img src="${esc(s.card.photo)}" alt="" referrerpolicy="no-referrer">` : esc(s.card.name.slice(0, 1))}</span>
      <span class="cd-bk-tx"><b>${esc(s.card.name)}</b><small>${esc([s.card.role, s.card.org].filter(Boolean).join(', ') || s.memo || (s.card.email ? prettyUrl(s.card.email) : ''))}</small></span>
      ${icon('chev', 16)}
    </button>`).join('') || `<p class="cd-note">찾는 명함이 없어요</p>`;
}

async function bookAction(act: string, b: HTMLElement) {
  const id = b.dataset.id;
  if (act === 'book-open') { bookOpen = id || null; paintBook(); $('cd-book-body')?.scrollTo(0, 0); return; }
  if (act === 'book-back') { bookOpen = null; paintBook(); return; }
  const s = state.cardBook.find((x) => x.id === id);
  if (!s) return;
  if (act === 'book-vcf') downloadVcard(s.card);
  if (act === 'book-del') {
    const ok = await confirmDialog({ title: `${s.card.name}님 명함을 뺄까요?`, body: '명함첩에서만 빠지고, 연락처에 저장한 건 그대로예요.', ok: '빼기', danger: true });
    if (!ok) return;
    state.cardBook = state.cardBook.filter((x) => x !== s);
    save();
    bookOpen = null;
    paintBook();
    onChange();
  }
}

export function initCardUI(o: { extras: () => ShareExtras; onChange: () => void }) {
  getExtras = o.extras;
  onChange = o.onChange;
}
