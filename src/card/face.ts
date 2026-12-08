// ════════════════════════════════════════════════════════
// card/face.ts — 명함 그리기 (HTML 문자열). 프로필 탭 미리보기와 받는 사람 화면(card.html)이 같이 쓴다.
//  앱 상태나 Firebase를 불러오지 않는다 (공개 화면이 가볍게 열려야 한다).
// ════════════════════════════════════════════════════════
import { LINK_KINDS, BLOCK_TYPES, type SharedCard, type SharedBlock, type LinkKind } from './model';

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

const svg = (d: string, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

export const CARD_ICONS = {
  phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/>',
  github: '<path d="M9 19c-4 1.5-4-2-6-2.5M15 21v-3.5a3 3 0 0 0-1-2.5c3 0 6-1.5 6-6.5a5 5 0 0 0-1.4-3.6 4.6 4.6 0 0 0-.1-3.4s-1.2-.3-3.6 1.4a12 12 0 0 0-6.3 0C6.2 1.2 5 1.5 5 1.5a4.6 4.6 0 0 0-.1 3.4A5 5 0 0 0 3.5 8.5c0 5 3 6.5 6 6.5a3 3 0 0 0-1 2.5V21"/>',
  linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/>',
  blog: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  youtube: '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="m10 9 5 3-5 3z"/>',
  kakao: '<path d="M12 4c-5 0-9 3.1-9 7 0 2.5 1.7 4.7 4.2 6L6.5 20l3.6-2.3c.6.1 1.2.1 1.9.1 5 0 9-3.1 9-7s-4-6.8-9-6.8"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  arrow: '<path d="M7 17 17 7M8 7h9v9"/>',
} as const;

export const cardIcon = (k: keyof typeof CARD_ICONS, size = 18) => svg(CARD_ICONS[k], size);

const SPACE_NAME: Record<string, string> = { growth: '성장', money: '자금', health: '건강' };

/** 주소에서 보이는 부분만 (https://, 끝 '/' 빼기) */
export function prettyUrl(u: string): string {
  return u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
}

function block(b: SharedBlock): string {
  const h = `<h3 class="cf-bh">${esc(b.title || BLOCK_TYPES[b.type].title)}</h3>`;
  if (b.type === 'intro') return `<section class="cf-block cf-intro">${h}<p>${esc(b.body).replace(/\n/g, '<br>')}</p></section>`;
  if (b.type === 'records') {
    return `<section class="cf-block cf-records">${h}<div class="cf-facts">${(b.facts || []).map(([s, l, v]) =>
      `<div class="cf-fact sp-${esc(s)}"><b>${esc(v)}</b><small>${esc(SPACE_NAME[s] || '')} ${esc(l)}</small></div>`).join('')}</div></section>`;
  }
  const items = (b.items || []).map((it) => {
    const inner = `<span class="cf-it-tx"><b>${esc(it.title || prettyUrl(it.url))}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span>${it.url ? `<span class="cf-it-go">${cardIcon('arrow', 16)}</span>` : ''}`;
    return it.url
      ? `<a class="cf-it" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">${inner}</a>`
      : `<div class="cf-it">${inner}</div>`;
  }).join('');
  return `<section class="cf-block cf-${b.type}">${h}<div class="cf-items">${items}</div></section>`;
}

export interface FaceOpts {
  /** 미리보기: 링크를 눌러도 나가지 않게 */
  preview?: boolean;
}

/** 명함 앞면 + 블록 */
export function cardFace(c: SharedCard, o: FaceOpts = {}): string {
  const initial = esc((c.name || '?').slice(0, 1).toUpperCase());
  const photo = c.photo
    ? `<span class="cf-photo"><img src="${esc(c.photo)}" alt="" referrerpolicy="no-referrer"></span>`
    : `<span class="cf-photo">${initial}</span>`;
  const sub = [c.role, c.org].filter(Boolean).map(esc).join('<i aria-hidden="true"></i>');
  const contact = [
    c.phone ? `<a class="cf-ct" href="tel:${esc(c.phone.replace(/[^\d+]/g, ''))}">${cardIcon('phone', 16)}<span>${esc(c.phone)}</span></a>` : '',
    c.email ? `<a class="cf-ct" href="mailto:${esc(c.email)}">${cardIcon('mail', 16)}<span>${esc(c.email)}</span></a>` : '',
  ].join('');
  const links = c.links.map((l) =>
    `<a class="cf-ln" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(LINK_KINDS[l.kind])}" title="${esc(prettyUrl(l.url))}">${cardIcon((l.kind in CARD_ICONS ? l.kind : 'web') as LinkKind, 18)}</a>`).join('');
  return `<article class="cf acc-${esc(c.accent)}${o.preview ? ' is-preview' : ''}">
    <div class="cf-front">
      <div class="cf-top">${photo}<div class="cf-id"><h2>${esc(c.name || '이름')}</h2>${sub ? `<p class="cf-sub">${sub}</p>` : ''}</div></div>
      ${c.tagline ? `<p class="cf-tag">${esc(c.tagline)}</p>` : ''}
      ${contact || links ? `<div class="cf-bottom">${contact ? `<div class="cf-cts">${contact}</div>` : ''}${links ? `<div class="cf-lns">${links}</div>` : ''}</div>` : ''}
    </div>
    ${c.blocks.length ? `<div class="cf-blocks">${c.blocks.map(block).join('')}</div>` : ''}
  </article>`;
}
