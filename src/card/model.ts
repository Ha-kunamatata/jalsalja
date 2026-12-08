// ════════════════════════════════════════════════════════
// card/model.ts — 전자명함 데이터 구조 (의존성 없음: state.ts가 불러 쓴다)
//
//  명함 = 앞면(누구인지: 이름, 직함, 소속, 연락처, 링크) + 블록(소개, 포트폴리오, 링크 모음, 기록).
//  블록은 종류(BLOCK_TYPES)만 늘리면 편집기, 공개 화면, 공유 데이터가 함께 따라온다.
//  share: 밖으로 나가는 모양 (SharedCard). 숨긴 칸은 여기서 빠지므로, 공유 경로는 모두 이것만 쓴다.
// ════════════════════════════════════════════════════════

/** 명함 강조색: 세 공간 색 + 먹색 */
export type CardAccent = 'growth' | 'money' | 'health' | 'ink';
export const CARD_ACCENTS: readonly CardAccent[] = ['ink', 'growth', 'money', 'health'];

/** 링크 종류 (아이콘과 이름만 다르다) */
export type LinkKind = 'web' | 'instagram' | 'github' | 'linkedin' | 'blog' | 'youtube' | 'kakao';
export const LINK_KINDS: Record<LinkKind, string> = {
  web: '웹사이트', instagram: '인스타그램', github: '깃허브', linkedin: '링크드인', blog: '블로그', youtube: '유튜브', kakao: '카카오 오픈채팅',
};

export interface CardLink { kind: LinkKind; url: string }

/** 블록 종류. 새 종류는 여기와 BLOCK_TYPES에 더한다 */
export type BlockType = 'intro' | 'portfolio' | 'links' | 'records';

export interface BlockItem { title: string; sub: string; url: string }

export interface CardBlock {
  id: string;
  type: BlockType;
  /** 공유할 때 넣을지 */
  on: boolean;
  title: string;
  /** intro: 본문 */
  body: string;
  /** portfolio, links: 항목들 */
  items: BlockItem[];
  /** records: 보여줄 공간 */
  spaces: ('growth' | 'money' | 'health')[];
}

export interface BlockTypeMeta {
  label: string;
  hint: string;
  /** 기본 제목 */
  title: string;
  /** 명함 하나에 둘 수 있는 개수 */
  max: number;
  /** 항목을 쓰는 블록이면 최대 개수 */
  items?: number;
}

export const BLOCK_TYPES: Record<BlockType, BlockTypeMeta> = {
  intro: { label: '소개', hint: '나를 몇 줄로 소개해요', title: '소개', max: 2 },
  portfolio: { label: '포트폴리오', hint: '한 일, 만든 것, 경력을 카드로 보여줘요', title: '포트폴리오', max: 2, items: 4 },
  links: { label: '링크 모음', hint: '글, 작업물, 예약 페이지 같은 링크를 모아요', title: '링크', max: 1, items: 5 },
  records: { label: '잘살자 기록', hint: '성장, 자금, 건강에 쌓인 기록을 보여줘요', title: '꾸준히 쌓은 기록', max: 1 },
};
export const BLOCK_ORDER: readonly BlockType[] = ['intro', 'portfolio', 'links', 'records'];
export const MAX_BLOCKS = 6;
export const MAX_LINKS = 4;

export interface CardData {
  v: 1;
  name: string;
  /** 직함, 하는 일 */
  role: string;
  /** 소속 (회사, 학교, 팀) */
  org: string;
  /** 한 줄 소개 */
  tagline: string;
  phone: string;
  email: string;
  links: CardLink[];
  blocks: CardBlock[];
  /** 공유에 넣을 칸 */
  show: { phone: boolean; email: boolean; photo: boolean };
  accent: CardAccent;
  updatedAt: number;
}

/** 받은 명함첩 한 장 */
export interface SavedCard { id: string; at: number; card: SharedCard; memo: string }

// ── 밖으로 나가는 모양 (짧은 키는 codec.ts가 붙인다) ──
export interface SharedBlock {
  type: BlockType;
  title: string;
  body?: string;
  items?: BlockItem[];
  /** records: [공간, 이름, 값] */
  facts?: [string, string, string][];
}
export interface SharedCard {
  name: string;
  role: string;
  org: string;
  tagline: string;
  phone: string;
  email: string;
  photo: string;
  accent: CardAccent;
  links: CardLink[];
  blocks: SharedBlock[];
}

const str = (v: unknown, n: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
/** 줄바꿈은 살리는 본문 */
const text = (v: unknown, n: number) =>
  String(v ?? '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const SPACE_KEYS = ['growth', 'money', 'health'] as const;

/** http(s) 링크만 받는다. 'example.com'처럼 쓰면 https를 붙인다 */
export function cleanUrl(v: unknown): string {
  let s = str(v, 300);
  if (!s) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = `https://${s.replace(/^\/+/, '')}`;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch { return ''; }
}

export function cleanPhone(v: unknown): string {
  return str(v, 20).replace(/[^\d+\-() ]/g, '');
}

export function cleanEmail(v: unknown): string {
  const s = str(v, 80);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : '';
}

function cleanItem(raw: unknown): BlockItem | null {
  const r = (raw || {}) as Partial<BlockItem>;
  const it = { title: str(r.title, 40), sub: str(r.sub, 80), url: cleanUrl(r.url) };
  return it.title || it.url ? it : null;
}

let seq = 0;
export function newBlockId(): string {
  seq = (seq + 1) % 1000;
  return `b${Date.now().toString(36)}${seq.toString(36)}`;
}

export function newBlock(type: BlockType): CardBlock {
  return {
    id: newBlockId(), type, on: true, title: BLOCK_TYPES[type].title, body: '',
    items: [], spaces: type === 'records' ? [...SPACE_KEYS] : [],
  };
}

export function cleanBlock(raw: unknown): CardBlock | null {
  const r = (raw || {}) as Partial<CardBlock>;
  const type = r.type as BlockType;
  const meta = BLOCK_TYPES[type];
  if (!meta) return null;
  const items = meta.items ? (Array.isArray(r.items) ? r.items : []).map(cleanItem).filter((x): x is BlockItem => !!x).slice(0, meta.items) : [];
  const spaces = type === 'records'
    ? SPACE_KEYS.filter((k) => (Array.isArray(r.spaces) ? r.spaces : SPACE_KEYS).includes(k))
    : [];
  return {
    id: str(r.id, 24) || newBlockId(), type, on: bool(r.on, true),
    title: str(r.title, 24) || meta.title,
    body: type === 'intro' ? text(r.body, 300) : '',
    items, spaces,
  };
}

export function emptyCard(): CardData {
  return {
    v: 1, name: '', role: '', org: '', tagline: '', phone: '', email: '', links: [], blocks: [],
    show: { phone: false, email: true, photo: true }, accent: 'ink', updatedAt: 0,
  };
}

/** 저장 전과 불러올 때 정리 (예전 데이터엔 명함이 없다) */
export function cleanCard(raw: unknown): CardData {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<CardData>;
  const d = emptyCard();
  const links = (Array.isArray(r.links) ? r.links : [])
    .map((l) => ({ kind: (LINK_KINDS[(l as CardLink)?.kind] ? (l as CardLink).kind : 'web') as LinkKind, url: cleanUrl((l as CardLink)?.url) }))
    .filter((l) => l.url)
    .slice(0, MAX_LINKS);
  const blocks: CardBlock[] = [];
  const count: Partial<Record<BlockType, number>> = {};
  for (const b of Array.isArray(r.blocks) ? r.blocks : []) {
    const c = cleanBlock(b);
    if (!c || blocks.length >= MAX_BLOCKS) continue;
    const n = (count[c.type] || 0) + 1;
    if (n > BLOCK_TYPES[c.type].max) continue;
    count[c.type] = n;
    blocks.push(c);
  }
  const show = (r.show || {}) as Partial<CardData['show']>;
  return {
    v: 1,
    name: str(r.name, 20), role: str(r.role, 30), org: str(r.org, 30), tagline: str(r.tagline, 60),
    phone: cleanPhone(r.phone), email: cleanEmail(r.email), links, blocks,
    show: { phone: bool(show.phone, d.show.phone), email: bool(show.email, d.show.email), photo: bool(show.photo, d.show.photo) },
    accent: CARD_ACCENTS.includes(r.accent as CardAccent) ? (r.accent as CardAccent) : d.accent,
    updatedAt: Number(r.updatedAt) || 0,
  };
}

/** 블록을 더할 수 있는지 (종류별 개수와 전체 개수) */
export function canAddBlock(card: CardData, type: BlockType): boolean {
  return card.blocks.length < MAX_BLOCKS && card.blocks.filter((b) => b.type === type).length < BLOCK_TYPES[type].max;
}

export interface ShareExtras {
  /** 이름 칸이 비었을 때 쓸 이름 (프로필 이름, 계정 이름) */
  fallbackName?: string;
  fallbackTagline?: string;
  photo?: string;
  /** 처음 만들 때 채울 이메일 (계정) */
  email?: string;
  /** records 블록에 넣을 기록: 공간 → [이름, 값][] */
  facts?: Partial<Record<'growth' | 'money' | 'health', { label: string; value: string }[]>>;
}

/** 밖으로 내보낼 명함: 숨긴 칸과 꺼진 블록, 빈 블록은 뺀다 */
export function toShared(card: CardData, x: ShareExtras = {}): SharedCard {
  const blocks: SharedBlock[] = [];
  for (const b of card.blocks) {
    if (!b.on) continue;
    if (b.type === 'intro' && b.body) blocks.push({ type: b.type, title: b.title, body: b.body });
    else if ((b.type === 'portfolio' || b.type === 'links') && b.items.length) blocks.push({ type: b.type, title: b.title, items: b.items });
    else if (b.type === 'records') {
      const facts: [string, string, string][] = [];
      for (const s of b.spaces) for (const f of x.facts?.[s] || []) facts.push([s, f.label, f.value]);
      if (facts.length) blocks.push({ type: b.type, title: b.title, facts });
    }
  }
  return {
    name: card.name || str(x.fallbackName, 20),
    role: card.role, org: card.org,
    tagline: card.tagline || str(x.fallbackTagline, 60),
    phone: card.show.phone ? card.phone : '',
    email: card.show.email ? card.email : '',
    photo: card.show.photo ? cleanUrl(x.photo) : '',
    accent: card.accent, links: card.links, blocks,
  };
}

/** 받은 명함 정리 (밖에서 온 데이터라 다시 다 거른다) */
export function cleanShared(raw: unknown): SharedCard | null {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<SharedCard>;
  const base = cleanCard({ ...r, show: { phone: true, email: true, photo: true } });
  if (!base.name) return null;
  const blocks: SharedBlock[] = [];
  for (const b of (Array.isArray(r.blocks) ? r.blocks : []).slice(0, MAX_BLOCKS)) {
    const meta = BLOCK_TYPES[(b as SharedBlock)?.type];
    if (!meta) continue;
    const title = str(b.title, 24) || meta.title;
    if (b.type === 'intro') { const body = text(b.body, 300); if (body) blocks.push({ type: b.type, title, body }); }
    else if (b.type === 'records') {
      const facts = (Array.isArray(b.facts) ? b.facts : [])
        .filter((f) => Array.isArray(f) && SPACE_KEYS.includes(f[0] as never))
        .map((f) => [f[0], str(f[1], 20), str(f[2], 20)] as [string, string, string])
        .slice(0, 9);
      if (facts.length) blocks.push({ type: b.type, title, facts });
    } else {
      const items = (Array.isArray(b.items) ? b.items : []).map(cleanItem).filter((x): x is BlockItem => !!x).slice(0, meta.items || 0);
      if (items.length) blocks.push({ type: b.type, title, items });
    }
  }
  return {
    name: base.name, role: base.role, org: base.org, tagline: base.tagline,
    phone: base.phone, email: base.email, photo: cleanUrl(r.photo),
    accent: base.accent, links: base.links, blocks,
  };
}

/** 같은 사람 명함인지 (명함첩에서 새로 받은 걸로 바꿔 끼울 때) */
export function sameCard(a: SharedCard, b: SharedCard): boolean {
  const k = (c: SharedCard) => [c.name, c.email || c.phone || c.org].join('|').toLowerCase();
  return k(a) === k(b);
}

/** 명함첩은 계정 문서 하나에 같이 저장되므로 크기를 묶어 둔다 */
export const MAX_SAVED = 100;

export function cleanCardBook(raw: unknown): SavedCard[] {
  const out: SavedCard[] = [];
  for (const s of Array.isArray(raw) ? raw : []) {
    const card = cleanShared((s as SavedCard)?.card);
    if (!card) continue;
    out.push({ id: str((s as SavedCard).id, 24) || newBlockId(), at: Number((s as SavedCard).at) || 0, card, memo: str((s as SavedCard).memo, 80) });
  }
  return out.sort((a, b) => b.at - a.at).slice(0, MAX_SAVED);
}

/** 명함첩에 넣기: 같은 사람이면 새 걸로 바꾸고 메모는 남긴다 */
export function addToBook(book: SavedCard[], card: SharedCard, at = Date.now()): SavedCard[] {
  const old = book.find((s) => sameCard(s.card, card));
  const rest = book.filter((s) => s !== old);
  return [{ id: old?.id || newBlockId(), at, card, memo: old?.memo || '' }, ...rest].slice(0, MAX_SAVED);
}
