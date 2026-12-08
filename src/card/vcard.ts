// card/vcard.ts — 연락처 파일(.vcf, vCard 3.0). 폰 연락처 앱이 바로 읽는다.
import { LINK_KINDS, type SharedCard } from './model';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');

/** 75바이트가 넘는 줄은 접는다 (RFC 6350 3.2). 한글이 깨지지 않게 글자 단위로 자른다 */
function fold(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = '';
  for (const ch of line) {
    if (enc.encode(cur + ch).length > (out.length ? 74 : 75)) { out.push(cur); cur = ch; } else cur += ch;
  }
  out.push(cur);
  return out.join('\r\n ');
}

export function toVCard(c: SharedCard): string {
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${esc(c.name)}`, `N:${esc(c.name)};;;;`];
  if (c.org) lines.push(`ORG:${esc(c.org)}`);
  if (c.role) lines.push(`TITLE:${esc(c.role)}`);
  if (c.phone) lines.push(`TEL;TYPE=CELL:${esc(c.phone)}`);
  if (c.email) lines.push(`EMAIL;TYPE=INTERNET:${esc(c.email)}`);
  for (const l of c.links) lines.push(`URL;TYPE=${l.kind}:${esc(l.url)}`);
  const note = [c.tagline, ...c.links.map((l) => `${LINK_KINDS[l.kind]} ${l.url}`)].filter(Boolean).join('\n');
  if (note) lines.push(`NOTE:${esc(note)}`);
  lines.push('END:VCARD');
  return lines.map(fold).join('\r\n') + '\r\n';
}

export function vcardFileName(c: SharedCard): string {
  return `${(c.name || 'card').replace(/[\\/:*?"<>|\s]+/g, '_')}.vcf`;
}
