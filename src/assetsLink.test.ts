import { describe, it, expect } from 'vitest';
import { ledgerAsset, syncLinkedAsset, setLedgerLink, ledgerOnly, accountAssets, isSelfTransfer, markSelfTransfers } from './assets';
import type { Asset } from './types';

const A = (id: string, over: Partial<Asset> = {}): Asset => ({ id, type: 'bank', purpose: '자유', name: id, amount: 100, ...over });

describe('가계부 통장 연결', () => {
  it('연결한 자산 금액이 잔고를 따라간다', () => {
    const list = [A('a'), A('b', { link: 'ledger' })];
    expect(ledgerAsset(list)?.id).toBe('b');
    expect(syncLinkedAsset(list, 5000)).toBe(true);
    expect(list[1].amount).toBe(5000);
    expect(list[0].amount).toBe(100);
    expect(syncLinkedAsset(list, 5000)).toBe(false);
  });
  it('연결 없으면 아무것도 안 바꾼다', () => {
    const list = [A('a')];
    expect(syncLinkedAsset(list, 1)).toBe(false);
    expect(list[0].amount).toBe(100);
  });
  it('하나만 연결된다', () => {
    const list = [A('a', { link: 'ledger' }), A('b')];
    setLedgerLink(list, 'b');
    expect(list.filter((a) => a.link).map((a) => a.id)).toEqual(['b']);
    setLedgerLink(list, null);
    expect(list.some((a) => a.link)).toBe(false);
  });
  it('내역을 불러올 다른 통장은 연결 통장과 부동산을 뺀다', () => {
    const list = [A('a', { link: 'ledger' }), A('b', { type: 'savings' }), A('c', { type: 'real_estate' }), A('d', { type: 'cash' })];
    expect(accountAssets(list).map((a) => a.id)).toEqual(['b', 'd']);
  });
  it('가계부 잔고는 다른 통장 내역을 빼고 센다', () => {
    const items: { id: string; acct?: string }[] = [{ id: '1' }, { id: '2', acct: 'b' }];
    expect(ledgerOnly(items).map((i) => i.id)).toEqual(['1']);
    const plain: { id: string; acct?: string }[] = [{ id: '1' }];
    expect(ledgerOnly(plain)).toBe(plain);
  });
});

describe('내 계좌 이동', () => {
  it('내 이름이 들어 있으면 내 통장끼리 옮긴 돈', () => {
    expect(isSelfTransfer('홍길동', '홍길동')).toBe(true);
    expect(isSelfTransfer('토스 홍 길동', '홍길동')).toBe(true);
    expect(isSelfTransfer('스타벅스', '홍길동')).toBe(false);
    expect(isSelfTransfer('홍가네', '홍')).toBe(false);
    expect(isSelfTransfer('아무거나', '')).toBe(false);
  });
  it('표시하고, 이름을 지우면 원래대로', () => {
    const rows = [
      { desc: '홍길동', category: '기타', catSource: 'default', note: '' },
      { desc: '홍길동', category: '기타', catSource: 'default', note: '', duplicate: true },
      { desc: 'GS25', category: '편의점', catSource: 'keyword', note: '' },
    ];
    expect(markSelfTransfers(rows, '홍길동')).toBe(1);
    expect(rows[0]).toMatchObject({ category: '이체', note: '내 계좌 이동' });
    expect(rows[1].category).toBe('기타');
    expect(rows[2].category).toBe('편의점');
    expect(markSelfTransfers(rows, '')).toBe(0);
    expect(rows[0]).toEqual({ desc: '홍길동', category: '기타', catSource: 'default', note: '' });
  });
});
