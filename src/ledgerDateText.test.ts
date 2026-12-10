import { describe, it, expect } from 'vitest';
import { ledgerDateText } from './ledgerDateText';

describe('가계부 입력 창 날짜 칸', () => {
  const now = new Date(2026, 11, 10, 15, 0);
  it('오늘과 어제는 말로', () => {
    expect(ledgerDateText('2026-12-10', now)).toBe('오늘');
    expect(ledgerDateText('2026-12-09', now)).toBe('어제');
  });
  it('같은 해는 월, 일, 요일', () => {
    expect(ledgerDateText('2026-12-07', now)).toBe('12월 7일 (월)');
    expect(ledgerDateText('2026-12-25', now)).toBe('12월 25일 (금)');
  });
  it('다른 해는 연도까지', () => {
    expect(ledgerDateText('2025-03-01', now)).toBe('2025. 3. 1.');
  });
  it('새해 첫날의 어제는 작년 마지막 날', () => {
    expect(ledgerDateText('2025-12-31', new Date(2026, 0, 1))).toBe('어제');
  });
  it('비어 있거나 이상한 값이면 고르라고', () => {
    expect(ledgerDateText('', now)).toBe('날짜 고르기');
    expect(ledgerDateText('2026-1-1', now)).toBe('날짜 고르기');
  });
});
