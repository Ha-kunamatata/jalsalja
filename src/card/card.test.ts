import { describe, it, expect } from 'vitest';
import { cleanCard, toShared, cleanUrl, newBlock, canAddBlock, addToBook, cleanCardBook, emptyCard, MAX_BLOCKS } from './model';
import { encodeCard, decodeCard, cardUrl, fitInfo } from './codec';
import { toVCard } from './vcard';

const base = () => cleanCard({
  name: '김잘살', role: '디자이너', org: '잘살자 스튜디오', tagline: '매일 조금씩', phone: '010-1234-5678', email: 'me@example.com',
  links: [{ kind: 'instagram', url: 'instagram.com/jal' }, { kind: 'web', url: 'javascript:alert(1)' }],
  blocks: [
    { ...newBlock('intro'), body: '안녕하세요\n\n\n\n반가워요' },
    { ...newBlock('portfolio'), items: [{ title: '잘살자 앱', sub: '기획, 디자인', url: 'jalsalja.pages.dev' }, { title: '', sub: '', url: '' }] },
    { ...newBlock('records'), spaces: ['growth', 'health'] },
    { ...newBlock('links'), on: false, items: [{ title: '블로그', sub: '', url: 'https://blog.example.com' }] },
  ],
  show: { phone: false, email: true, photo: false },
  updatedAt: 1,
});

describe('명함 정리', () => {
  it('주소는 https를 붙이고 http(s)가 아닌 건 버린다', () => {
    expect(cleanUrl('example.com/a')).toBe('https://example.com/a');
    expect(cleanUrl('javascript:alert(1)')).toBe('');
    expect(cleanUrl('mailto:a@b.c')).toBe('');
    const c = base();
    expect(c.links).toEqual([{ kind: 'instagram', url: 'https://instagram.com/jal' }]);
  });
  it('본문 빈 줄을 줄이고 빈 항목은 뺀다', () => {
    const c = base();
    expect(c.blocks[0].body).toBe('안녕하세요\n\n반가워요');
    expect(c.blocks[1].items).toHaveLength(1);
  });
  it('블록 개수와 종류별 한도를 지킨다', () => {
    const many = cleanCard({ blocks: Array.from({ length: 10 }, () => newBlock('intro')) });
    expect(many.blocks).toHaveLength(2);
    const c = emptyCard();
    c.blocks = [newBlock('records')];
    expect(canAddBlock(c, 'records')).toBe(false);
    expect(canAddBlock(c, 'intro')).toBe(true);
    const full = cleanCard({ blocks: [newBlock('intro'), newBlock('intro'), newBlock('portfolio'), newBlock('portfolio'), newBlock('links'), newBlock('records'), newBlock('intro')] });
    expect(full.blocks.length).toBeLessThanOrEqual(MAX_BLOCKS);
  });
  it('예전 데이터(명함 없음)도 빈 명함이 된다', () => {
    expect(cleanCard(undefined)).toEqual(emptyCard());
  });
});

describe('보낼 모양', () => {
  it('숨긴 칸, 꺼진 블록, 빈 블록은 빠진다', () => {
    const s = toShared(base(), { facts: { growth: [{ label: '누적 공부', value: '12시간' }] }, photo: 'https://x.googleusercontent.com/a.jpg' });
    expect(s.phone).toBe('');
    expect(s.email).toBe('me@example.com');
    expect(s.photo).toBe('');
    expect(s.blocks.map((b) => b.type)).toEqual(['intro', 'portfolio', 'records']);
    expect(s.blocks[2].facts).toEqual([['growth', '누적 공부', '12시간']]);
  });
  it('이름이 비면 프로필 이름을 쓴다', () => {
    const c = cleanCard({ updatedAt: 1 });
    expect(toShared(c, { fallbackName: '잘살이' }).name).toBe('잘살이');
  });
});

describe('링크에 담기', () => {
  it('담고 꺼내면 같다', () => {
    const s = toShared(base(), { facts: { health: [{ label: '운동한 날', value: '30일' }] } });
    const back = decodeCard(`#${encodeCard(s)}`);
    expect(back).toEqual(s);
  });
  it('깨진 링크, 모르는 버전은 null', () => {
    expect(decodeCard('#1.@@@')).toBeNull();
    expect(decodeCard('#9.e30')).toBeNull();
    expect(decodeCard('')).toBeNull();
  });
  it('받은 데이터도 다시 거른다 (위험한 주소)', () => {
    const evil = Buffer.from(JSON.stringify({ n: '악당', l: [['web', 'javascript:alert(1)']], b: [{ y: 'links', t: 'x', it: [['a', '', 'data:text/html,hi']] }] })).toString('base64url');
    const c = decodeCard(`#1.${evil}`);
    expect(c?.name).toBe('악당');
    expect(c?.links).toEqual([]);
    expect(c?.blocks[0]?.items?.[0]?.url).toBe('');
  });
  it('링크 주소와 길이', () => {
    const s = toShared(base());
    const url = cardUrl('https://jalsalja.pages.dev/', s);
    expect(url.startsWith('https://jalsalja.pages.dev/card#1.')).toBe(true);
    expect(fitInfo(url).qrEasy).toBe(true);
  });
});

describe('연락처 파일', () => {
  it('vCard 필수 줄과 이스케이프', () => {
    const v = toVCard({ ...toShared(base()), org: '잘살자, 스튜디오' });
    expect(v).toMatch(/^BEGIN:VCARD\r\nVERSION:3\.0\r\nFN:김잘살/);
    expect(v).toContain('ORG:잘살자\\, 스튜디오');
    expect(v).toContain('EMAIL;TYPE=INTERNET:me@example.com');
    expect(v).not.toContain('TEL');
    expect(v.trimEnd().endsWith('END:VCARD')).toBe(true);
    for (const line of v.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});

describe('명함첩', () => {
  it('같은 사람은 새 걸로 바꾸고 메모는 남긴다', () => {
    const a = toShared(base());
    let book = addToBook([], a, 1);
    book[0].memo = '밋업';
    book = addToBook(book, { ...a, tagline: '바뀐 소개' }, 2);
    expect(book).toHaveLength(1);
    expect(book[0].memo).toBe('밋업');
    expect(book[0].card.tagline).toBe('바뀐 소개');
    expect(cleanCardBook([{ card: { name: '' } }, ...book])).toHaveLength(1);
  });
});

describe('줄인 링크', () => {
  it('2 형식으로 줄고, 꺼내면 같다', async () => {
    const { encodeCardZip, decodeCardAny, encodeCard } = await import('./codec');
    const s = toShared(base(), { facts: { growth: [{ label: '누적 공부', value: '12시간' }, { label: '최고 연속', value: '26일' }] } });
    const z = await encodeCardZip(s);
    expect(z.startsWith('2.')).toBe(true);
    expect(z.length).toBeLessThan(encodeCard(s).length);
    expect(await decodeCardAny(`#${z}`)).toEqual(s);
    expect(await decodeCardAny(`#${encodeCard(s)}`)).toEqual(s);
    expect(await decodeCardAny('#2.AAAA')).toBeNull();
  });
});
