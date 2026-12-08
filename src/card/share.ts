// ════════════════════════════════════════════════════════
// card/share.ts — 명함 보내는 길 (브라우저 기능)
//  QR: 상대가 카메라로 찍는다 (만나서 주고받기의 기본)
//  링크: 메신저로 보낸다 (Web Share, 안 되면 복사)
//  NFC 태그: 명함 링크를 NFC 스티커나 카드에 써 둔다. 상대 폰을 대면 열린다 (안드로이드 크롬, 앱)
//  연락처 파일: .vcf로 받아 바로 연락처에 저장
//  폰끼리 맞대기(폰이 태그처럼 굴기)는 웹에서 못 한다. 앱에 네이티브 기능을 붙일 때 이 파일에 길을 더한다.
// ════════════════════════════════════════════════════════
import qrcode from 'qrcode-generator';
import { toVCard, vcardFileName } from './vcard';
import type { SharedCard } from './model';

/** QR을 SVG 하나(path 하나)로. 색은 currentColor를 따라 테마에 맞는다 */
export function qrSvg(text: string, label = '명함 QR 코드'): string {
  const qr = qrcode(0, text.length > 600 ? 'L' : 'M');
  qr.addData(text, 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  const q = 2; // 조용한 테두리 (모듈 칸)
  let d = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!qr.isDark(r, c)) continue;
      let w = 1;
      while (c + w < n && qr.isDark(r, c + w)) w++;
      d += `M${c + q} ${r + q}h${w}v1h-${w}z`;
      c += w - 1;
    }
  }
  const size = n + q * 2;
  return `<svg class="cs-qr-svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#111"/></svg>`;
}

type NdefWriter = { write: (m: { records: { recordType: string; data: string }[] }, o?: { signal?: AbortSignal }) => Promise<void> };
declare global { interface Window { NDEFReader?: new () => NdefWriter } }

/** 이 기기에서 NFC 태그에 쓸 수 있는지 (안드로이드 크롬, 앱) */
export const nfcSupported = () => typeof window !== 'undefined' && 'NDEFReader' in window;

/** NFC 태그에 명함 링크 쓰기. 부른 뒤 태그를 폰 뒤에 대야 끝난다 */
export async function writeNfcTag(url: string, signal?: AbortSignal): Promise<void> {
  if (!window.NDEFReader) throw new Error('unsupported');
  const w = new window.NDEFReader();
  await w.write({ records: [{ recordType: 'url', data: url }] }, { signal });
}

export function nfcErrorText(e: unknown): string {
  const n = (e as { name?: string })?.name;
  if (n === 'NotAllowedError') return 'NFC 사용을 허용해야 쓸 수 있어요';
  if (n === 'NotSupportedError') return '이 기기는 NFC 태그 쓰기를 못 해요';
  if (n === 'NetworkError') return '태그와 연결이 끊겼어요. 다시 대 주세요';
  if (n === 'AbortError') return '태그 쓰기를 멈췄어요';
  return '태그에 쓰지 못했어요. 폰 설정에서 NFC가 켜져 있는지 봐 주세요';
}

/** 링크 보내기: 공유 창, 안 되면 복사. 'shared' | 'copied' | 'cancel' */
export async function shareLink(url: string, c: SharedCard): Promise<'shared' | 'copied' | 'cancel'> {
  const title = `${c.name}님의 명함`;
  if (navigator.share) {
    try { await navigator.share({ title, text: title, url }); return 'shared'; }
    catch (e) { if ((e as { name?: string })?.name === 'AbortError') return 'cancel'; }
  }
  await copyText(url);
  return 'copied';
}

export async function copyText(s: string): Promise<void> {
  try { await navigator.clipboard.writeText(s); return; } catch { /* 아래로 */ }
  const ta = document.createElement('textarea');
  ta.value = s; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); } finally { ta.remove(); }
}

/** 연락처 파일 받기 */
export function downloadVcard(c: SharedCard): void {
  const blob = new Blob([toVCard(c)], { type: 'text/vcard;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = vcardFileName(c);
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
