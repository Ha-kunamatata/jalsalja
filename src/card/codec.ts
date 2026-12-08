// ════════════════════════════════════════════════════════
// card/codec.ts — 명함을 링크에 담고 꺼내기 (순수 함수)
//
//  링크 모양: https://jalsalja.pages.dev/card#1.<base64url>
//   - '#' 뒤는 서버로 가지 않는다. 명함 내용은 서버에 올라가지 않고 링크 안에만 있다.
//   - 맨 앞 숫자는 형식 버전. 1: JSON 그대로, 2: deflate로 줄인 것 (한글이 많으면 크게 준다). 나중에 짧은 주소(/p/아이디)를 더해도 이 링크는 계속 열린다.
//  키를 짧게 줄여 QR과 NFC 태그에 들어가기 쉽게 한다.
// ════════════════════════════════════════════════════════
import { cleanShared, type SharedCard, type SharedBlock, type LinkKind, type BlockType } from './model';

export const CARD_PATH = '/card';
const VER = '1';
const ZVER = '2';

type Packed = {
  n: string; r?: string; o?: string; t?: string; p?: string; e?: string; i?: string; a?: string;
  l?: [LinkKind, string][];
  b?: { y: BlockType; t: string; x?: string; it?: [string, string, string][]; f?: [string, string, string][] }[];
};

function pack(c: SharedCard): Packed {
  const p: Packed = { n: c.name };
  if (c.role) p.r = c.role;
  if (c.org) p.o = c.org;
  if (c.tagline) p.t = c.tagline;
  if (c.phone) p.p = c.phone;
  if (c.email) p.e = c.email;
  if (c.photo) p.i = c.photo;
  if (c.accent !== 'ink') p.a = c.accent;
  if (c.links.length) p.l = c.links.map((l) => [l.kind, l.url]);
  if (c.blocks.length) {
    p.b = c.blocks.map((b) => {
      const o: NonNullable<Packed['b']>[number] = { y: b.type, t: b.title };
      if (b.body) o.x = b.body;
      if (b.items?.length) o.it = b.items.map((it) => [it.title, it.sub, it.url]);
      if (b.facts?.length) o.f = b.facts;
      return o;
    });
  }
  return p;
}

function unpack(p: Packed): SharedCard | null {
  if (!p || typeof p !== 'object') return null;
  const blocks: SharedBlock[] = (Array.isArray(p.b) ? p.b : []).map((b) => ({
    type: b?.y, title: b?.t, body: b?.x,
    items: Array.isArray(b?.it) ? b.it.map((it) => ({ title: it?.[0], sub: it?.[1], url: it?.[2] })) : undefined,
    facts: b?.f,
  }) as SharedBlock);
  return cleanShared({
    name: p.n, role: p.r, org: p.o, tagline: p.t, phone: p.p, email: p.e, photo: p.i, accent: p.a || 'ink',
    links: (Array.isArray(p.l) ? p.l : []).map((l) => ({ kind: l?.[0], url: l?.[1] })),
    blocks,
  });
}

function bytesToB64url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const toB64url = (s: string) => bytesToB64url(new TextEncoder().encode(s));

function b64urlToBytes(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
const fromB64url = (s: string) => new TextDecoder().decode(b64urlToBytes(s));

const canZip = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

async function pipe(bytes: Uint8Array, t: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(t));
  return new Uint8Array(await out.arrayBuffer());
}

/** '#' 뒤에 붙일 조각 (버전.데이터) */
export function encodeCard(c: SharedCard): string {
  return `${VER}.${toB64url(JSON.stringify(pack(c)))}`;
}

/** 줄인 조각 (2.데이터). 줄이는 기능이 없거나 더 길어지면 1 형식 그대로 */
export async function encodeCardZip(c: SharedCard): Promise<string> {
  const plain = encodeCard(c);
  if (!canZip()) return plain;
  try {
    const z = await pipe(new TextEncoder().encode(JSON.stringify(pack(c))), new CompressionStream('deflate-raw'));
    const zipped = `${ZVER}.${bytesToB64url(z)}`;
    return zipped.length < plain.length ? zipped : plain;
  } catch { return plain; }
}

function split(hash: string): [string, string] | null {
  const h = String(hash || '').replace(/^#/, '');
  const dot = h.indexOf('.');
  return dot < 0 ? null : [h.slice(0, dot), h.slice(dot + 1)];
}

/** 링크의 '#' 뒤 조각에서 명함 꺼내기 (1 형식만, 바로). 깨졌거나 다른 형식이면 null */
export function decodeCard(hash: string): SharedCard | null {
  const p = split(hash);
  if (!p || p[0] !== VER) return null;
  try { return unpack(JSON.parse(fromB64url(p[1]))); } catch { return null; }
}

/** 두 형식 모두 꺼내기 (받는 사람 화면은 이것을 쓴다) */
export async function decodeCardAny(hash: string): Promise<SharedCard | null> {
  const p = split(hash);
  if (!p) return null;
  if (p[0] === VER) return decodeCard(hash);
  if (p[0] !== ZVER || !canZip()) return null;
  try {
    const raw = await pipe(b64urlToBytes(p[1]), new DecompressionStream('deflate-raw'));
    return unpack(JSON.parse(new TextDecoder().decode(raw)));
  } catch { return null; }
}

export function cardUrl(origin: string, c: SharedCard): string {
  return `${origin.replace(/\/$/, '')}${CARD_PATH}#${encodeCard(c)}`;
}

/** 보낼 때 쓰는 링크 (줄인 형식) */
export async function cardUrlZip(origin: string, c: SharedCard): Promise<string> {
  return `${origin.replace(/\/$/, '')}${CARD_PATH}#${await encodeCardZip(c)}`;
}

/** 링크 길이로 본 담기 상태. NFC 스티커(NTAG215 기준 약 490바이트)와 QR이 읽기 쉬운 길이 */
export function fitInfo(url: string): { len: number; nfcTag: boolean; qrEasy: boolean } {
  const len = new TextEncoder().encode(url).length;
  return { len, nfcTag: len <= 480, qrEasy: len <= 900 };
}
