import { describe, it, expect } from 'vitest';
import { splitIndex } from './twoCol';

describe('splitIndex', () => {
  it('양쪽 높이 차이가 가장 작은 자리에서 나눈다', () => {
    expect(splitIndex([100, 100, 100, 100])).toBe(2);
    expect(splitIndex([300, 100, 100, 100])).toBe(1);
    expect(splitIndex([50, 50, 50, 300])).toBe(3);
  });
  it('왼쪽 단에는 카드가 하나 이상 남는다', () => {
    expect(splitIndex([10, 500])).toBe(1);
  });
});
